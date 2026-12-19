#!/usr/bin/env node
/**
 * Render a Remotion composition to TV-range yuv420p H.264 MP4 and optionally
 * apply two-pass EBU R128 loudnorm (-14 LUFS, TP=-1.0) + audio mux.
 *
 * Usage:
 *   node render.mjs <filmDir>
 *     [--entry src/index.ts] [--comp Film] [--out out/film.mp4]
 *     [--crf 23] [--concurrency 2] [--gl angle|swangle|swiftshader]
 *     [--audio public/audio/mix.wav] [--lufs -14] [--no-loudnorm]
 *     [--audio-only]   # re-mux new --audio into existing --out with loudnorm (no frame re-render)
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { execFileSync, spawn } from "node:child_process";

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

function runFfmpegCapture(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    p.stderr.on("data", (d) => (stderr += d.toString("utf8")));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve(stderr);
      else reject(new Error(`ffmpeg exited ${code}:\n${stderr.slice(-800)}`));
    });
  });
}

async function muxWithLoudnorm(videoPath, audioPath, finalPath, { lufs = -14, loudnorm = true } = {}) {
  if (!fs.existsSync(audioPath)) throw new Error(`Audio file not found: ${audioPath}`);

  let af = "aformat=sample_rates=48000:channel_layouts=stereo,apad";
  if (loudnorm) {
    const stderr = await runFfmpegCapture([
      "-hide_banner",
      "-i",
      audioPath,
      "-af",
      `loudnorm=I=${lufs}:TP=-1.0:LRA=11:print_format=json`,
      "-f",
      "null",
      "-",
    ]);
    const match = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
    if (match) {
      const m = JSON.parse(match[0]);
      if (Number.isFinite(Number(m.input_i)) && Number(m.input_i) > -70) {
        af =
          `loudnorm=I=${lufs}:TP=-1.0:LRA=11:linear=true` +
          `:measured_I=${m.input_i}:measured_TP=${m.input_tp}` +
          `:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}` +
          `:offset=${m.target_offset},aformat=sample_rates=48000:channel_layouts=stereo,apad`;
      }
    }
  }

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      videoPath,
      "-i",
      audioPath,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      "-af",
      af,
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-shortest",
      "-movflags",
      "+faststart",
      finalPath,
    ],
    { stdio: "inherit" }
  );
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  if (flags.help || !pos.length) {
    console.log(
      "Usage: node render.mjs <filmDir> [--entry src/index.ts] [--comp Film] [--out out/film.mp4] " +
        "[--crf 23] [--concurrency 2] [--gl angle|swangle] [--audio public/audio/mix.wav] [--lufs -14] [--audio-only]"
    );
    process.exit(flags.help ? 0 : 2);
  }

  const filmDir = path.resolve(pos[0]);
  const entry = flags.entry || "src/index.ts";
  const comp = flags.comp || "Film";
  const outPath = path.resolve(filmDir, flags.out || "out/film.mp4");
  const crf = String(flags.crf ?? 23);
  const concurrency = flags.concurrency ? String(flags.concurrency) : "2";
  const gl = flags.gl || null;
  const audioPath = flags.audio ? path.resolve(filmDir, flags.audio) : null;
  const lufs = Number(flags.lufs ?? -14);
  const loudnorm = !flags["no-loudnorm"];

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cinemotion-render-"));

  try {
    if (flags["audio-only"]) {
      if (!audioPath) throw new Error("--audio-only requires --audio <path.wav>");
      if (!fs.existsSync(outPath)) throw new Error(`Existing video not found for --audio-only: ${outPath}`);
      const tmpOut = path.join(tmpDir, "remux.mp4");
      await muxWithLoudnorm(outPath, audioPath, tmpOut, { lufs, loudnorm });
      fs.copyFileSync(tmpOut, outPath);
      console.log(`Re-muxed audio (${loudnorm ? `${lufs} LUFS` : "raw"}) -> ${path.relative(process.cwd(), outPath)}`);
      return;
    }

    const videoTarget = audioPath ? path.join(tmpDir, "video.mp4") : outPath;
    const remotionArgs = [
      "remotion",
      "render",
      entry,
      comp,
      videoTarget,
      "--codec",
      "h264",
      "--pixel-format",
      "yuv420p",
      "--crf",
      crf,
      "--concurrency",
      concurrency,
    ];
    if (gl) remotionArgs.push("--gl", gl);
    if (audioPath) remotionArgs.push("--muted");

    execFileSync("npx", remotionArgs, { cwd: filmDir, stdio: "inherit" });

    if (audioPath) {
      await muxWithLoudnorm(videoTarget, audioPath, outPath, { lufs, loudnorm });
    }
    const mb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
    console.log(`Rendered ${path.relative(process.cwd(), outPath)} (${mb} MB)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
