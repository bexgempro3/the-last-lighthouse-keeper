#!/usr/bin/env node
/**
 * Bundle a Remotion project ONCE and render Look-Dev frames, mandatory Asset QA
 * sheets (AssetQA composition), Multi-Scale QA Contact Sheets (scenes + motion +
 * full-res closeups), or 2x2 style-ref.jpg via @remotion/bundler + @remotion/renderer.
 *
 * Usage:
 *   # Plan JSON mode (Look-Dev / Asset QA / Multi-Scale QA)
 *   node qa.mjs <filmDir> --plan out/qa/plan.json [--only scenes,motion,closeups]
 *     [--entry src/index.ts] [--comp Film] [--asset-comp AssetQA] [--gl angle|swangle|swiftshader]
 *
 *   # Direct CLI mode (e.g. 2x2 style-ref.jpg)
 *   node qa.mjs <filmDir> [t1 t2 ...] [--range a:b:step] [--count N]
 *     [--comp Film] [--scale 0.75] [--quality 90] [--out dir] [--sheet style-ref.jpg] [--cols 2] [--gl angle]
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      const isBool = !next || next.startsWith("--");
      flags[k] = isBool ? true : next;
      if (!isBool) i++;
    } else {
      pos.push(a);
    }
  }
  return { flags, pos };
}

function normalizeGl(gl) {
  if (!gl) return undefined;
  const v = String(gl).toLowerCase();
  if (v === "swangle") return "swangle";
  if (v === "swiftshader") return "swiftshader";
  if (v === "angle" || v === "metal") return "angle";
  if (v === "angle-egl" || v === "egl") return "angle-egl";
  if (v === "vulkan") return "vulkan";
  return v;
}

function expandRange(spec) {
  const parts = String(spec).split(":").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n)) || parts[2] <= 0 || parts[1] < parts[0]) {
    throw new Error(`Invalid range "${spec}" (use start:end:step, e.g. 12:13:0.20)`);
  }
  const [a, b, step] = parts;
  const out = [];
  for (let t = a; t <= b + 1e-6; t += step) out.push(Number(t.toFixed(3)));
  return out;
}

function expandCount(count, dur) {
  const n = Number(count);
  if (!Number.isInteger(n) || n < 1) throw new Error("count must be a positive integer");
  if (!Number.isFinite(dur) || dur <= 0) throw new Error("count requires composition duration > 0");
  if (n === 1) return [Number((dur * 0.5).toFixed(3))];
  const start = dur * 0.05;
  const span = dur * 0.87;
  return Array.from({ length: n }, (_, i) => Number((start + (span * i) / (n - 1)).toFixed(3)));
}

function validateTimes(arr, label) {
  const nums = arr.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) {
    throw new Error(`Invalid timestamp in ${label}: values must be non-negative numbers.`);
  }
  return nums;
}

function sanitizeSlug(str) {
  return String(str).replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "frame";
}

export function loadPlanJobs(planPath, onlyFlag) {
  const raw = JSON.parse(fs.readFileSync(planPath, "utf8"));
  const onlySet = onlyFlag
    ? new Set(String(onlyFlag).split(",").map((s) => s.trim()).filter(Boolean))
    : null;
  const jobs = [];
  const metaKeys = new Set(["size", "quality", "comp", "assetComp", "entry", "gl"]);

  for (const [section, val] of Object.entries(raw)) {
    if (metaKeys.has(section) || !val || typeof val !== "object") continue;
    if (onlySet && !onlySet.has(section)) continue;
    const entries = Array.isArray(val) ? val : [val];
    entries.forEach((item, idx) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`Invalid entry in section "${section}" at index ${idx}`);
      }
      const name = entries.length > 1 ? `${section}[${idx}]` : section;
      jobs.push({
        name,
        comp: item.comp || null,
        asset: item.asset || null,
        views: Array.isArray(item.views) ? item.views.map(String) : null,
        frames: Array.isArray(item.frames) ? item.frames : null,
        range: item.range || null,
        count: item.count || null,
        sheet: item.sheet || null,
        out: item.out || (!item.sheet ? `out/qa/${section}` : null),
        scale: item.scale,
        cols: item.cols,
        props: item.props && typeof item.props === "object" ? item.props : null,
      });
    });
  }

  if (!jobs.length) {
    throw new Error(
      onlySet
        ? `No matching sections (${[...onlySet].join(", ")}) in ${planPath}`
        : `No render sections found in ${planPath}`
    );
  }
  return {
    comp: raw.comp,
    assetComp: raw.assetComp,
    entry: raw.entry,
    gl: raw.gl,
    quality: raw.quality,
    jobs,
  };
}

function stitchSheet(tmpDir, count, outFile, { width, scale = 0.5, cols }) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const c = cols ? Math.max(1, Number(cols)) : count <= 4 ? 2 : 3;
  const r = Math.ceil(count / c);
  const tileW = Math.max(160, Math.round((width * Number(scale)) / 2) * 2);
  const pattern = path.join(tmpDir, "f_%03d.jpg");

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-start_number",
      "0",
      "-i",
      pattern,
      "-vf",
      `scale=${tileW}:-1,tile=${c}x${r}:margin=4:padding=4:color=0x111111`,
      "-q:v",
      "4",
      outFile,
    ],
    { stdio: "inherit" }
  );
  console.log(`Sheet (${c}x${r}, ${count} tiles) -> ${path.relative(process.cwd(), outFile)}`);
}

async function loadRemotion(filmDir) {
  const req = createRequire(path.join(filmDir, "package.json"));
  let bundlerPath, rendererPath;
  try {
    bundlerPath = req.resolve("@remotion/bundler");
    rendererPath = req.resolve("@remotion/renderer");
  } catch {
    throw new Error(`@remotion/bundler and @remotion/renderer must be installed in ${filmDir}/node_modules.`);
  }
  const bundler = await import(pathToFileURL(bundlerPath).href);
  const renderer = await import(pathToFileURL(rendererPath).href);
  return { bundler, renderer };
}

async function runJob(ctx, job, { filmDir, defaultComp, assetComp, quality }) {
  const sheetFile = job.sheet ? path.resolve(filmDir, job.sheet) : null;
  const outDir = job.out ? path.resolve(filmDir, job.out) : null;
  if (outDir && !sheetFile) fs.mkdirSync(outDir, { recursive: true });

  const isAssetMode = Boolean(job.asset || job.views?.length);
  const compId = job.comp || (isAssetMode ? assetComp : defaultComp);
  const baseProps = job.props || {};
  const compCache = new Map();

  const getComp = async (inputProps) => {
    const key = JSON.stringify({ compId, inputProps });
    if (!compCache.has(key)) {
      const c = await ctx.renderer.selectComposition({
        serveUrl: ctx.serveUrl,
        id: compId,
        inputProps,
        chromiumOptions: ctx.chromiumOptions,
        puppeteerInstance: ctx.browser || undefined,
      });
      compCache.set(key, c);
    }
    return compCache.get(key);
  };

  let steps = [];
  let refWidth = 1280;

  if (isAssetMode) {
    if (!job.asset || !job.views?.length) {
      throw new Error(`Section "${job.name}" using asset mode must specify both "asset" and non-empty "views".`);
    }
    steps = job.views.map((view) => ({
      kind: "asset",
      frame: 0,
      inputProps: { ...baseProps, asset: job.asset, view },
      label: `${job.asset}:${view}`,
      fileSlug: `${sanitizeSlug(job.asset)}_${sanitizeSlug(view)}`,
    }));
  } else {
    const comp = await getComp(baseProps);
    refWidth = comp.width;
    const dur = comp.durationInFrames / comp.fps;
    const times = [];
    if (job.frames?.length) times.push(...validateTimes(job.frames, job.name));
    if (job.range) times.push(...expandRange(job.range));
    if (job.count) times.push(...expandCount(job.count, dur));
    if (!times.length) {
      throw new Error(`Provide "frames", "range", or "count" for "${job.name}".`);
    }
    const maxFrame = Math.max(0, comp.durationInFrames - 1);
    steps = times.map((t) => ({
      kind: "frame",
      t,
      frame: Math.max(0, Math.min(maxFrame, Math.round(t * comp.fps))),
      inputProps: baseProps,
      label: `t=${t.toFixed(2)}s (f=${Math.max(0, Math.min(maxFrame, Math.round(t * comp.fps)))})`,
      fileSlug: `t_${t.toFixed(2).replace(".", "_")}s`,
    }));
  }

  const tmpDir = sheetFile ? fs.mkdtempSync(path.join(os.tmpdir(), "cinemotion-sheet-")) : null;
  try {
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const t0 = Date.now();
      const comp = await getComp(s.inputProps);
      refWidth = comp.width;
      const file = sheetFile
        ? path.join(tmpDir, `f_${String(i).padStart(3, "0")}.jpg`)
        : path.join(outDir, `${s.fileSlug}.jpg`);

      await ctx.renderer.renderStill({
        composition: comp,
        serveUrl: ctx.serveUrl,
        output: file,
        frame: s.frame,
        imageFormat: "jpeg",
        jpegQuality: quality,
        inputProps: s.inputProps,
        chromiumOptions: ctx.chromiumOptions,
        puppeteerInstance: ctx.browser || undefined,
      });

      const outInfo = sheetFile ? "" : ` -> ${path.relative(process.cwd(), file)}`;
      console.log(`[${job.name}] #${i} ${s.label}${outInfo} (${Date.now() - t0}ms)`);
    }

    if (sheetFile) {
      stitchSheet(tmpDir, steps.length, sheetFile, {
        width: refWidth,
        scale: job.scale ?? 0.5,
        cols: job.cols,
      });
    }
  } finally {
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  if (flags.help || !pos.length) {
    console.log(
      "Usage:\n" +
        "  node qa.mjs <filmDir> --plan out/qa/plan.json [--only scenes,motion,closeups] [--comp Film] [--asset-comp AssetQA] [--gl angle|swangle]\n" +
        "  node qa.mjs <filmDir> [t1 t2 ...] [--range a:b:step] [--count N] [--comp Film] [--scale 0.75] [--out dir] [--sheet out.jpg] [--cols 2] [--gl angle]"
    );
    process.exit(flags.help ? 0 : 2);
  }

  const filmDir = path.resolve(pos[0]);
  let entryRel = flags.entry || "src/index.ts";
  let defaultComp = flags.comp || "Film";
  let assetComp = flags["asset-comp"] || "AssetQA";
  let gl = normalizeGl(flags.gl);
  let quality = Number(flags.quality || 90);
  let jobs = [];

  if (flags.plan) {
    const loaded = loadPlanJobs(path.resolve(filmDir, flags.plan), flags.only);
    if (!flags.entry && loaded.entry) entryRel = loaded.entry;
    if (!flags.comp && loaded.comp) defaultComp = loaded.comp;
    if (!flags["asset-comp"] && loaded.assetComp) assetComp = loaded.assetComp;
    if (!flags.gl && loaded.gl) gl = normalizeGl(loaded.gl);
    if (!flags.quality && loaded.quality) quality = Number(loaded.quality);
    jobs = loaded.jobs;
  } else {
    const cliTimes = pos.slice(1).map(Number);
    if (cliTimes.some((n) => !Number.isFinite(n) || n < 0)) {
      throw new Error("CLI timestamps must be non-negative numbers.");
    }
    jobs = [
      {
        name: "cli",
        comp: defaultComp,
        frames: cliTimes.length ? cliTimes : null,
        range: flags.range || null,
        count: flags.count || null,
        sheet: flags.sheet || null,
        out: flags.out || (!flags.sheet ? "out/qa/frames" : null),
        scale: flags.scale ? Number(flags.scale) : undefined,
        cols: flags.cols ? Number(flags.cols) : undefined,
      },
    ];
  }

  const entryPoint = path.resolve(filmDir, entryRel);
  if (!fs.existsSync(entryPoint)) {
    throw new Error(`Remotion entry point not found: ${entryPoint}`);
  }

  const { bundler, renderer } = await loadRemotion(filmDir);
  const chromiumOptions = gl ? { gl } : {};
  const tBundle = Date.now();
  const serveUrl = await bundler.bundle({ entryPoint });
  console.log(`Bundled ${entryRel} (${Date.now() - tBundle}ms)`);

  let browser = null;
  if (typeof renderer.openBrowser === "function") {
    browser = await renderer.openBrowser("chrome", { chromiumOptions });
  }

  try {
    for (const job of jobs) {
      await runJob(
        { renderer, serveUrl, chromiumOptions, browser },
        job,
        { filmDir, defaultComp, assetComp, quality }
      );
    }
  } finally {
    if (browser) {
      await browser.close({ silent: true }).catch(() => {});
    }
  }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirect) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
}
