import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";
import { createBeamMaterial } from "../shaders/beamShader";
import {
  createBrushedBrassMaps,
  createPressureGaugeTexture,
} from "../textures";

interface FresnelLensProps {
  /** World Y position of the lantern floor (20.0m) */
  floorY?: number;
  /** Lens rotation angle in radians */
  angle?: number;
  /** Beam intensity 0..1.35 (dims during S7 gear jam, flares in S8) */
  beamIntensity?: number;
  /** Storm strength 0..1 (rain modulation in volumetric beam) */
  storm?: number;
  /** Simulation time in seconds */
  t?: number;
  /** Gear spin speed factor for centrifugal governor flare */
  spinFactor?: number;
  /** Pressure gauge needle angle (-1..1) */
  pressure?: number;
  /** Manual crank angle (rotates during S8) */
  crankAngle?: number;
  /** Brief spark burst intensity during S7 gear jam (0..1) */
  jamSpark?: number;
  /** Hide volumetric cones inside AssetQA so prism geometry inspects cleanly */
  showBeams?: boolean;
}

export const FresnelLens: React.FC<FresnelLensProps> = ({
  floorY = 20.0,
  angle = 0,
  beamIntensity = 1.0,
  storm = 1.0,
  t = 0,
  spinFactor = 1.0,
  pressure = 0.25,
  crankAngle = 0,
  jamSpark = 0,
  showBeams = true,
}) => {
  const { brassMaps, gaugeTex, beamMat } = useMemo(
    () => ({
      brassMaps: createBrushedBrassMaps(2, 2),
      gaugeTex: createPressureGaugeTexture(),
      beamMat: createBeamMaterial(),
    }),
    []
  );

  // Sync shader uniforms deterministically on every render
  beamMat.uniforms.uTime.value = t;
  beamMat.uniforms.uIntensity.value = beamIntensity;
  beamMat.uniforms.uStorm.value = storm;
  beamMat.uniforms.uColorHot.value.set(beamIntensity < 0.35 ? "#FF8C48" : PALETTE.beamCore);
  beamMat.uniforms.uColorWarm.value.set(beamIntensity < 0.35 ? PALETTE.emberDim : PALETTE.beamAmber);

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: brassMaps.map,
        roughnessMap: brassMaps.roughnessMap,
        bumpMap: brassMaps.bumpMap,
        bumpScale: 0.02,
        metalness: 0.9,
        roughness: 0.28,
      }),
    [brassMaps]
  );

  const bronzeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#6a4d2c",
        metalness: 0.85,
        roughness: 0.38,
      }),
    []
  );

  const ironMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.ironDark,
        metalness: 0.78,
        roughness: 0.48,
      }),
    []
  );

  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#dcebe4",
        transmission: 0.72,
        transparent: true,
        opacity: 0.88,
        ior: 1.52,
        roughness: 0.07,
        thickness: 0.32,
        metalness: 0.05,
        envMapIntensity: 1.5,
      }),
    []
  );

  // Multi-tiered dioptric + catadioptric Fresnel prism profile
  const lensRings = useMemo(() => {
    const items: Array<{ y: number; rOut: number; rIn: number; h: number }> = [];
    // Lower catadioptric stepped rings
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      items.push({
        y: -0.92 + i * 0.16,
        rOut: 0.82 + f * 0.24,
        rIn: 0.74 + f * 0.22,
        h: 0.11,
      });
    }
    // Central dioptric belt
    items.push({ y: -0.22, rOut: 1.08, rIn: 0.98, h: 0.16 });
    items.push({ y: 0.0, rOut: 1.11, rIn: 0.98, h: 0.24 });
    items.push({ y: 0.22, rOut: 1.08, rIn: 0.98, h: 0.16 });
    // Upper catadioptric crown rings
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      items.push({
        y: 0.44 + i * 0.15,
        rOut: 1.04 - f * 0.38,
        rIn: 0.95 - f * 0.36,
        h: 0.11,
      });
    }
    return items;
  }, []);

  const ringGeos = useMemo(() => {
    return lensRings.map((spec) => {
      const pts = [
        new THREE.Vector2(spec.rIn, -spec.h * 0.5),
        new THREE.Vector2(spec.rOut, -spec.h * 0.35),
        new THREE.Vector2(spec.rOut + 0.045, 0),
        new THREE.Vector2(spec.rOut, spec.h * 0.48),
        new THREE.Vector2(spec.rIn, spec.h * 0.42),
      ];
      return { y: spec.y, geo: new THREE.LatheGeometry(pts, 48) };
    });
  }, [lensRings]);

  // Pedestal base profile
  const pedestalGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(1.02, 0.0),
      new THREE.Vector2(0.98, 0.16),
      new THREE.Vector2(0.84, 0.28),
      new THREE.Vector2(0.76, 0.95),
      new THREE.Vector2(0.88, 1.15),
      new THREE.Vector2(1.16, 1.32),
      new THREE.Vector2(1.18, 1.56),
      new THREE.Vector2(1.04, 1.62),
      new THREE.Vector2(0.92, 1.48),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, []);

  const crownTeeth = useMemo(() => Array.from({ length: 32 }, (_, i) => (i / 32) * Math.PI * 2), []);
  const frameRibs = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2), []);
  const bullseyeRings = [0.22, 0.38, 0.54, 0.68];

  // Volumetric dual beam cones (open ended, UV.y 0 at lens -> 1 far away)
  const beamGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(7.2, 0.72, 74, 32, 1, true);
    g.translate(0, 37, 0);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  const govAngle = angle * 4.2 + t * 2.2 * spinFactor;
  const govFlare = 0.22 + 0.36 * Math.min(1.2, Math.max(0.05, spinFactor));
  const sparkSeeds = [0.2, 0.85, 1.4, 2.2, 2.9, 3.6, 4.4, 5.2, 5.9];

  return (
    <group name="FresnelLens" position={[0, floorY, 0]}>
      {/* Stationary cast-iron clockwork pedestal */}
      <mesh geometry={pedestalGeo} material={ironMat} castShadow receiveShadow />

      {/* Mercury bath outer bronze rim */}
      <mesh position={[0, 1.54, 0]} rotation={[Math.PI / 2, 0, 0]} material={bronzeMat} castShadow>
        <torusGeometry args={[1.09, 0.08, 12, 48]} />
      </mesh>
      {/* Reflective liquid mercury surface */}
      <mesh position={[0, 1.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.88, 1.07, 48]} />
        <meshStandardMaterial color="#b4bcc2" metalness={0.98} roughness={0.04} />
      </mesh>

      {/* Brass weight-drive cylinder column & inspection plate */}
      <mesh position={[0.92, 0.62, 0.28]} material={brassMat} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 1.24, 20]} />
      </mesh>
      <mesh position={[0.92, 1.24, 0.28]} material={bronzeMat}>
        <cylinderGeometry args={[0.17, 0.17, 0.06, 20]} />
      </mesh>

      {/* Pinion shaft + manual crank housing (right/+X side for S4 & S8 close-ups) */}
      <group position={[1.18, 1.38, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={ironMat} castShadow>
          <cylinderGeometry args={[0.065, 0.065, 0.56, 16]} />
        </mesh>
        {/* Small bevel pinion meshing visibly with rotating crown gear */}
        <group position={[-0.08, 0.18, 0]} rotation={[angle * 4.0, 0, Math.PI / 2]}>
          <mesh material={brassMat} castShadow>
            <cylinderGeometry args={[0.17, 0.23, 0.13, 18]} />
          </mesh>
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.21, 0.01, Math.sin(a) * 0.21]}
                rotation={[0, -a, 0]}
                material={brassMat}
              >
                <boxGeometry args={[0.05, 0.12, 0.044]} />
              </mesh>
            );
          })}
        </group>

        {/* Centrifugal Flyball Governor */}
        <group position={[0.12, 0.24, 0.28]}>
          <mesh material={ironMat} castShadow>
            <cylinderGeometry args={[0.028, 0.036, 0.52, 12]} />
          </mesh>
          <group rotation={[0, govAngle, 0]} position={[0, 0.24, 0]}>
            {[-1, 1].map((side) => (
              <group key={side} rotation={[0, 0, side * govFlare]}>
                <mesh position={[0, -0.17, 0]} material={brassMat}>
                  <cylinderGeometry args={[0.012, 0.012, 0.34, 8]} />
                </mesh>
                <mesh position={[0, -0.34, 0]} material={brassMat} castShadow>
                  <sphereGeometry args={[0.075, 16, 12]} />
                </mesh>
              </group>
            ))}
          </group>
        </group>

        {/* Brass Pressure Gauge Dial facing camera-friendly +Z */}
        <group position={[0.16, -0.12, 0.22]} rotation={[0, 0.22, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
            <cylinderGeometry args={[0.135, 0.145, 0.06, 24]} />
          </mesh>
          <mesh position={[0, 0, 0.032]}>
            <circleGeometry args={[0.118, 24]} />
            <meshStandardMaterial map={gaugeTex} roughness={0.4} />
          </mesh>
          {/* Trembling needle */}
          <group position={[0, 0, 0.038]} rotation={[0, 0, -pressure * 1.45]}>
            <mesh position={[0, 0.042, 0]}>
              <boxGeometry args={[0.012, 0.092, 0.008]} />
              <meshStandardMaterial color="#1a1210" />
            </mesh>
          </group>
        </group>

        {/* Manual Hand Crank Lever (for S8 climax) */}
        <group position={[0.3, 0, 0]} rotation={[crankAngle, 0, 0]}>
          <mesh material={ironMat} castShadow position={[0, 0.22, 0]}>
            <boxGeometry args={[0.06, 0.48, 0.07]} />
          </mesh>
          <mesh position={[0.14, 0.44, 0]} rotation={[0, 0, Math.PI / 2]} material={brassMat} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 0.28, 12]} />
          </mesh>
        </group>

        {/* Gear-jam amber spark burst (visible strictly during S7 jam) */}
        {jamSpark > 0.01 && (
          <group position={[-0.2, 0.14, 0.08]}>
            {sparkSeeds.map((sa, idx) => {
              const dist = 0.06 + jamSpark * (0.28 + (idx % 3) * 0.16);
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(sa) * dist * 0.7, Math.sin(sa) * dist * 0.8 + 0.05, Math.sin(sa * 2.1) * dist * 0.5]}
                >
                  <sphereGeometry args={[0.022 * jamSpark + 0.008, 6, 6]} />
                  <meshBasicMaterial color={idx % 2 === 0 ? "#fff1b8" : "#ff8c2b"} />
                </mesh>
              );
            })}
          </group>
        )}
      </group>

      {/* Incandescent Oil-Vapor Mantle Lamp (stationary inside turning drum) */}
      <group position={[0, 2.55, 0]}>
        {/* Fuel column rising from pedestal center */}
        <mesh position={[0, -0.58, 0]} material={brassMat} castShadow>
          <cylinderGeometry args={[0.11, 0.16, 1.05, 18]} />
        </mesh>
        <mesh position={[0, -0.1, 0]} material={bronzeMat}>
          <cylinderGeometry args={[0.19, 0.15, 0.18, 18]} />
        </mesh>
        {/* Glowing mantle core */}
        <mesh>
          <sphereGeometry args={[0.18, 18, 14]} />
          <meshStandardMaterial
            color={beamIntensity < 0.35 ? "#ff9e58" : "#fff5cf"}
            emissive={beamIntensity < 0.35 ? "#ff6b26" : "#ffcf6e"}
            emissiveIntensity={2.8 * Math.max(0.22, beamIntensity)}
            toneMapped={false}
          />
        </mesh>
        {/* Glass burner chimney */}
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.12, 0.21, 0.62, 20, 1, true]} />
          <meshPhysicalMaterial
            color="#fff2dc"
            transparent
            opacity={0.32}
            roughness={0.08}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Brass heat deflector hood above chimney */}
        <mesh position={[0, 0.72, 0]} material={brassMat}>
          <coneGeometry args={[0.32, 0.24, 20, 1, true]} />
        </mesh>
      </group>

      {/* Rotating Bivalve Fresnel Drum + Crown Gear */}
      <group position={[0, 2.55, 0]} rotation={[0, angle, 0]}>
        {/* Toothed bevel crown gear ring exposed clearly above pedestal lip */}
        <group position={[0, -0.94, 0]}>
          <mesh material={brassMat} castShadow>
            <cylinderGeometry args={[1.12, 1.17, 0.14, 44]} />
          </mesh>
          {crownTeeth.map((ta, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(ta) * 1.15, -0.04, Math.sin(ta) * 1.15]}
              rotation={[0, -ta, 0]}
              material={brassMat}
            >
              <boxGeometry args={[0.095, 0.11, 0.062]} />
            </mesh>
          ))}
        </group>

        {/* Bottom & Top brass carriage collars */}
        <mesh position={[0, -0.96, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat} castShadow>
          <torusGeometry args={[0.92, 0.055, 10, 48]} />
        </mesh>
        <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat} castShadow>
          <torusGeometry args={[0.66, 0.05, 10, 40]} />
        </mesh>

        {/* Concentric stepped Fresnel glass rings */}
        {ringGeos.map((rg, idx) => (
          <mesh key={idx} geometry={rg.geo} material={glassMat} position={[0, rg.y, 0]} castShadow />
        ))}

        {/* 8 vertical brass frame ribs with hex bolts */}
        {frameRibs.map((ra, idx) => (
          <group key={idx} rotation={[0, ra, 0]}>
            <mesh position={[1.06, 0.06, 0]} material={brassMat} castShadow>
              <boxGeometry args={[0.045, 2.02, 0.065]} />
            </mesh>
            <mesh position={[1.09, -0.32, 0]} material={bronzeMat}>
              <boxGeometry args={[0.04, 0.06, 0.12]} />
            </mesh>
            <mesh position={[1.09, 0.42, 0]} material={bronzeMat}>
              <boxGeometry args={[0.04, 0.06, 0.12]} />
            </mesh>
          </group>
        ))}

        {/* Dual Opposing Bivalve Bullseye Lenses (+Z and -Z) */}
        {[1, -1].map((dir) => (
          <group key={dir} position={[0, 0, dir * 1.1]} rotation={[dir === 1 ? 0 : Math.PI, 0, 0]}>
            <mesh material={glassMat}>
              <sphereGeometry args={[0.21, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
            </mesh>
            {bullseyeRings.map((rr, rIdx) => (
              <mesh key={rIdx} rotation={[0, 0, 0]} material={rIdx === 3 ? brassMat : glassMat}>
                <torusGeometry args={[rr, rIdx === 3 ? 0.042 : 0.032, 10, 32]} />
              </mesh>
            ))}
            {/* Volumetric beam cone radiating outward along local +Z */}
            {showBeams && beamIntensity > 0.04 && (
              <mesh geometry={beamGeo} material={beamMat} position={[0, 0, 0.18]} />
            )}
          </group>
        ))}
      </group>
    </group>
  );
};
