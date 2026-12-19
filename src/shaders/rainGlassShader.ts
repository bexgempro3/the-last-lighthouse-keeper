import * as THREE from "three";

const RAIN_GLASS_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const RAIN_GLASS_FRAG = /* glsl */ `
uniform float uTime;
uniform float uStorm;
uniform float uWarmGlow;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float rivulet(vec2 uv, float cols, float speed, float t) {
  vec2 gv = vec2(uv.x * cols, uv.y);
  float id = floor(gv.x);
  float rnd = hash(vec2(id, 4.1));
  float xLocal = fract(gv.x) - 0.5;
  float wobble = sin(uv.y * 18.0 + rnd * 20.0 + t * 1.4) * 0.14;
  float line = smoothstep(0.11, 0.015, abs(xLocal - wobble));
  float dropPos = fract(uv.y * 1.6 + t * (speed + rnd * 0.35) + rnd * 7.0);
  float drop = smoothstep(0.08, 0.0, abs(dropPos - 0.5)) * smoothstep(0.24, 0.02, abs(xLocal - wobble));
  return clamp(line * 0.42 + drop * 0.9, 0.0, 1.0);
}

void main() {
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
  float fresnel = pow(1.0 - ndv, 3.0);

  float r1 = rivulet(vUv, 14.0, 0.42, uTime);
  float r2 = rivulet(vUv + vec2(0.37, 0.19), 26.0, 0.65, uTime * 1.15);
  float streaks = clamp((r1 + r2 * 0.7) * (0.25 + 0.75 * uStorm), 0.0, 1.0);

  vec3 glassTint = vec3(0.45, 0.58, 0.66);
  vec3 warmTint = vec3(1.0, 0.76, 0.40);
  vec3 col = mix(glassTint, warmTint, streaks * 0.55 * uWarmGlow + fresnel * 0.25 * uWarmGlow);
  float alpha = clamp(0.08 + fresnel * 0.22 + streaks * 0.19, 0.0, 0.52);

  gl_FragColor = vec4(col, alpha);
}
`;

export function createRainGlassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStorm: { value: 1 },
      uWarmGlow: { value: 1 },
    },
    vertexShader: RAIN_GLASS_VERT,
    fragmentShader: RAIN_GLASS_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
