/**
 * Single Source of Truth for The Last Lighthouse Keeper.
 * Pure deterministic TypeScript (safe to import from both Remotion scenes and Node scripts/events.mjs).
 */

export const WIDTH = 1280;
export const HEIGHT = 720;
export const FPS = 24;
export const DUR = 75.0;
export const TOTAL_FRAMES = Math.ceil(DUR * FPS);
export const LEAD_IN = 0.35;

export interface SoundEvent {
  t: number;
  type: string;
  d?: number;
  v?: number;
  pan?: number;
}

export interface ShotDef {
  id: string;
  start: number;
  end: number;
  label: string;
}

export const SHOTS: ShotDef[] = [
  { id: "S1", start: 0.0, end: 9.2, label: "Wide establishing storm sea" },
  { id: "S2", start: 9.2, end: 14.5, label: "Crane push up basalt cliff & jetty" },
  { id: "S3", start: 14.5, end: 21.4, label: "Interior lantern room behind rain glass" },
  { id: "S4", start: 21.4, end: 28.3, label: "Macro bevel gear, mercury bath & gauge" },
  { id: "S5", start: 28.3, end: 35.4, label: "Gallery deck keeper with brass lantern" },
  { id: "S6", start: 35.4, end: 42.8, label: "Beam sweep reveals pitching trawler" },
  { id: "S7", start: 42.8, end: 48.2, label: "Lightning strike & bevel gear jam" },
  { id: "S8", start: 48.2, end: 58.4, label: "Keeper cranks manual drive & beam flares" },
  { id: "S9", start: 58.4, end: 67.0, label: "Signature arc pull-out following restored beam" },
  { id: "S10", start: 67.0, end: 75.0, label: "Calm pre-dawn fracture resolution" },
];

export const JAM_TIME = 43.75;
export const LIGHTNING_1 = 7.4;
export const LIGHTNING_2 = 43.15;
export const CRANK_START = 49.4;
export const CRANK_END = 57.6;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const k = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return k * k * (3 - 2 * k);
}

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function getShotAt(t: number): ShotDef {
  for (const s of SHOTS) {
    if (t >= s.start && t < s.end) return s;
  }
  return SHOTS[SHOTS.length - 1];
}

/** Storm intensity envelope (0.28 calm dawn -> 1.0 peak squall) */
export function stormIntensity(t: number): number {
  const peak = smoothstep(32, 43.5, t) * (1 - smoothstep(55, 62, t));
  const easeOut = smoothstep(61, 73.5, t);
  return clamp(0.88 + peak * 0.16 - easeOut * 0.62, 0.24, 1.05);
}

/** Dawn progress (0 midnight storm -> 1 cold-gold dawn horizon) */
export function dawnFactor(t: number): number {
  return smoothstep(62.5, 74.2, t);
}

/** Lightning flash spike (0..1) */
export function lightningFlash(t: number): number {
  const pulse = (at: number, peak: number) => {
    const d = t - at;
    if (d < -0.04 || d > 0.55) return 0;
    const strike1 = Math.exp(-Math.pow((d - 0.02) / 0.045, 2));
    const strike2 = 0.72 * Math.exp(-Math.pow((d - 0.18) / 0.06, 2));
    return clamp((strike1 + strike2) * peak, 0, 1);
  };
  return Math.max(pulse(LIGHTNING_1, 0.88), pulse(LIGHTNING_2, 1.0));
}

/** Continuous lens rotation angle (pauses during S7 jam, resumes with inertia in S8) */
export function lensAngle(t: number): number {
  const omega = (Math.PI * 2) / 8.0; // full twin-beam cycle = 4s flash period
  if (t <= JAM_TIME) {
    return t * omega + 0.35;
  }
  // Brief grinding deceleration over 1.2s after jam
  const baseAtJam = JAM_TIME * omega + 0.35;
  if (t < CRANK_START) {
    const dt = t - JAM_TIME;
    const decel = Math.min(dt, 1.4);
    const drift = omega * (decel - (decel * decel) / (2 * 1.4));
    return baseAtJam + drift;
  }
  const baseAtCrank = baseAtJam + omega * 0.7;
  // Accelerating manual crank -> locked steady momentum
  const dt = t - CRANK_START;
  if (t < CRANK_END) {
    const p = dt / (CRANK_END - CRANK_START);
    return baseAtCrank + omega * dt * (0.28 + 0.82 * p * p);
  }
  const atEnd = baseAtCrank + omega * (CRANK_END - CRANK_START) * (0.28 + 0.82 / 3);
  return atEnd + (t - CRANK_END) * omega * 1.02;
}

/** Fresnel beam instantaneous angular velocity factor (0..1.2) */
export function spinFactorAt(t: number): number {
  if (t < JAM_TIME) return 1.0;
  if (t < JAM_TIME + 1.4) return Math.max(0, 1 - (t - JAM_TIME) / 1.4);
  if (t < CRANK_START) return 0.02;
  if (t < CRANK_END) return 0.15 + 0.95 * smoothstep(CRANK_START, CRANK_END, t);
  return 1.02;
}

/** Manual crank lever angle (turns vigorously in S8) */
export function crankAngleAt(t: number): number {
  if (t < CRANK_START) return 0.35;
  const dt = Math.min(t, CRANK_END) - CRANK_START;
  const p = dt / (CRANK_END - CRANK_START);
  return 0.35 + (dt * (2.6 + 3.8 * p));
}

/** Volumetric beam intensity (dims after jam, erupts bright gold on S8 restart) */
export function beamIntensity(t: number): number {
  if (t < JAM_TIME) {
    return 1.02 + Math.sin(t * 7.5) * 0.03;
  }
  if (t < CRANK_START) {
    const dim = smoothstep(JAM_TIME, JAM_TIME + 1.1, t);
    const flicker = Math.sin(t * 32.0) * 0.08 * (1 - dim * 0.5);
    return clamp(lerp(1.0, 0.16, dim) + flicker, 0.1, 1.15);
  }
  if (t < CRANK_END) {
    const rise = smoothstep(CRANK_START + 1.8, CRANK_END - 0.5, t);
    const flare = Math.exp(-Math.pow((t - 56.8) / 0.9, 2)) * 0.28;
    return clamp(lerp(0.18, 1.12, rise) + flare, 0.14, 1.38);
  }
  return lerp(1.12, 0.98, smoothstep(64, 74, t));
}

/** Brief spark burst strictly right after bevel gear jam */
export function jamSparkAt(t: number): number {
  const dt = t - JAM_TIME;
  if (dt < 0 || dt > 0.72) return 0;
  return Math.max(0, 1 - dt / 0.72);
}

/**
 * Exact JS mirror of Gerstner wave height in src/shaders/oceanShader.ts
 * Keeps trawler pitching, foam timing, and splash particles physically locked.
 */
export function waveY(x: number, z: number, t: number): number {
  const s = 0.42 + 0.58 * stormIntensity(t);
  const dist = Math.hypot(x, z);
  const att = 1 - smoothstep(130, 240, dist);
  const term = (dx: number, dz: number, amp: number, freq: number, speed: number) => {
    const len = Math.hypot(dx, dz);
    const phase = ((dx / len) * x + (dz / len) * z) * freq + t * speed;
    return amp * s * Math.sin(phase);
  };
  const h =
    term(0.85, 0.52, 1.05, 0.075, 1.65) +
    term(-0.52, 0.85, 0.62, 0.13, 2.25) +
    term(0.3, -0.95, 0.34, 0.21, 2.85) +
    term(-0.92, -0.39, 0.18, 0.37, 3.6);
  return h * att;
}

/** Deterministic storm trawler world position & pitch/roll from waveY slopes */
export function getBoatTransform(t: number): {
  position: [number, number, number];
  rotation: [number, number, number];
} {
  // Sweeps safely outside island reef (z ~ -56..-38)
  const p = smoothstep(33.5, 72.0, t);
  const x = lerp(-44, 24, p);
  const z = lerp(-56, -40, p) + Math.sin(p * Math.PI) * 5.0;
  const y = waveY(x, z, t) + 0.22;

  const eps = 2.4;
  const dyX = waveY(x + eps, z, t) - waveY(x - eps, z, t);
  const dyZ = waveY(x, z + eps, t) - waveY(x, z - eps, t);
  const pitch = Math.atan2(dyX, eps * 2) * 0.72;
  const roll = -Math.atan2(dyZ, eps * 2) * 0.68;
  const yaw = -0.22 + Math.sin(t * 0.4) * 0.04;

  return {
    position: [x, y, z],
    rotation: [roll, yaw, pitch],
  };
}

/** Accelerating crank stroke timestamps shared by animation and ratchet foley */
export const CRANK_STROKES: number[] = [
  49.6, 50.65, 51.55, 52.35, 53.05, 53.7, 54.3, 54.85, 55.38, 55.88, 56.35, 56.82,
];

/** Exact wave-slam splash timestamps (synced to crest peaks near island seawall) */
export const WAVE_SLAMS: Array<{ t: number; v: number; pan: number }> = [
  { t: 2.1, v: 0.72, pan: -0.35 },
  { t: 5.4, v: 0.65, pan: 0.3 },
  { t: 10.6, v: 0.92, pan: -0.25 },
  { t: 13.2, v: 0.78, pan: 0.2 },
  { t: 29.8, v: 0.68, pan: -0.4 },
  { t: 36.8, v: 0.84, pan: 0.15 },
  { t: 40.9, v: 0.76, pan: -0.25 },
  { t: 60.4, v: 0.72, pan: 0.22 },
  { t: 64.5, v: 0.56, pan: -0.18 },
];

/** Build physics-synced sound event list consumed by events.mjs -> audio/mix.py */
function buildEvents(): SoundEvent[] {
  const ev: SoundEvent[] = [];

  // Scene-locked ambience beds with slight J/L-cut crossfade overlaps
  ev.push({ t: 0.0, d: 14.9, type: "amb_storm", v: 0.95 });
  ev.push({ t: 14.2, d: 14.4, type: "amb_interior", v: 0.82 });
  ev.push({ t: 28.0, d: 15.1, type: "amb_storm", v: 1.0 });
  ev.push({ t: 42.6, d: 16.2, type: "amb_interior", v: 0.92 });
  ev.push({ t: 58.1, d: 9.4, type: "amb_storm", v: 0.8 });
  ev.push({ t: 66.5, d: 8.5, type: "amb_dawn", v: 0.68 });

  // Wave slams
  for (const w of WAVE_SLAMS) {
    ev.push({ t: w.t, type: "wave_slam", v: w.v, pan: w.pan });
  }

  // Lightning cracks + speed-of-sound delayed thunder
  ev.push({ t: LIGHTNING_1, type: "lightning_crack", v: 0.72, pan: 0.3 });
  ev.push({ t: LIGHTNING_1 + 0.45, type: "thunder_boom", v: 0.92, pan: 0.25 });

  ev.push({ t: LIGHTNING_2, type: "lightning_crack", v: 1.0, pan: -0.15 });
  // Intentional ~0.55s breath before thunder + gear jam slam together
  ev.push({ t: JAM_TIME, type: "thunder_boom", v: 1.0, pan: -0.1 });
  ev.push({ t: JAM_TIME + 0.03, type: "gear_jam", v: 0.96, pan: 0.18 });
  ev.push({ t: JAM_TIME + 0.35, type: "beam_dim", v: 0.75, pan: 0.0 });

  // Clockwork detent ticks inside interior shots (S3, S4, early S7, calm S10 tail)
  for (let tt = 14.7; tt < 28.1; tt += 0.52) {
    ev.push({ t: Number(tt.toFixed(3)), type: "clockwork_tick", v: 0.46, pan: 0.15 });
  }
  ev.push({ t: 43.0, type: "clockwork_tick", v: 0.52, pan: 0.15 });
  ev.push({ t: 43.52, type: "clockwork_tick", v: 0.52, pan: 0.15 });
  for (let tt = 68.5; tt < 74.2; tt += 0.62) {
    ev.push({ t: Number(tt.toFixed(3)), type: "clockwork_tick", v: 0.26, pan: 0.0 });
  }

  // Burner low hum accents
  ev.push({ t: 14.5, d: 13.8, type: "burner_hum", v: 0.36 });
  ev.push({ t: 48.2, d: 10.2, type: "burner_hum", v: 0.44 });

  // Distant wind gusts
  ev.push({ t: 10.0, d: 4.0, type: "wind_gust", v: 0.75, pan: -0.25 });
  ev.push({ t: 29.0, d: 5.5, type: "wind_gust", v: 0.92, pan: 0.2 });

  // Trawler foghorns
  ev.push({ t: 39.6, type: "foghorn", v: 0.78, pan: -0.35 });
  ev.push({ t: 63.4, type: "foghorn_answer", v: 0.68, pan: 0.28 });

  // Manual crank ratchets + restart flare
  for (let i = 0; i < CRANK_STROKES.length; i++) {
    const prog = i / Math.max(1, CRANK_STROKES.length - 1);
    ev.push({
      t: CRANK_STROKES[i],
      type: "crank_ratchet",
      v: 0.58 + 0.4 * prog,
      pan: 0.12,
    });
  }
  ev.push({ t: 56.5, type: "beam_flare", d: 2.6, v: 0.92, pan: 0.0 });

  // Dawn seabirds
  ev.push({ t: 69.2, type: "seabird", v: 0.34, pan: 0.42 });
  ev.push({ t: 72.1, type: "seabird", v: 0.28, pan: -0.32 });

  return ev.sort((a, b) => a.t - b.t);
}

export const EV: SoundEvent[] = buildEvents();
