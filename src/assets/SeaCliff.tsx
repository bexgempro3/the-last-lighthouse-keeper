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
  // Subtle organic basalt outcrop lobes
  const lobe =
    Math.sin(angle * 3 + 0.6) * 1.15 +
    Math.cos(angle * 5 - 1.2) * 0.62 +
    Math.sin(angle * 2 - 0.3) * 0.78;
  const effR = r + lobe * 0.9;

  // Flat engineered granite pad for the lighthouse tower (r <= 5.2m)
  if (r <= 5.2) return 4.2;

  const t = Math.max(0, Math.min(1, (effR - 5.2) / 9.2));
  // Terraced stepped drop from 4.2m down to submerged -3.6m
  const drop = 4.2 - Math.pow(t, 1.55) * 7.8;
  const crag =
    Math.sin(x * 0.55 + z * 0.35) * 0.38 +
    Math.cos(x * 0.95 - z * 0.8) * 0.22 +
    Math.sin(r * 1.4) * 0.16;
  const cragMask = Math.min(1, Math.max(0, (r - 5.2) / 3.0)) * (1 - Math.max(0, (r - 13.5) / 6.0));
  return drop + crag * cragMask;
}

interface SeaCliffProps {
  /** Simulation time in seconds (drives grass wind sway) */
  t?: number;
  /** Storm strength 0..1 */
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

  // Sculpted high-resolution basalt island mesh driven directly by groundY(x, z)
  const cliffGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(36, 36, 68, 68);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cHigh = new THREE.Color("#3b444d");
    const cMid = new THREE.Color("#252d35");
    const cWet = new THREE.Color("#0e1318");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundY(x, z);
      pos.setY(i, y);

      // Tide-line darkening below y = 1.8m
      if (y < 1.8) {
        tmp.copy(cWet).lerp(cMid, Math.max(0, (y + 2.2) / 4.0));
      } else {
        tmp.copy(cMid).lerp(cHigh, Math.min(1, (y - 1.8) / 2.6));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  const basaltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: basalt.map,
        roughnessMap: basalt.roughnessMap,
        bumpMap: basalt.bumpMap,
        bumpScale: 0.14,
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.08,
      }),
    [basalt]
  );

  const graniteMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: granite.map,
        roughnessMap: granite.roughnessMap,
        bumpMap: granite.bumpMap,
        bumpScale: 0.05,
        color: "#8f928d",
        roughness: 0.78,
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
        roughness: 0.62,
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
        color: PALETTE.grassMuted,
        roughness: 0.88,
        side: THREE.DoubleSide,
      }),
    []
  );

  // Secondary rocky sea stacks flanking the main island
  const seaStacks = useMemo(
    () => [
      { pos: [14.5, -0.4, -7.8] as [number, number, number], scale: [3.2, 4.2, 2.8] as [number, number, number], rot: 0.4 },
      { pos: [-16.2, -0.8, -5.5] as [number, number, number], scale: [2.6, 3.1, 2.4] as [number, number, number], rot: 1.7 },
      { pos: [9.8, -1.0, 12.2] as [number, number, number], scale: [2.9, 2.4, 2.2] as [number, number, number], rot: 2.3 },
      { pos: [-9.2, -0.9, -13.5] as [number, number, number], scale: [3.6, 2.8, 3.0] as [number, number, number], rot: 0.9 },
    ],
    []
  );

  // Coastal grass tuft positions clinging to rock ledges above tide line
  const grassTufts = useMemo(() => {
    const pts: Array<{ x: number; y: number; z: number; yaw: number; s: number; phase: number }> = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (i % 3) * 0.11;
      const r = 5.4 + (i % 5) * 0.65;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundY(x, z);
      if (y > 2.2) {
        pts.push({ x, y: y - 0.04, z, yaw: a * 1.7, s: 0.65 + (i % 4) * 0.18, phase: i * 0.83 });
      }
    }
    return pts;
  }, []);

  // Curved seawall stones wrapping tower base rim
  const wallAngles = useMemo(() => Array.from({ length: 14 }, (_, i) => -0.6 + (i / 13) * Math.PI * 1.15), []);

  // Jetty planks & pilings extending toward -X/+Z
  const jettyPlanks = useMemo(() => Array.from({ length: 14 }, (_, i) => i * 0.44), []);
  const pilingXs = [0.6, 2.6, 4.6, 5.8];

  return (
    <group name="SeaCliff">
      {/* Main terraced basalt cliff terrain */}
      <mesh geometry={cliffGeo} material={basaltMat} receiveShadow castShadow />

      {/* Circular dressed granite tower foundation apron */}
      <mesh position={[0, 4.08, 0]} material={graniteMat} receiveShadow castShadow>
        <cylinderGeometry args={[5.15, 5.48, 0.56, 36]} />
      </mesh>

      {/* Curved stone retaining seawall with coping caps */}
      {wallAngles.map((a, idx) => (
        <group key={idx} rotation={[0, a, 0]}>
          <mesh position={[5.25, 4.55, 0]} material={graniteMat} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.85, 1.38]} />
          </mesh>
          <mesh position={[5.25, 5.02, 0]} material={graniteMat} castShadow>
            <boxGeometry args={[0.52, 0.14, 1.44]} />
          </mesh>
        </group>
      ))}

      {/* Flanking jagged sea stacks rising from surf */}
      {seaStacks.map((st, idx) => (
        <mesh
          key={idx}
          position={st.pos}
          rotation={[0.08, st.rot, -0.06]}
          scale={st.scale}
          material={basaltMat}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}

      {/* Seawall stone stair flight descending toward landing jetty */}
      <group rotation={[0, Math.PI * 0.72, 0]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh
            key={i}
            position={[0, 3.88 - i * 0.32, 5.4 + i * 0.52]}
            material={graniteMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[1.65, 0.36, 0.58]} />
          </mesh>
        ))}
        {/* Iron stair handrail */}
        {[-0.78, 0.78].map((rx, sIdx) => (
          <mesh key={sIdx} position={[rx, 3.45, 7.25]} rotation={[0.56, 0, 0]} material={ironMat}>
            <cylinderGeometry args={[0.032, 0.032, 4.9, 8]} />
          </mesh>
        ))}
      </group>

      {/* Timber Landing Jetty Stub with pilings, cross-bracing, mooring bollard & rope */}
      <group position={[-4.8, 1.55, 5.1]} rotation={[0, Math.PI * 0.72, 0]}>
        {/* Longitudinal timber stringer beams */}
        {[-0.72, 0.72].map((bx, idx) => (
          <mesh key={idx} position={[0, -0.08, 3.0]} material={timberMat} castShadow receiveShadow>
            <boxGeometry args={[0.18, 0.22, 6.2]} />
          </mesh>
        ))}
        {/* Individual deck planks */}
        {jettyPlanks.map((pz, idx) => (
          <mesh key={idx} position={[0, 0.06, pz + 0.25]} material={timberMat} receiveShadow castShadow>
            <boxGeometry args={[1.92, 0.09, 0.36]} />
          </mesh>
        ))}
        {/* Vertical pilings + diagonal iron tie-bracing + iron cap bands */}
        {pilingXs.map((pz, idx) => (
          <React.Fragment key={idx}>
            {[-0.86, 0.86].map((px, pIdx) => (
              <group key={pIdx} position={[px, -1.6, pz]}>
                <mesh material={timberMat} castShadow receiveShadow>
                  <cylinderGeometry args={[0.16, 0.19, 4.4, 12]} />
                </mesh>
                <mesh position={[0, 1.72, 0]} material={ironMat}>
                  <cylinderGeometry args={[0.175, 0.175, 0.12, 12]} />
                </mesh>
              </group>
            ))}
            {/* Cross-brace */}
            <mesh position={[0, -0.95, pz]} rotation={[0, 0, 0.65]} material={timberMat}>
              <boxGeometry args={[0.12, 2.2, 0.12]} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Cast-iron mooring bollard & coiled hawser rope */}
        <group position={[0.68, 0.11, 5.25]}>
          <mesh material={ironMat} castShadow>
            <cylinderGeometry args={[0.13, 0.17, 0.42, 12]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} material={ironMat}>
            <cylinderGeometry args={[0.18, 0.18, 0.08, 12]} />
          </mesh>
          {[0.08, 0.14, 0.2].map((ry, rIdx) => (
            <mesh key={rIdx} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.165, 0.028, 6, 16]} />
              <meshStandardMaterial color="#806b4e" roughness={0.92} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Wind-bent Coastal Grass Tufts */}
      {grassTufts.map((g, idx) => {
        const sway = (0.14 + storm * 0.34) * (0.65 + 0.35 * Math.sin(t * 4.8 + g.phase));
        return (
          <group key={idx} position={[g.x, g.y, g.z]} rotation={[0, g.yaw, sway]} scale={g.s}>
            {[-0.18, 0, 0.2].map((rot, bIdx) => (
              <mesh key={bIdx} position={[bIdx * 0.04 - 0.04, 0.22, 0]} rotation={[0, rot, rot * 0.5]} material={grassMat}>
                <coneGeometry args={[0.075, 0.52, 4]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};
