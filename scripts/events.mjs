#!/usr/bin/env node
/**
 * Export DUR and EV (timeline sound-event cues) from a Remotion film's
 * src/timeline.ts (or .js/.mjs) to JSON so Python audio/mix.py can lock
 * every foley hit to exact animation/physics timestamps.
 *
 * Usage:
 *   node events.mjs <filmDir> [--entry src/timeline.ts] [--out public/audio/events.json]
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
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

function resolveTimelineEntry(filmDir, explicitEntry) {
  if (explicitEntry) {
    const p = path.resolve(filmDir, explicitEntry);
    if (!fs.existsSync(p)) throw new Error(`Timeline entry not found: ${p}`);
    return p;
  }
  for (const rel of ["src/timeline.ts", "src/timeline.tsx", "src/timeline.js", "src/timeline.mjs"]) {
    const p = path.join(filmDir, rel);
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`No timeline module found in ${filmDir} (expected src/timeline.ts). Pass --entry <path>.`);
}

function loadEsbuild(filmDir) {
  const req = createRequire(path.join(filmDir, "package.json"));
  try {
    return req("esbuild");
  } catch {
    throw new Error(`esbuild not found in ${filmDir}/node_modules. Install Remotion dependencies first.`);
  }
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  if (flags.help || !pos.length) {
    console.log("Usage: node events.mjs <filmDir> [--entry src/timeline.ts] [--out public/audio/events.json]");
    process.exit(flags.help ? 0 : 2);
  }

  const filmDir = path.resolve(pos[0]);
  const entryPath = resolveTimelineEntry(filmDir, flags.entry);
  const outPath = path.resolve(flags.out || path.join(filmDir, "public/audio/events.json"));
  const esbuild = loadEsbuild(filmDir);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinemotion-ev-"));
  const bundled = path.join(tmpDir, "timeline.mjs");
  try {
    await esbuild.build({
      entryPoints: [entryPath],
      bundle: true,
      platform: "node",
      format: "esm",
      outfile: bundled,
      logLevel: "error",
    });

    const mod = await import(`${pathToFileURL(bundled).href}?t=${Date.now()}`);
    const dur = Number(mod.DUR ?? mod.default?.DUR ?? 0);
    const ev = Array.isArray(mod.EV) ? mod.EV : Array.isArray(mod.default?.EV) ? mod.default.EV : [];

    if (!(dur > 0)) {
      throw new Error(`Exported DUR from ${path.relative(filmDir, entryPath)} must be > 0 (got ${dur}).`);
    }

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify({ dur, ev }, null, 2) + "\n");
    console.log(`Exported ${ev.length} events (dur=${dur.toFixed(2)}s) -> ${path.relative(process.cwd(), outPath)}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
