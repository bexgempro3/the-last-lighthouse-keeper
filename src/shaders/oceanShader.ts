import * as THREE from "three";

export const OCEAN_VERT = /* glsl */ `
uniform float uTime;
uniform float uStorm;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vCrest;

// Must stay strictly matched with waveY(x, z, t) in src/timeline.ts
vec3 gerstner(vec2 pos, vec2 dir, float amp, float freq, float speed, float steep, float t, inout vec3 tangent, inout vec3 bitangent) {
  float k = freq;
  float phase = dot(dir, pos) * k + t * speed;
  float c = cos(phase);
  float s = sin(phase);
  float a = amp;
  tangent += vec3(
    -dir.x * dir.x * steep * k * a * s,
     dir.x * k * a * c,
    -dir.x * dir.y * steep * k * a * s
  );
  bitangent += vec3(
    -dir.x * dir.y * steep * k * a * s,
     dir.y * k * a * c,
    -dir.y * dir.y * steep * k * a * s
  );
  return vec3(
    dir.x * steep * a * c,
    a * s,
    dir.y * steep * a * c
  );
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 p = wp.xz;
  float s = 0.42 + 0.58 * uStorm;

  vec3 tang = vec3(1.0, 0.0, 0.0);
  vec3 bitg = vec3(0.0, 0.0, 1.0);
  vec3 disp = vec3(0.0);

  disp += gerstner(p, normalize(vec2( 0.85,  0.52)), 1.05 * s, 0.075, 1.65, 0.48, uTime, tang, bitg);
  disp += gerstner(p, normalize(vec2(-0.52,  0.85)), 0.62 * s, 0.130, 2.25, 0.40, uTime, tang, bitg);
  disp += gerstner(p, normalize(vec2( 0.30, -0.95)), 0.34 * s, 0.210, 2.85, 0.32, uTime, tang, bitg);
  disp += gerstner(p, normalize(vec2(-0.92, -0.39)), 0.18 * s, 0.370, 3.60, 0.24, uTime, tang, bitg);

  // Subtle distance attenuation to keep horizon clean
  float dist = length(p);
  float att = 1.0 - smoothstep(130.0, 240.0, dist);
  disp *= att;

  vec3 displaced = wp.xyz + disp;
  vWorldPos = displaced;
  vNormal = normalize(cross(bitg, tang));
  vCrest = clamp((disp.y + 0.2) * 0.55, 0.0, 1.0) * att;

  gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
}
`;

export const OCEAN_FRAG = /* glsl */ `
uniform float uTime;
uniform float uStorm;
uniform float uDawn;
uniform float uLightning;
uniform float uBeamAngle;
uniform float uBeamIntensity;
uniform vec3 uCameraPos;
uniform vec3 uBeamOrigin;
uniform vec3 uFogColor;
uniform float uFogDensity;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vCrest;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec3 N = normalize(vNormal);
  // High-frequency surface ripples
  vec2 ruv1 = vWorldPos.xz * 0.55 + vec2(uTime * 0.85, -uTime * 0.42);
  vec2 ruv2 = vWorldPos.xz * 1.15 + vec2(-uTime * 0.62, uTime * 0.78);
  float rx = (noise(ruv1) - 0.5) * 0.18 + (noise(ruv2) - 0.5) * 0.10;
  float rz = (noise(ruv1 + 19.3) - 0.5) * 0.18 + (noise(ruv2 + 7.7) - 0.5) * 0.10;
  N = normalize(N + vec3(rx, 0.0, rz));

  vec3 V = normalize(uCameraPos - vWorldPos);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);

  vec3 deepCol = mix(vec3(0.025, 0.062, 0.095), vec3(0.055, 0.115, 0.145), uDawn);
  vec3 shallowCol = mix(vec3(0.06, 0.16, 0.21), vec3(0.11, 0.22, 0.25), uDawn);
  vec3 skyCol = mix(vec3(0.12, 0.20, 0.28), vec3(0.56, 0.45, 0.34), uDawn * 0.85);
  skyCol += vec3(0.75, 0.85, 1.0) * uLightning * 0.85;

  vec3 waterCol = mix(deepCol, shallowCol, vCrest * 0.65);
  waterCol = mix(waterCol, skyCol, clamp(0.12 + fresnel * 0.82, 0.0, 0.92));

  // Moonlight / dawn directional specular
  vec3 moonDir = normalize(mix(vec3(-0.35, 0.55, -0.75), vec3(0.25, 0.22, -0.94), uDawn));
  vec3 H = normalize(moonDir + V);
  float spec = pow(max(dot(N, H), 0.0), 72.0);
  vec3 keyLightCol = mix(vec3(0.58, 0.72, 0.86), vec3(0.95, 0.74, 0.48), uDawn);
  waterCol += keyLightCol * spec * (0.45 + uLightning * 1.4);

  // Rotating twin Fresnel beam streak painted directly on wet waves
  vec2 toP = vWorldPos.xz - uBeamOrigin.xz;
  float dBeam = length(toP);
  vec2 beamDir = vec2(sin(uBeamAngle), cos(uBeamAngle));
  float align = abs(dot(normalize(toP + vec2(0.0001)), beamDir));
  float cone = smoothstep(0.915, 0.996, align);
  float beamFalloff = exp(-dBeam * 0.017) * smoothstep(4.0, 14.0, dBeam);
  float beamSpec = 0.35 + pow(max(dot(N, normalize(vec3(-toP.x, 18.0, -toP.y) / max(dBeam, 1.0) + V)), 0.0), 14.0) * 1.1;
  vec3 beamHue = mix(vec3(0.92, 0.44, 0.16), vec3(1.0, 0.82, 0.44), clamp(uBeamIntensity, 0.0, 1.0));
  waterCol += beamHue * cone * beamFalloff * beamSpec * uBeamIntensity * 0.85;

  // Whitecap foam + rocky island shoreline surf ring (island radius ~ 13.8m)
  float fNoise = noise(vWorldPos.xz * 0.42 + vec2(uTime * 0.4, -uTime * 0.25));
  float whitecap = smoothstep(0.52, 0.88, vCrest + (fNoise - 0.5) * 0.42) * (0.35 + 0.65 * uStorm);
  float shoreDist = length(vWorldPos.xz);
  float surfBand = smoothstep(20.5, 13.0, shoreDist) * (0.45 + 0.55 * sin(shoreDist * 1.9 - uTime * 2.4 + fNoise * 3.2));
  float shoreFoam = clamp(surfBand * smoothstep(8.0, 12.2, shoreDist), 0.0, 1.0) * (0.55 + 0.45 * uStorm);
  float foamAmt = clamp(whitecap * 0.65 + shoreFoam * 0.85, 0.0, 0.95);
  vec3 foamCol = mix(vec3(0.56, 0.68, 0.74), vec3(0.84, 0.82, 0.78), uDawn * 0.6) + beamHue * cone * beamFalloff * uBeamIntensity * 0.7;
  waterCol = mix(waterCol, foamCol, foamAmt);

  // Match scene exponential fog
  float dist = length(vWorldPos - uCameraPos);
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
  vec3 finalCol = mix(waterCol, uFogColor, clamp(fogF, 0.0, 1.0));

  gl_FragColor = vec4(finalCol, 1.0);
}
`;

export function createOceanMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStorm: { value: 1 },
      uDawn: { value: 0 },
      uLightning: { value: 0 },
      uBeamAngle: { value: 0 },
      uBeamIntensity: { value: 1 },
      uCameraPos: { value: new THREE.Vector3(0, 10, 30) },
      uBeamOrigin: { value: new THREE.Vector3(0, 22.55, 0) },
      uFogColor: { value: new THREE.Color("#142230") },
      uFogDensity: { value: 0.0085 },
    },
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    side: THREE.FrontSide,
  });
}
