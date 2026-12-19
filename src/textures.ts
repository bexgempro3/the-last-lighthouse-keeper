import * as THREE from "three";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, y * freq, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function configureTex(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

export function createGraniteMasonryMaps(repeatX = 3, repeatY = 5): PBRMapSet {
  const size = 512;
  const [cMap, ctxM] = makeCanvas(size);
  const [cRough, ctxR] = makeCanvas(size);
  const [cBump, ctxB] = makeCanvas(size);
  const rng = mulberry32(101);

  ctxM.fillStyle = "#8a8b84";
  ctxM.fillRect(0, 0, size, size);
  ctxR.fillStyle = "#b0b0b0";
  ctxR.fillRect(0, 0, size, size);
  ctxB.fillStyle = "#808080";
  ctxB.fillRect(0, 0, size, size);

  const rows = 16;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6 + (r % 2);
    const offset = (r % 2) * (size / cols) * 0.5;
    for (let c = -1; c <= cols; c++) {
      const w = size / cols;
      const x = c * w + offset;
      const y = r * rowH;
      const tone = 118 + Math.floor(rng() * 34);
      const warm = Math.floor((rng() - 0.5) * 10);
      ctxM.fillStyle = `rgb(${tone + warm}, ${tone + 1}, ${tone - 5})`;
      ctxM.fillRect(x + 2, y + 2, w - 4, rowH - 4);

      const rough = 135 + Math.floor(rng() * 68);
      ctxR.fillStyle = `rgb(${rough},${rough},${rough})`;
      ctxR.fillRect(x + 2, y + 2, w - 4, rowH - 4);

      const bump = 128 + Math.floor(rng() * 72);
      ctxB.fillStyle = `rgb(${bump},${bump},${bump})`;
      ctxB.fillRect(x + 2, y + 2, w - 4, rowH - 4);

      // Subtle mortar shadow (fine-grained, never heavy cartoon lines)
      ctxM.strokeStyle = "rgba(62,65,62,0.52)";
      ctxM.lineWidth = 2;
      ctxM.strokeRect(x + 1, y + 1, w - 2, rowH - 2);
      ctxB.strokeStyle = "rgba(42,42,42,0.75)";
      ctxB.lineWidth = 2;
      ctxB.strokeRect(x + 1, y + 1, w - 2, rowH - 2);
    }
  }

  // Fine-grained mineral speckles & vertical rain weathering streaks
  for (let i = 0; i < 6500; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const s = 1 + rng() * 2.2;
    const a = 0.04 + rng() * 0.08;
    ctxM.fillStyle = rng() > 0.5 ? `rgba(225,228,220,${a})` : `rgba(48,52,50,${a})`;
    ctxM.fillRect(px, py, s, s);
    ctxB.fillStyle = rng() > 0.5 ? `rgba(200,200,200,0.12)` : `rgba(60,60,60,0.12)`;
    ctxB.fillRect(px, py, s, s);
  }

  for (let i = 0; i < 42; i++) {
    const sx = rng() * size;
    const sw = 4 + rng() * 14;
    const grad = ctxM.createLinearGradient(sx, 0, sx, size * (0.35 + rng() * 0.65));
    grad.addColorStop(0, "rgba(38,44,44,0.22)");
    grad.addColorStop(0.7, "rgba(38,44,44,0.08)");
    grad.addColorStop(1, "rgba(38,44,44,0)");
    ctxM.fillStyle = grad;
    ctxM.fillRect(sx, 0, sw, size);

    const rGrad = ctxR.createLinearGradient(sx, 0, sx, size);
    rGrad.addColorStop(0, "rgba(70,70,70,0.35)");
    rGrad.addColorStop(1, "rgba(70,70,70,0)");
    ctxR.fillStyle = rGrad;
    ctxR.fillRect(sx, 0, sw, size);
  }

  // Subtle vertical contact AO gradient toward bottom edge of tile
  const baseGrad = ctxM.createLinearGradient(0, size * 0.78, 0, size);
  baseGrad.addColorStop(0, "rgba(22,26,28,0)");
  baseGrad.addColorStop(1, "rgba(22,26,28,0.28)");
  ctxM.fillStyle = baseGrad;
  ctxM.fillRect(0, size * 0.78, size, size * 0.22);

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    roughnessMap: configureTex(new THREE.CanvasTexture(cRough), repeatX, repeatY, false),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false),
  };
}

export function createWetBasaltMaps(repeatX = 4, repeatY = 4): PBRMapSet {
  const size = 512;
  const [cMap, ctxM] = makeCanvas(size);
  const [cRough, ctxR] = makeCanvas(size);
  const [cBump, ctxB] = makeCanvas(size);

  const imgM = ctxM.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);
  const imgB = ctxB.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = fbm(x * 0.018, y * 0.018, 11, 5);
      const n2 = fbm(x * 0.055, y * 0.055, 37, 4);
      const ridge = 1 - Math.abs(fbm(x * 0.032, y * 0.022, 71, 3) * 2 - 1);
      const idx = (y * size + x) * 4;

      const base = 24 + n1 * 34 + ridge * 18 + (n2 - 0.5) * 14;
      imgM.data[idx] = Math.max(0, Math.min(255, base * 0.92));
      imgM.data[idx + 1] = Math.max(0, Math.min(255, base * 1.02));
      imgM.data[idx + 2] = Math.max(0, Math.min(255, base * 1.15));
      imgM.data[idx + 3] = 255;

      // Wet rain slick patches mixed with matte crevices
      const rVal = Math.max(48, Math.min(185, 62 + n2 * 85 + (1 - ridge) * 40));
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rVal;
      imgR.data[idx + 3] = 255;

      const bVal = Math.max(0, Math.min(255, 70 + ridge * 120 + n2 * 60));
      imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bVal;
      imgB.data[idx + 3] = 255;
    }
  }
  ctxM.putImageData(imgM, 0, 0);
  ctxR.putImageData(imgR, 0, 0);
  ctxB.putImageData(imgB, 0, 0);

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    roughnessMap: configureTex(new THREE.CanvasTexture(cRough), repeatX, repeatY, false),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false),
  };
}

export function createVerdigrisCopperMaps(repeatX = 2, repeatY = 2): PBRMapSet {
  const size = 512;
  const [cMap, ctxM] = makeCanvas(size);
  const [cRough, ctxR] = makeCanvas(size);
  const [cBump, ctxB] = makeCanvas(size);

  const imgM = ctxM.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);
  const imgB = ctxB.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.025, y * 0.014, 213, 4);
      const streak = fbm(x * 0.09, y * 0.012, 311, 3);
      const pat = Math.max(0, Math.min(1, n * 0.72 + streak * 0.35));
      const idx = (y * size + x) * 4;

      // Blend dark oxidized bronze into sea-green verdigris
      imgM.data[idx] = Math.round(48 + pat * 34);
      imgM.data[idx + 1] = Math.round(68 + pat * 52);
      imgM.data[idx + 2] = Math.round(62 + pat * 48);
      imgM.data[idx + 3] = 255;

      const rVal = Math.round(110 + pat * 85);
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rVal;
      imgR.data[idx + 3] = 255;

      const seam = x % 64 < 3 ? 45 : 140;
      const bVal = Math.round(seam + (streak - 0.5) * 32);
      imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = Math.max(0, Math.min(255, bVal));
      imgB.data[idx + 3] = 255;
    }
  }
  ctxM.putImageData(imgM, 0, 0);
  ctxR.putImageData(imgR, 0, 0);
  ctxB.putImageData(imgB, 0, 0);

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    roughnessMap: configureTex(new THREE.CanvasTexture(cRough), repeatX, repeatY, false),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false),
  };
}

export function createBrushedBrassMaps(repeatX = 1, repeatY = 1): PBRMapSet {
  const size = 256;
  const [cMap, ctxM] = makeCanvas(size);
  const [cRough, ctxR] = makeCanvas(size);
  const [cBump, ctxB] = makeCanvas(size);
  const rng = mulberry32(409);

  ctxM.fillStyle = "#b88a44";
  ctxM.fillRect(0, 0, size, size);
  ctxR.fillStyle = "#626262";
  ctxR.fillRect(0, 0, size, size);
  ctxB.fillStyle = "#808080";
  ctxB.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const y = rng() * size;
    const bright = rng() > 0.45;
    ctxM.strokeStyle = bright ? "rgba(232,194,118,0.16)" : "rgba(88,62,24,0.18)";
    ctxM.lineWidth = 0.8 + rng() * 1.4;
    ctxM.beginPath();
    ctxM.moveTo(0, y);
    ctxM.lineTo(size, y + (rng() - 0.5) * 3);
    ctxM.stroke();

    ctxR.strokeStyle = bright ? "rgba(42,42,42,0.22)" : "rgba(128,128,128,0.22)";
    ctxR.beginPath();
    ctxR.moveTo(0, y);
    ctxR.lineTo(size, y);
    ctxR.stroke();

    ctxB.strokeStyle = bright ? "rgba(170,170,170,0.22)" : "rgba(90,90,90,0.22)";
    ctxB.beginPath();
    ctxB.moveTo(0, y);
    ctxB.lineTo(size, y);
    ctxB.stroke();
  }

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    roughnessMap: configureTex(new THREE.CanvasTexture(cRough), repeatX, repeatY, false),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false),
  };
}

export function createTimberPlankMaps(repeatX = 2, repeatY = 2): PBRMapSet {
  const size = 512;
  const [cMap, ctxM] = makeCanvas(size);
  const [cRough, ctxR] = makeCanvas(size);
  const [cBump, ctxB] = makeCanvas(size);
  const rng = mulberry32(613);

  const planks = 8;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const baseR = 54 + Math.floor(rng() * 24);
    const baseG = 40 + Math.floor(rng() * 16);
    const baseB = 30 + Math.floor(rng() * 12);
    ctxM.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    ctxM.fillRect(0, y + 1, size, ph - 2);
    ctxR.fillStyle = `rgb(${96 + Math.floor(rng() * 48)},${96 + Math.floor(rng() * 48)},${96 + Math.floor(rng() * 48)})`;
    ctxR.fillRect(0, y + 1, size, ph - 2);
    ctxB.fillStyle = `rgb(${128 + Math.floor(rng() * 34)},${128 + Math.floor(rng() * 34)},${128 + Math.floor(rng() * 34)})`;
    ctxB.fillRect(0, y + 1, size, ph - 2);

    for (let g = 0; g < 18; g++) {
      const gy = y + 3 + rng() * (ph - 6);
      ctxM.strokeStyle = `rgba(22,15,10,${0.14 + rng() * 0.2})`;
      ctxM.lineWidth = 1;
      ctxM.beginPath();
      ctxM.moveTo(0, gy);
      ctxM.lineTo(size, gy + (rng() - 0.5) * 4);
      ctxM.stroke();
    }
    ctxM.fillStyle = "#181310";
    ctxM.fillRect(0, y, size, 2);
    ctxB.fillStyle = "#202020";
    ctxB.fillRect(0, y, size, 2);
  }

  return {
    map: configureTex(new THREE.CanvasTexture(cMap), repeatX, repeatY, true),
    roughnessMap: configureTex(new THREE.CanvasTexture(cRough), repeatX, repeatY, false),
    bumpMap: configureTex(new THREE.CanvasTexture(cBump), repeatX, repeatY, false),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, "rgba(6, 9, 12, 0.72)");
  grad.addColorStop(0.5, "rgba(6, 9, 12, 0.34)");
  grad.addColorStop(1, "rgba(6, 9, 12, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPressureGaugeTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = "#dcd3bd";
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  const vig = ctx.createRadialGradient(cx, cy, 60, cx, cy, 124);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(38,26,14,0.42)");
  ctx.fillStyle = vig;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * 0.75 + (i / 24) * Math.PI * 1.5;
    const major = i % 4 === 0;
    const r0 = major ? 82 : 92;
    const r1 = 104;
    ctx.strokeStyle = i >= 18 ? "#8c261c" : "#1d1a16";
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = "#221e19";
  ctx.font = "bold 20px serif";
  ctx.textAlign = "center";
  ctx.fillText("BAR", cx, cy + 54);
  ctx.font = "13px serif";
  ctx.fillText("VAPOR", cx, cy - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
