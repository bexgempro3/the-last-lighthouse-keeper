import * as THREE from "three";

const BEAM_VERT = /* glsl */ `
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

const BEAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uStorm;
uniform vec3 uColorHot;
uniform vec3 uColorWarm;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  // vUv.y = 0 at narrow emitter, 1 at far open end
  float distFade = pow(1.0 - vUv.y, 1.65) * smoothstep(0.0, 0.04, vUv.y);
  // Soft silhouette falloff to avoid hard geometric cone edges
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
  float edgeFade = pow(ndv, 1.85);

  // Diagonal rain-shaft scintillation drifting through the cone
  float rain1 = sin(vUv.y * 62.0 - uTime * 9.0 + vUv.x * 24.0) * 0.5 + 0.5;
  float rain2 = sin(vUv.y * 110.0 - uTime * 15.0 - vUv.x * 16.0) * 0.5 + 0.5;
  float rainMod = mix(1.0, 0.78 + 0.34 * (rain1 * 0.6 + rain2 * 0.4), uStorm * 0.8);

  vec3 col = mix(uColorHot, uColorWarm, smoothstep(0.0, 0.65, vUv.y));
  float alpha = distFade * edgeFade * rainMod * uIntensity * 0.38;

  gl_FragColor = vec4(col * alpha * 1.45, alpha);
}
`;

export function createBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uStorm: { value: 1 },
      uColorHot: { value: new THREE.Color("#FFE8B0") },
      uColorWarm: { value: new THREE.Color("#FF9B35") },
    },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
