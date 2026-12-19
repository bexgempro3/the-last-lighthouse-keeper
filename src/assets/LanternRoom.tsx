import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";
import { createRainGlassMaterial } from "../shaders/rainGlassShader";
import {
  createBrushedBrassMaps,
  createTimberPlankMaps,
} from "../textures";

interface LanternRoomProps {
  /** Lantern deck floor Y (20.0m) */
  floorY?: number;
  /** Simulation time for rain rivulets */
  t?: number;
  /** Storm strength 0..1 */
  storm?: number;
  /** Warm interior glow reflection on glazing (0..1) */
  warmGlow?: number;
  /** Hide front glazing faces when inspecting interior in AssetQA */
  cutaway?: boolean;
}

export const LanternRoom: React.FC<LanternRoomProps> = ({
  floorY = 20.0,
  t = 0,
  storm = 1.0,
  warmGlow = 1.0,
  cutaway = false,
}) => {
  const { timber, brass, glassMat } = useMemo(
    () => ({
      timber: createTimberPlankMaps(2, 2),
      brass: createBrushedBrassMaps(1, 1),
      glassMat: createRainGlassMaterial(),
    }),
    []
  );

  glassMat.uniforms.uTime.value = t;
  glassMat.uniforms.uStorm.value = storm;
  glassMat.uniforms.uWarmGlow.value = warmGlow;

  const ironMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.ironDark,
        metalness: 0.78,
        roughness: 0.48,
      }),
    []
  );

  const parapetMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#2a3137",
        metalness: 0.62,
        roughness: 0.58,
      }),
    []
  );

  const copperPipeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.copperPipe,
        metalness: 0.75,
        roughness: 0.4,
      }),
    []
  );

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: brass.map,
        roughnessMap: brass.roughnessMap,
        bumpMap: brass.bumpMap,
        bumpScale: 0.02,
        metalness: 0.88,
        roughness: 0.3,
      }),
    [brass]
  );

  const timberMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: timber.map,
        roughnessMap: timber.roughnessMap,
        bumpMap: timber.bumpMap,
        bumpScale: 0.04,
        roughness: 0.72,
      }),
    [timber]
  );

  const sides = 8;
  const radius = 2.95;
  const parapetH = 1.15;
  const glassBottom = parapetH;
  const glassTop = 3.78;
  const glassH = glassTop - glassBottom;
  const paneWidth = 2 * radius * Math.sin(Math.PI / sides);

  const angles = useMemo(() => Array.from({ length: sides }, (_, i) => (i / sides) * Math.PI * 2), []);

  // Copper oil feed pipe running from wall oil reservoir drum into floor & across to pedestal
  const oilPipeGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.32, 0.92, -0.78),
      new THREE.Vector3(-2.12, 0.92, -0.78),
      new THREE.Vector3(-2.05, 0.68, -0.78),
      new THREE.Vector3(-2.05, 0.14, -0.78),
      new THREE.Vector3(-1.45, 0.14, -0.52),
      new THREE.Vector3(-0.92, 0.14, -0.18),
      new THREE.Vector3(-0.76, 0.52, 0.0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.032, 10, false);
  }, []);

  return (
    <group name="LanternRoom" position={[0, floorY, 0]}>
      {/* Slatted cast-iron service floor */}
      <mesh position={[0, 0.02, 0]} material={ironMat} receiveShadow castShadow>
        <cylinderGeometry args={[radius + 0.06, radius + 0.06, 0.12, 32]} />
      </mesh>
      {/* Concentric floor grating rings */}
      {[1.55, 2.05, 2.52].map((gr, idx) => (
        <mesh key={idx} position={[0, 0.085, 0]} rotation={[Math.PI / 2, 0, 0]} material={parapetMat}>
          <torusGeometry args={[gr, 0.022, 6, 36]} />
        </mesh>
      ))}

      {/* Lower solid curved parapet wall (open front 2 segments in cutaway mode) */}
      {angles.map((a, idx) => {
        if (cutaway && (idx === 0 || idx === 1)) return null;
        const midA = a + Math.PI / sides;
        return (
          <group key={idx} rotation={[0, midA, 0]}>
            {/* Parapet wall panel */}
            <mesh position={[0, parapetH * 0.5, radius * Math.cos(Math.PI / sides)]} material={parapetMat} castShadow receiveShadow>
              <boxGeometry args={[paneWidth, parapetH, 0.16]} />
            </mesh>
            {/* Parapet top sill coping */}
            <mesh position={[0, parapetH + 0.03, radius * Math.cos(Math.PI / sides)]} material={ironMat}>
              <boxGeometry args={[paneWidth + 0.08, 0.09, 0.24]} />
            </mesh>
            {/* Curved/faceted glazing pane with animated rain rivulets */}
            <mesh
              position={[0, glassBottom + glassH * 0.5, radius * Math.cos(Math.PI / sides) - 0.02]}
              material={glassMat}
            >
              <planeGeometry args={[paneWidth - 0.1, glassH - 0.1]} />
            </mesh>
            {/* Slim diagonal storm wind-bracing astragals */}
            <mesh
              position={[0, glassBottom + glassH * 0.5, radius * Math.cos(Math.PI / sides) + 0.015]}
              rotation={[0, 0, 0.78]}
              material={parapetMat}
            >
              <boxGeometry args={[0.018, 3.05, 0.02]} />
            </mesh>
            <mesh
              position={[0, glassBottom + glassH * 0.5, radius * Math.cos(Math.PI / sides) + 0.015]}
              rotation={[0, 0, -0.78]}
              material={parapetMat}
            >
              <boxGeometry args={[0.018, 3.05, 0.02]} />
            </mesh>
          </group>
        );
      })}

      {/* 8 Vertical Structural Corner Mullions with gusset plates & bolt heads */}
      {angles.map((a, idx) => {
        if (cutaway && idx === 1) return null;
        return (
          <group key={idx} rotation={[0, a, 0]}>
            <mesh position={[0, glassBottom + glassH * 0.5, radius]} material={ironMat} castShadow>
              <boxGeometry args={[0.14, glassH + 0.14, 0.18]} />
            </mesh>
            {/* Bottom & top riveted corner gussets */}
            {[glassBottom + 0.16, glassTop - 0.16].map((gy, gIdx) => (
              <group key={gIdx} position={[0, gy, radius - 0.08]}>
                <mesh material={ironMat}>
                  <boxGeometry args={[0.3, 0.28, 0.08]} />
                </mesh>
                {[-0.09, 0.09].map((bx, bIdx) => (
                  <mesh key={bIdx} position={[bx, 0, -0.05]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
                    <cylinderGeometry args={[0.022, 0.022, 0.03, 6]} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        );
      })}

      {/* Upper octagonal cornice ring */}
      <mesh position={[0, glassTop + 0.08, 0]} material={ironMat} castShadow>
        <cylinderGeometry args={[radius + 0.18, radius + 0.08, 0.22, 8]} />
      </mesh>

      {/* Wall-mounted Oil Reservoir Drum + Brass Valve + Clamped Copper Pipe */}
      <group position={[-2.35, 0.85, -0.82]} rotation={[0, 0.35, 0]}>
        <mesh material={copperPipeMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.92, 20]} />
        </mesh>
        <mesh position={[0, 0.46, 0]} material={brassMat}>
          <cylinderGeometry args={[0.28, 0.28, 0.06, 20]} />
        </mesh>
        <mesh position={[0, -0.46, 0]} material={brassMat}>
          <cylinderGeometry args={[0.28, 0.28, 0.06, 20]} />
        </mesh>
        {/* Brass valve handwheel */}
        <mesh position={[0.28, 0.12, 0]} rotation={[0, 0, Math.PI / 2]} material={brassMat}>
          <torusGeometry args={[0.085, 0.016, 8, 16]} />
        </mesh>
      </group>
      <mesh geometry={oilPipeGeo} material={copperPipeMat} castShadow />
      {/* Saddle clamps anchoring copper feed pipe to floor */}
      {[-1.55, -1.08].map((cx, idx) => (
        <mesh key={idx} position={[cx, 0.13, -0.52 + idx * 0.28]} rotation={[0, 0.42, Math.PI / 2]} material={brassMat}>
          <torusGeometry args={[0.048, 0.014, 6, 12, Math.PI]} />
        </mesh>
      ))}

      {/* Timber Logbook Shelf & Brass Barometer */}
      <group position={[-1.95, 1.38, -1.62]} rotation={[0, Math.PI * 0.28, 0]}>
        <mesh material={timberMat} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.06, 0.32]} />
        </mesh>
        <mesh position={[-0.36, -0.1, -0.06]} material={ironMat}>
          <boxGeometry args={[0.04, 0.18, 0.18]} />
        </mesh>
        <mesh position={[0.36, -0.1, -0.06]} material={ironMat}>
          <boxGeometry args={[0.04, 0.18, 0.18]} />
        </mesh>
        {/* Bound leather logbook resting flush */}
        <mesh position={[-0.12, 0.065, 0]} rotation={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[0.34, 0.07, 0.24]} />
          <meshStandardMaterial color="#42251c" roughness={0.78} />
        </mesh>
        {/* Brass barometer mounted above shelf */}
        <mesh position={[0.26, 0.42, -0.1]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
          <cylinderGeometry args={[0.14, 0.15, 0.06, 20]} />
        </mesh>
      </group>

      {/* Wooden Tool Crate & Resting Steel Wrench on service floor */}
      <group position={[-1.62, 0.08, 1.48]} rotation={[0, 0.55, 0]}>
        <mesh position={[0, 0.18, 0]} material={timberMat} castShadow receiveShadow>
          <boxGeometry args={[0.62, 0.36, 0.42]} />
        </mesh>
        <mesh position={[0, 0.37, 0]} material={ironMat}>
          <boxGeometry args={[0.64, 0.03, 0.44]} />
        </mesh>
        {/* Resting iron wrench on crate lid */}
        <mesh position={[0.08, 0.4, 0.04]} rotation={[0, -0.4, 0]} material={ironMat} castShadow>
          <boxGeometry args={[0.32, 0.025, 0.045]} />
        </mesh>
      </group>

      {/* Interior brass wall sconce lantern (secondary warm fill source) */}
      <group position={[1.95, 1.72, -1.65]} rotation={[0, -0.78, 0]}>
        <mesh position={[0, 0, -0.1]} material={brassMat}>
          <boxGeometry args={[0.12, 0.24, 0.16]} />
        </mesh>
        <mesh position={[0, 0.04, 0.06]}>
          <cylinderGeometry args={[0.065, 0.08, 0.18, 12]} />
          <meshStandardMaterial
            color="#ffe6ab"
            emissive="#ff9b35"
            emissiveIntensity={1.9 * warmGlow}
          />
        </mesh>
      </group>
    </group>
  );
};
