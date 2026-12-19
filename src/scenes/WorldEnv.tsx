import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { PALETTE } from "../palette";
import { createOceanMaterial } from "../shaders/oceanShader";
import { WAVE_SLAMS, clamp, dawnFactor, lensAngle, beamIntensity, lightningFlash, stormIntensity } from "../timeline";

interface WorldEnvProps {
  t: number;
  cameraPos: THREE.Vector3;
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
uniform float uDawn;
uniform float uLightning;
uniform float uTime;
varying vec3 vDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  vec3 stormZenith = vec3(0.032, 0.058, 0.095);
  vec3 stormHorizon = vec3(0.11, 0.19, 0.26);
  vec3 dawnZenith = vec3(0.09, 0.16, 0.24);
  vec3 dawnHorizon = vec3(0.72, 0.56, 0.39);

  vec3 zenith = mix(stormZenith, dawnZenith, uDawn);
  vec3 horizon = mix(stormHorizon, dawnHorizon, uDawn);
  vec3 col = mix(horizon, zenith, pow(h, 0.55));

  // Layered drifting storm cloud deck
  vec2 cuv = vDir.xz / max(0.18, h + 0.14) * 1.45 + vec2(uTime * 0.035, -uTime * 0.02);
  float c = noise(cuv) * 0.6 + noise(cuv * 2.3 + 4.1) * 0.3 + noise(cuv * 4.8) * 0.1;
  float cloudMask = smoothstep(0.02, 0.24, h);
  vec3 cloudDark = mix(vec3(0.04, 0.07, 0.11), vec3(0.24, 0.27, 0.31), uDawn);
  vec3 cloudRim = mix(vec3(0.19, 0.29, 0.38), vec3(0.84, 0.64, 0.42), uDawn);
  col = mix(col, mix(cloudDark, cloudRim, smoothstep(0.55, 0.9, c)), smoothstep(0.32, 0.78, c) * cloudMask * 0.72);

  // Lightning sheet illumination behind storm clouds
  float lGlow = smoothstep(0.25, 0.9, c) * uLightning;
  col += vec3(0.72, 0.84, 1.0) * (lGlow * 0.95 + uLightning * 0.28);

  // Faint warm pre-dawn horizon sliver looking north-east (-Z/+X)
  float sunAlign = smoothstep(0.45, 0.98, dot(normalize(vec2(vDir.x, vDir.z)), normalize(vec2(0.38, -0.92))));
  float horizonBand = exp(-pow(h * 11.0, 2.0));
  col += vec3(1.0, 0.78, 0.46) * sunAlign * horizonBand * uDawn * 1.15;

  gl_FragColor = vec4(col, 1.0);
}
`;

export const ProceduralIBL: React.FC<{ intensity?: number }> = ({ intensity = 0.52 }) => {
  const { gl, scene } = useThree();

  const envRT = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color("#1f3040");

    // Soft sky panel
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({ color: "#6889a8", side: THREE.DoubleSide })
    );
    sky.position.set(0, 10, 0);
    sky.rotation.x = Math.PI / 2;
    envScene.add(sky);

    // Warm bounce panel (brass & Fresnel interior reflections)
    const warm = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: "#ffc26a", side: THREE.DoubleSide })
    );
    warm.position.set(-10, 3, -6);
    warm.lookAt(0, 0, 0);
    envScene.add(warm);

    // Cool fill panel
    const cool = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 12),
      new THREE.MeshBasicMaterial({ color: "#4d7899", side: THREE.DoubleSide })
    );
    cool.position.set(10, 4, 8);
    cool.lookAt(0, 0, 0);
    envScene.add(cool);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt;
  }, [gl]);

  React.useLayoutEffect(() => {
    scene.environment = envRT.texture;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
    };
  }, [scene, envRT, intensity]);

  return null;
};

export const WorldEnv: React.FC<WorldEnvProps> = ({ t, cameraPos }) => {
  const storm = stormIntensity(t);
  const dawn = dawnFactor(t);
  const lightning = lightningFlash(t);
  const bAngle = lensAngle(t);
  const bInt = beamIntensity(t);

  const oceanMat = useMemo(() => createOceanMaterial(), []);
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uDawn: { value: 0 },
          uLightning: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  const fogColor = useMemo(() => new THREE.Color(), []);
  fogColor.set(PALETTE.skyHorizon).lerp(new THREE.Color("#736a60"), dawn * 0.72);
  if (lightning > 0.05) {
    fogColor.lerp(new THREE.Color("#7c9cb8"), lightning * 0.55);
  }

  oceanMat.uniforms.uTime.value = t;
  oceanMat.uniforms.uStorm.value = storm;
  oceanMat.uniforms.uDawn.value = dawn;
  oceanMat.uniforms.uLightning.value = lightning;
  oceanMat.uniforms.uBeamAngle.value = bAngle;
  oceanMat.uniforms.uBeamIntensity.value = bInt;
  oceanMat.uniforms.uCameraPos.value.copy(cameraPos);
  oceanMat.uniforms.uFogColor.value.copy(fogColor);
  oceanMat.uniforms.uFogDensity.value = 0.0082 - dawn * 0.0022;

  skyMat.uniforms.uDawn.value = dawn;
  skyMat.uniforms.uLightning.value = lightning;
  skyMat.uniforms.uTime.value = t;

  // Deterministic falling rain streaks wrapping camera-adjacent volume
  const rainDrops = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; speed: number; len: number }> = [];
    let s = 9001;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 240; i++) {
      arr.push({
        x: (rnd() - 0.5) * 44,
        y: rnd() * 34,
        z: (rnd() - 0.5) * 44,
        speed: 19 + rnd() * 9,
        len: 0.7 + rnd() * 0.9,
      });
    }
    return arr;
  }, []);

  const rainGeo = useMemo(() => new THREE.CylinderGeometry(0.012, 0.012, 1, 4), []);
  const rainMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: PALETTE.seaFoam,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    []
  );
  const rainRef = React.useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  React.useLayoutEffect(() => {
    const mesh = rainRef.current;
    if (!mesh) return;
    rainMat.opacity = clamp(0.06 + storm * 0.26, 0.04, 0.34);
    for (let i = 0; i < rainDrops.length; i++) {
      const d = rainDrops[i];
      const y = ((d.y - t * d.speed) % 34 + 34) % 34;
      const xDrift = ((d.x + t * 4.5 * storm) % 44 + 66) % 44 - 22;
      dummy.position.set(cameraPos.x + xDrift, Math.max(0.2, cameraPos.y - 12 + y), cameraPos.z + d.z * 0.85);
      dummy.rotation.set(0.18, 0, -0.22 * storm);
      dummy.scale.set(1, d.len, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  // Physics-timed wave-slam sea spray plumes near cliff base
  const activeSplashes = WAVE_SLAMS.map((w) => {
    const dt = t - w.t;
    if (dt < 0 || dt > 2.2) return null;
    return { ...w, dt, p: dt / 2.2 };
  }).filter(Boolean) as Array<{ t: number; v: number; pan: number; dt: number; p: number }>;

  // Distant coastal seabirds emerging during calm dawn (S10)
  const birds = dawn > 0.25 ? [0, 1, 2, 3, 4] : [];

  return (
    <group name="WorldEnv">
      <fogExp2 attach="fog" args={[fogColor.getStyle(), 0.0082 - dawn * 0.0022]} />
      <color attach="background" args={[fogColor.getStyle()]} />

      {/* Storm -> Dawn Sky Dome */}
      <mesh material={skyMat}>
        <sphereGeometry args={[280, 32, 20]} />
      </mesh>

      {/* Gerstner-Wave Storm Ocean */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={oceanMat}>
        <planeGeometry args={[520, 520, 140, 140]} />
      </mesh>

      {/* Wind-slanted Falling Rain Streaks */}
      <instancedMesh ref={rainRef} args={[rainGeo, rainMat, rainDrops.length]} frustumCulled={false} />

      {/* Sea-spray splash plumes erupting on cliff wall impacts */}
      {activeSplashes.map((sp, idx) => {
        const ang = sp.pan * 2.2 + Math.PI * 0.65;
        const r = 12.2;
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        const h = (1 - Math.pow(sp.p - 0.35, 2) * 2.2) * (6.5 * sp.v);
        const op = Math.max(0, (1 - sp.p) * 0.48 * sp.v);
        return (
          <group key={idx} position={[x, Math.max(0.5, h * 0.5), z]}>
            <mesh scale={[2.2 + sp.p * 3.8, Math.max(0.5, h), 2.2 + sp.p * 3.8]}>
              <sphereGeometry args={[1, 12, 10]} />
              <meshBasicMaterial color={PALETTE.seaFoam} transparent opacity={op} depthWrite={false} />
            </mesh>
          </group>
        );
      })}

      {/* Calm Dawn Seabird Silhouettes */}
      {birds.map((bi) => {
        const bx = -24 + ((t - 62) * 3.1 + bi * 5.2);
        const by = 16.5 + bi * 1.4 + Math.sin(t * 2.4 + bi) * 0.8;
        const bz = -36 - bi * 3.5;
        const flap = Math.sin(t * 6.5 + bi * 1.7) * 0.42;
        return (
          <group key={bi} position={[bx, by, bz]}>
            <mesh position={[-0.45, flap * 0.3, 0]} rotation={[0, 0, flap]}>
              <boxGeometry args={[0.9, 0.08, 0.24]} />
              <meshBasicMaterial color="#1a222a" />
            </mesh>
            <mesh position={[0.45, flap * 0.3, 0]} rotation={[0, 0, -flap]}>
              <boxGeometry args={[0.9, 0.08, 0.24]} />
              <meshBasicMaterial color="#1a222a" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
