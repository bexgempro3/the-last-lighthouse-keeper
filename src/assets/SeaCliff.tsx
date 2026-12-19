import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";
import {
  createGraniteMasonryMaps,
  createTimberPlankMaps,
  createWetBasaltMaps,
} from "../textures";

/** Shared deterministic cliff terrain height function (single source of truth). */
export function groundY(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const lobe =
    Math.sin(angle * 3 + 0.6) * 1.35 +
    Math.cos(angle * 5 - 1.2) * 0.78 +
    Math.sin(angle * 7 + 2.1) * 0.34;
  const effR = r + lobe * 0.95;

  if (r <= 5.2) return 4.2;

  const t = Math.max(0, Math.min(1, (effR - 5.2) / 9.8));
  // Stratified basalt shelf steps instead of a smooth dome mound
  const rawDrop = 4.2 - Math.pow(t, 1.35) * 7.8;
  const terrace = Math.floor(rawDrop * 1.25) / 1.25;
  const stepBlend = rawDrop * 0.62 + terrace * 0.38;
  const crag =
    Math.sin(x * 0.72 + z * 0.48) * 0.46 +
    Math.cos(x * 1.25 - z * 1.05) * 0.28 +
    Math.sin(r * 1.85) * 0.18;
  const cragMask = Math.min(1, Math.max(0, (r - 5.2) / 2.2)) * (1 - Math.max(0, (r - 14.5) / 5.0));
  return stepBlend + crag * cragMask;
}

/** Deterministic angular columnar basalt sea stack geometry */
function buildBasaltStackGeo(seed: number, radius: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius * 0.56, radius * 1.18, height, 7, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = (y + height * 0.5) / height;
    const j = Math.sin(x * 2.1 + seed) * Math.cos(z * 1.9 - seed * 0.7) * 0.24 * (1 - hNorm * 0.3);
    const ledge = Math.floor(hNorm * 4) * 0.06;
    pos.setX(i, x * (1 + j + ledge));
    pos.setZ(i, z * (1 - j * 0.6 + ledge));
    if (hNorm > 0.88) {
      pos.setY(i, y + Math.sin(x * 3.4 + seed) * 0.28);
    }
  }
  const nonIndexed = geo.toNonIndexed();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

interface SeaCliffProps {
  t?: number;
  storm?: number;
}

export const SeaCliff: React.FC<SeaCliffProps> = ({ t = 0, storm = 1.0 }) => {
  const { basalt, granite, timber } = useMemo(
    () => ({
      basalt: createWetBasaltMaps(5, 5),
      granite: createGraniteMasonryMaps(3, 1.5),
      timber: createTimberPlankMaps(2, 1),
    }),
    []
  );

  // Sculpted angular flat-faceted basalt crag island
  const cliffGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(36, 36, 46, 46);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundY(x, z));
    }
    const faceted = geo.toNonIndexed();
    const fPos = faceted.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(fPos.count * 3);
    const cHigh = new THREE.Color("#636e77");
    const cMid = new THREE.Color("#424d57");
    const cWet = new THREE.Color("#232c35");
    const tmp = new THREE.Color();

    for (let i = 0; i < fPos.count; i++) {
      const x = fPos.getX(i);
      const y = fPos.getY(i);
      const z = fPos.getZ(i);
      const lichen = Math.max(0, Math.sin(x * 0.8 + z * 0.6)) * 0.14;
      if (y < 1.8) {
        tmp.copy(cWet).lerp(cMid, Math.max(0, (y + 2.0) / 3.8));
      } else {
        tmp.copy(cMid).lerp(cHigh, Math.min(1, (y - 1.8) / 2.6 + lichen));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    faceted.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    faceted.computeVertexNormals();
    return faceted;
  }, []);

  const basaltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: basalt.map,
        bumpMap: basalt.bumpMap,
        bumpScale: 0.16,
        vertexColors: true,
        roughness: 0.86, // matte craggy Atlantic basalt, never mirror-shiny plastic
        metalness: 0.04,
      }),
    [basalt]
  );

  const stackMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: basalt.map,
        bumpMap: basalt.bumpMap,
        bumpScale: 0.18,
        color: "#525e68",
        roughness: 0.88,
        metalness: 0.04,
      }),
    [basalt]
  );

  const graniteMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: granite.map,
        roughnessMap: granite.roughnessMap,
        bumpMap: granite.bumpMap,
        bumpScale: 0.06,
        color: "#989b95",
        roughness: 0.84,
      }),
    [granite]
  );

  const timberMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: timber.map,
        roughnessMap: timber.roughnessMap,
        bumpMap: timber.bumpMap,
        bumpScale: 0.06,
        color: "#6b5442",
        roughness: 0.78,
      }),
    [timber]
  );

  const ironMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.ironDark,
        metalness: 0.76,
        roughness: 0.52,
      }),
    []
  );

  const grassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#4a5841",
        roughness: 0.92,
        side: THREE.DoubleSide,
      }),
    []
  );

  // Clustered columnar angular basalt sea stacks
  const seaStackGroups = useMemo(
    () => [
      { pos: [14.2, -0.3, -7.2] as [number, number, number], r: 2.3, h: 6.4, seed: 1.1 },
      { pos: [16.4, -0.8, -5.6] as [number, number, number], r: 1.6, h: 4.1, seed: 2.4 },
      { pos: [-15.8, -0.5, -5.8] as [number, number, number], r: 2.0, h: 5.2, seed: 3.7 },
      { pos: [-17.6, -1.0, -4.0] as [number, number, number], r: 1.3, h: 3.2, seed: 4.9 },
      { pos: [9.8, -0.9, 12.2] as [number, number, number], r: 1.9, h: 3.8, seed: 5.5 },
      { pos: [-8.8, -0.7, -13.2] as [number, number, number], r: 2.4, h: 4.6, seed: 6.8 },
    ],
    []
  );

  const stackGeos = useMemo(
    () => seaStackGroups.map((s) => buildBasaltStackGeo(s.seed, s.r, s.h)),
    [seaStackGroups]
  );

  // Multi-blade flat grass clumps (never single cones)
  const grassTufts = useMemo(() => {
    const pts: Array<{ x: number; y: number; z: number; yaw: number; s: number; phase: number }> = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + (i % 3) * 0.13;
      const r = 5.45 + (i % 5) * 0.52;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundY(x, z);
      if (y > 2.35) {
        pts.push({ x, y: y - 0.06, z, yaw: a * 1.9, s: 0.72 + (i % 4) * 0.16, phase: i * 0.91 });
      }
    }
    return pts;
  }, []);

  const bladeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.045, 0);
    s.lineTo(0.045, 0);
    s.quadraticCurveTo(0.055, 0.32, 0.01, 0.62);
    s.quadraticCurveTo(-0.03, 0.32, -0.045, 0);
    return new THREE.ShapeGeometry(s);
  }, []);

  const wallAngles = useMemo(() => Array.from({ length: 16 }, (_, i) => -0.5 + (i / 15) * Math.PI * 1.25), []);
  const jettyPlanks = useMemo(() => Array.from({ length: 15 }, (_, i) => i * 0.42), []);
  const pilingXs = [0.6, 2.6, 4.6, 5.8];

  return (
    <group name="SeaCliff">
      {/* Main stratified flat-faceted basalt cliff */}
      <mesh geometry={cliffGeo} material={basaltMat} receiveShadow castShadow />

      {/* Circular dressed granite tower foundation apron */}
      <mesh position={[0, 4.05, 0]} material={graniteMat} receiveShadow castShadow>
        <cylinderGeometry args={[5.15, 5.52, 0.62, 36]} />
      </mesh>

      {/* Curved stone retaining seawall with coping caps */}
      {wallAngles.map((a, idx) => (
        <group key={idx} rotation={[0, a, 0]}>
          <mesh position={[5.25, 4.55, 0]} material={graniteMat} castShadow receiveShadow>
            <boxGeometry args={[0.44, 0.88, 1.38]} />
          </mesh>
          <mesh position={[5.25, 5.04, 0]} material={graniteMat} castShadow>
            <boxGeometry args={[0.56, 0.14, 1.46]} />
          </mesh>
        </group>
      ))}

      {/* Angular Columnar Basalt Sea Stacks */}
      {seaStackGroups.map((st, idx) => (
        <mesh
          key={idx}
          geometry={stackGeos[idx]}
          position={[st.pos[0], st.pos[1] + st.h * 0.36, st.pos[2]]}
          rotation={[0.04, st.seed, -0.05]}
          material={stackMat}
          castShadow
          receiveShadow
        />
      ))}

      {/* Seawall stone stair flight descending cleanly to timber landing jetty */}
      <group rotation={[0, Math.PI * 0.72, 0]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh
            key={i}
            position={[0, 3.88 - i * 0.32, 5.35 + i * 0.52]}
            material={graniteMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[1.68, 0.38, 0.6]} />
          </mesh>
        ))}
        {[-0.78, 0.78].map((rx, sIdx) => (
          <mesh key={sIdx} position={[rx, 3.45, 7.22]} rotation={[0.56, 0, 0]} material={ironMat}>
            <cylinderGeometry args={[0.032, 0.032, 4.9, 8]} />
          </mesh>
        ))}
      </group>

      {/* Timber Landing Jetty connecting straight into stair bottom */}
      <group position={[-6.2, 1.56, 5.0]} rotation={[0, Math.PI * 0.72, 0]}>
        {[-0.72, 0.72].map((bx, idx) => (
          <mesh key={idx} position={[0, -0.08, 3.05]} material={timberMat} castShadow receiveShadow>
            <boxGeometry args={[0.18, 0.22, 6.4]} />
          </mesh>
        ))}
        {jettyPlanks.map((pz, idx) => (
          <mesh key={idx} position={[0, 0.06, pz + 0.15]} material={timberMat} receiveShadow castShadow>
            <boxGeometry args={[1.95, 0.09, 0.35]} />
          </mesh>
        ))}
        {pilingXs.map((pz, idx) => (
          <React.Fragment key={idx}>
            {[-0.86, 0.86].map((px, pIdx) => (
              <group key={pIdx} position={[px, -1.65, pz]}>
                <mesh material={timberMat} castShadow receiveShadow>
                  <cylinderGeometry args={[0.16, 0.19, 4.5, 10]} />
                </mesh>
                <mesh position={[0, 1.72, 0]} material={ironMat}>
                  <cylinderGeometry args={[0.18, 0.18, 0.12, 10]} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, -0.95, pz]} rotation={[0, 0, 0.65]} material={timberMat}>
              <boxGeometry args={[0.12, 2.2, 0.12]} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Cast-iron mooring bollard & coiled rope */}
        <group position={[0.68, 0.11, 5.45]}>
          <mesh material={ironMat} castShadow>
            <cylinderGeometry args={[0.13, 0.17, 0.44, 12]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} material={ironMat}>
            <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
          </mesh>
          {[0.08, 0.14, 0.2].map((ry, rIdx) => (
            <mesh key={rIdx} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.165, 0.028, 6, 16]} />
              <meshStandardMaterial color="#8c7352" roughness={0.92} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Wind-bent Multi-Blade Coastal Grass Clumps */}
      {grassTufts.map((g, idx) => {
        const sway = (0.18 + storm * 0.36) * (0.65 + 0.35 * Math.sin(t * 4.8 + g.phase));
        return (
          <group key={idx} position={[g.x, g.y, g.z]} rotation={[0, g.yaw, sway]} scale={g.s}>
            {[0, 0.9, 1.85, 2.7].map((ry, bIdx) => (
              <mesh key={bIdx} geometry={bladeGeo} material={grassMat} rotation={[0.15, ry, (bIdx - 1.5) * 0.18]} />
            ))}
          </group>
        );
      })}
    </group>
  );
};
