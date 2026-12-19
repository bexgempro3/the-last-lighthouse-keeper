import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";
import {
  createBrushedBrassMaps,
  createContactShadowTexture,
  createGraniteMasonryMaps,
  createVerdigrisCopperMaps,
} from "../textures";

interface LighthouseTowerProps {
  /** Base Y of the tower shaft (default 4.2m seated onto cliff pad) */
  baseY?: number;
  /** Weathervane yaw in radians (wind-driven) */
  vaneAngle?: number;
  /** Include cupola & roof above lantern room (toggle off for open-top AssetQA detail) */
  includeCupola?: boolean;
  /** Interior stairwell glow intensity (0..1) */
  stairGlow?: number;
}

export const TOWER_DECK_Y = 20.0;
export const CUPOLA_BASE_Y = 23.85;
const LOCAL_CUPOLA_Y = 19.65; // relative to baseY (15.8 deck + 3.85 lantern enclosure)

export const LighthouseTower: React.FC<LighthouseTowerProps> = ({
  baseY = 4.2,
  vaneAngle = 0,
  includeCupola = true,
  stairGlow = 0.75,
}) => {
  const { granite, plinthGranite, copper, brass, contactTex } = useMemo(() => {
    return {
      granite: createGraniteMasonryMaps(4, 6),
      plinthGranite: createGraniteMasonryMaps(5, 2),
      copper: createVerdigrisCopperMaps(3, 2),
      brass: createBrushedBrassMaps(1, 1),
      contactTex: createContactShadowTexture(),
    };
  }, []);

  const shaftGeo = useMemo(() => {
    // Classic Smeaton-inspired parabolic wave-swept granite profile
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(4.05, -0.65),
      new THREE.Vector2(4.02, 0.0),
      new THREE.Vector2(3.85, 0.55),
      new THREE.Vector2(3.52, 1.35),
      new THREE.Vector2(3.26, 2.8),
      new THREE.Vector2(2.96, 5.4),
      new THREE.Vector2(2.74, 8.6),
      new THREE.Vector2(2.58, 11.4),
      new THREE.Vector2(2.46, 13.7),
      new THREE.Vector2(2.42, 14.55),
      new THREE.Vector2(2.72, 14.95),
      new THREE.Vector2(3.15, 15.28),
      new THREE.Vector2(3.75, 15.48),
      new THREE.Vector2(3.82, 15.8),
      new THREE.Vector2(2.95, 15.8),
      new THREE.Vector2(2.95, 15.5),
    ];
    return new THREE.LatheGeometry(pts, 48);
  }, []);

  const cupolaGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(3.18, 0.0),
      new THREE.Vector2(3.24, 0.14),
      new THREE.Vector2(3.02, 0.34),
      new THREE.Vector2(2.86, 0.85),
      new THREE.Vector2(2.48, 1.48),
      new THREE.Vector2(1.88, 2.04),
      new THREE.Vector2(1.12, 2.46),
      new THREE.Vector2(0.42, 2.66),
      new THREE.Vector2(0.0, 2.7),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, []);

  const corbelGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(1.25, 0);
    shape.lineTo(1.25, 0.24);
    shape.bezierCurveTo(0.86, 0.24, 0.56, 0.56, 0.35, 1.05);
    shape.lineTo(0, 1.05);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
  }, []);

  const stoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: granite.map,
        roughnessMap: granite.roughnessMap,
        bumpMap: granite.bumpMap,
        bumpScale: 0.06,
        roughness: 0.86,
        metalness: 0.03,
        color: "#cfd0ca",
      }),
    [granite]
  );

  const plinthMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: plinthGranite.map,
        roughnessMap: plinthGranite.roughnessMap,
        bumpMap: plinthGranite.bumpMap,
        bumpScale: 0.08,
        roughness: 0.72,
        metalness: 0.05,
        color: "#8e928d",
      }),
    [plinthGranite]
  );

  const copperMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: copper.map,
        roughnessMap: copper.roughnessMap,
        bumpMap: copper.bumpMap,
        bumpScale: 0.04,
        roughness: 0.62,
        metalness: 0.58,
      }),
    [copper]
  );

  const ironMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.ironDark,
        roughness: 0.52,
        metalness: 0.78,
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
        roughness: 0.34,
        metalness: 0.88,
      }),
    [brass]
  );

  const copperPipeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.copperPipe,
        roughness: 0.42,
        metalness: 0.72,
      }),
    []
  );

  const stairWindowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#3b2c1a",
        emissive: PALETTE.beamAmber,
        emissiveIntensity: 1.1 * stairGlow,
        roughness: 0.25,
      }),
    [stairGlow]
  );

  const corbelAngles = useMemo(() => Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2), []);
  const stanchionAngles = useMemo(() => Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2), []);
  const cupolaRibs = useMemo(() => Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2), []);
  const ladderRungs = useMemo(() => Array.from({ length: 18 }, (_, i) => 4.2 + i * 0.62), []);
  const hoopHeights = useMemo(() => [7.2, 9.6, 12.0, 14.4], []);

  const windowSpecs = useMemo(
    () => [
      { y: 7.4, angle: 0.45, r: 2.86 },
      { y: 11.2, angle: 1.85, r: 2.66 },
      { y: 14.9, angle: 3.15, r: 2.52 },
    ],
    []
  );

  // Horizontal weathering/band trim rings along tower shaft
  const bandSpecs = [
    { y: 2.75, r: 3.29, h: 0.28 },
    { y: 6.2, r: 2.91, h: 0.16 },
    { y: 13.7, r: 2.48, h: 0.2 },
  ];

  // Downspout curve following tower batter
  const downspoutGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.62, 15.32, 0),
      new THREE.Vector3(3.22, 14.98, 0),
      new THREE.Vector3(2.68, 14.55, 0),
      new THREE.Vector3(2.74, 11.4, 0),
      new THREE.Vector3(2.92, 8.6, 0),
      new THREE.Vector3(3.16, 5.4, 0),
      new THREE.Vector3(3.46, 2.8, 0),
      new THREE.Vector3(3.72, 1.35, 0),
      new THREE.Vector3(4.02, 0.55, 0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.055, 10, false);
  }, []);

  const ladderClampYs = [4.6, 7.6, 10.6, 13.6];
  const downspoutClampYs = [14.2, 11.4, 8.6, 5.4, 2.8];

  const shaftRadiusAt = (localY: number): number => {
    if (localY < 1.35) return 3.85 - localY * 0.24;
    if (localY < 5.4) return 3.52 - ((localY - 1.35) / 4.05) * 0.56;
    if (localY < 11.4) return 2.96 - ((localY - 5.4) / 6.0) * 0.38;
    return 2.58 - ((localY - 11.4) / 3.2) * 0.16;
  };

  return (
    <group name="LighthouseTower" position={[0, baseY, 0]}>
      {/* Ground contact shadow disc seated on cliff pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[12.5, 12.5]} />
        <meshBasicMaterial map={contactTex} transparent opacity={0.82} depthWrite={false} />
      </mesh>

      {/* Primary granite battered shaft + flared plinth */}
      <mesh geometry={shaftGeo} material={stoneMat} castShadow receiveShadow />

      {/* Wet darker masonry plinth collar */}
      <mesh position={[0, 0.5, 0]} material={plinthMat} castShadow receiveShadow>
        <cylinderGeometry args={[3.62, 4.04, 1.45, 48]} />
      </mesh>

      {/* Horizontal cut-stone stringcourses */}
      {bandSpecs.map((b, idx) => (
        <mesh key={idx} position={[0, b.y, 0]} material={plinthMat} castShadow receiveShadow>
          <cylinderGeometry args={[b.r, b.r + 0.05, b.h, 40]} />
        </mesh>
      ))}

      {/* Classic muted maritime band near upper third for figure-ground silhouette */}
      <mesh position={[0, 10.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.61, 2.71, 2.15, 44]} />
        <meshStandardMaterial
          map={granite.map}
          roughnessMap={granite.roughnessMap}
          bumpMap={granite.bumpMap}
          bumpScale={0.05}
          color="#5c2d29"
          roughness={0.84}
        />
      </mesh>

      {/* 16 Corbel brackets supporting cantilevered gallery deck */}
      {corbelAngles.map((a, idx) => (
        <group key={idx} rotation={[0, a, 0]}>
          <mesh
            geometry={corbelGeo}
            material={plinthMat}
            position={[2.46, 15.25, -0.12]}
            rotation={[Math.PI, Math.PI, 0]}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* Cast-iron gallery railing: stanchions, finials, top/mid/toe rails */}
      <group position={[0, 15.8, 0]}>
        <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMat} castShadow>
          <torusGeometry args={[3.68, 0.042, 10, 64]} />
        </mesh>
        <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMat} castShadow>
          <torusGeometry args={[3.68, 0.028, 8, 64]} />
        </mesh>
        <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMat} castShadow>
          <torusGeometry args={[3.68, 0.024, 8, 64]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
          <torusGeometry args={[3.72, 0.055, 8, 64]} />
        </mesh>
        {stanchionAngles.map((a, idx) => (
          <group key={idx} position={[Math.cos(a) * 3.68, 0, Math.sin(a) * 3.68]}>
            <mesh position={[0, 0.56, 0]} material={ironMat} castShadow>
              <cylinderGeometry args={[0.032, 0.042, 1.12, 8]} />
            </mesh>
            <mesh position={[0, 1.14, 0]} material={brassMat}>
              <sphereGeometry args={[0.052, 10, 8]} />
            </mesh>
            {/* Base mounting flange plate */}
            <mesh position={[0, 0.02, 0]} material={ironMat}>
              <cylinderGeometry args={[0.09, 0.1, 0.04, 8]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Arched Iron Entry Door facing jetty (-X, +Z) */}
      <group rotation={[0, Math.PI * 0.72, 0]}>
        <group position={[0, 0.45, 3.68]}>
          {/* Stone threshold steps */}
          <mesh position={[0, -0.35, 0.55]} material={plinthMat} receiveShadow castShadow>
            <boxGeometry args={[2.1, 0.26, 1.15]} />
          </mesh>
          <mesh position={[0, -0.14, 0.35]} material={plinthMat} receiveShadow castShadow>
            <boxGeometry args={[1.85, 0.22, 0.8]} />
          </mesh>
          <mesh position={[0, 0.04, 0.2]} material={plinthMat} receiveShadow castShadow>
            <boxGeometry args={[1.65, 0.16, 0.55]} />
          </mesh>
          {/* Thick granite door surround jambs & pediment */}
          <mesh position={[-0.68, 1.12, 0.04]} material={plinthMat} castShadow receiveShadow>
            <boxGeometry args={[0.3, 2.15, 0.42]} />
          </mesh>
          <mesh position={[0.68, 1.12, 0.04]} material={plinthMat} castShadow receiveShadow>
            <boxGeometry args={[0.3, 2.15, 0.42]} />
          </mesh>
          <mesh position={[0, 2.26, 0.1]} material={plinthMat} castShadow receiveShadow>
            <boxGeometry args={[1.76, 0.32, 0.54]} />
          </mesh>
          <mesh position={[0, 2.52, 0.16]} material={plinthMat} castShadow receiveShadow>
            <boxGeometry args={[1.94, 0.16, 0.62]} />
          </mesh>
          {/* Recessed heavy iron door leaf */}
          <mesh position={[0, 1.08, -0.02]} material={ironMat} castShadow>
            <boxGeometry args={[1.08, 1.98, 0.12]} />
          </mesh>
          {/* Horizontal iron strap hinges & brass ring pull */}
          <mesh position={[-0.08, 1.62, 0.05]} material={ironMat}>
            <boxGeometry args={[0.9, 0.09, 0.04]} />
          </mesh>
          <mesh position={[-0.08, 0.58, 0.05]} material={ironMat}>
            <boxGeometry args={[0.9, 0.09, 0.04]} />
          </mesh>
          <mesh position={[0.34, 1.02, 0.07]} material={brassMat}>
            <torusGeometry args={[0.075, 0.018, 8, 16]} />
          </mesh>
          {/* Small storm bulkhead lamp over door */}
          <mesh position={[0, 2.02, 0.36]} material={ironMat}>
            <cylinderGeometry args={[0.09, 0.11, 0.08, 12]} />
          </mesh>
          <mesh position={[0, 1.92, 0.36]}>
            <sphereGeometry args={[0.075, 10, 8]} />
            <meshStandardMaterial color="#ffe4a6" emissive="#ff9b35" emissiveIntensity={1.6 * stairGlow} />
          </mesh>
        </group>
      </group>

      {/* Recessed Helical Slit Windows */}
      {windowSpecs.map((w, idx) => (
        <group key={idx} rotation={[0, w.angle, 0]}>
          <group position={[0, w.y - baseY, w.r]}>
            <mesh position={[0, -0.58, 0.12]} material={plinthMat} castShadow>
              <boxGeometry args={[0.88, 0.16, 0.36]} />
            </mesh>
            <mesh position={[0, 0.58, 0.1]} material={plinthMat} castShadow>
              <boxGeometry args={[0.86, 0.18, 0.34]} />
            </mesh>
            <mesh position={[-0.36, 0, 0.08]} material={plinthMat} castShadow>
              <boxGeometry args={[0.16, 1.05, 0.28]} />
            </mesh>
            <mesh position={[0.36, 0, 0.08]} material={plinthMat} castShadow>
              <boxGeometry args={[0.16, 1.05, 0.28]} />
            </mesh>
            <mesh position={[0, 0, 0.02]} material={stairWindowMat}>
              <boxGeometry args={[0.52, 0.96, 0.06]} />
            </mesh>
            {/* Brass muntin cross */}
            <mesh position={[0, 0, 0.06]} material={brassMat}>
              <boxGeometry args={[0.04, 0.96, 0.04]} />
            </mesh>
            <mesh position={[0, 0.12, 0.06]} material={brassMat}>
              <boxGeometry args={[0.52, 0.04, 0.04]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Exterior Iron Storm Ladder with safety hoops & wall clamps */}
      <group rotation={[0, -Math.PI * 0.48, 0]}>
        {[-0.24, 0.24].map((xOff, sIdx) => (
          <mesh key={sIdx} position={[xOff, 9.6, 2.95]} material={ironMat} castShadow>
            <cylinderGeometry args={[0.026, 0.026, 11.2, 8]} />
          </mesh>
        ))}
        {ladderRungs.map((ry, rIdx) => (
          <mesh key={rIdx} position={[0, ry, 2.95]} rotation={[0, 0, Math.PI / 2]} material={ironMat}>
            <cylinderGeometry args={[0.018, 0.018, 0.48, 6]} />
          </mesh>
        ))}
        {ladderClampYs.map((cy, cIdx) => {
          const rWall = shaftRadiusAt(cy);
          return (
            <React.Fragment key={cIdx}>
              {[-0.24, 0.24].map((xOff, sIdx) => (
                <mesh key={sIdx} position={[xOff, cy, (rWall + 2.95) * 0.5]} material={ironMat}>
                  <boxGeometry args={[0.06, 0.06, Math.max(0.2, 2.95 - rWall + 0.14)]} />
                </mesh>
              ))}
            </React.Fragment>
          );
        })}
        {hoopHeights.map((hy, hIdx) => (
          <mesh key={hIdx} position={[0, hy, 3.22]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
            <torusGeometry args={[0.38, 0.018, 6, 16, Math.PI]} />
          </mesh>
        ))}
      </group>

      {/* Copper Downspout with bronze saddle clamps */}
      <group rotation={[0, Math.PI * 0.22, 0]}>
        <mesh geometry={downspoutGeo} material={copperPipeMat} castShadow />
        {downspoutClampYs.map((cy, idx) => {
          const rWall = shaftRadiusAt(cy);
          return (
            <mesh key={idx} position={[rWall + 0.08, cy, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
              <torusGeometry args={[0.078, 0.018, 6, 12]} />
            </mesh>
          );
        })}
      </group>

      {/* Oxidized Verdigris Copper Cupola Dome, Ribs, Ventilator Ball & Lightning Rod */}
      {includeCupola && (
        <group position={[0, LOCAL_CUPOLA_Y, 0]}>
          {/* Gutter ring under cupola */}
          <mesh position={[0, 0.06, 0]} material={copperMat} castShadow>
            <cylinderGeometry args={[3.28, 3.04, 0.18, 40]} />
          </mesh>
          {/* Main dome shell */}
          <mesh geometry={cupolaGeo} material={copperMat} castShadow receiveShadow />
          {/* 16 standing seam ribs */}
          {cupolaRibs.map((a, idx) => (
            <group key={idx} rotation={[0, a, 0]}>
              <mesh position={[1.76, 1.38, 0]} rotation={[0, 0, 0.72]} material={copperMat} castShadow>
                <boxGeometry args={[0.06, 2.55, 0.06]} />
              </mesh>
              <mesh position={[3.04, 0.28, 0]} material={brassMat}>
                <sphereGeometry args={[0.032, 6, 6]} />
              </mesh>
            </group>
          ))}
          {/* Ventilator collar & copper sphere */}
          <mesh position={[0, 2.75, 0]} material={copperMat} castShadow>
            <cylinderGeometry args={[0.42, 0.56, 0.42, 20]} />
          </mesh>
          <mesh position={[0, 3.16, 0]} material={brassMat} castShadow>
            <sphereGeometry args={[0.38, 24, 18]} />
          </mesh>
          {/* Weathervane arrow pivoting in wind */}
          <group position={[0, 3.72, 0]} rotation={[0, vaneAngle, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={brassMat} castShadow>
              <cylinderGeometry args={[0.022, 0.022, 1.55, 8]} />
            </mesh>
            <mesh position={[0.78, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={brassMat}>
              <coneGeometry args={[0.08, 0.26, 4]} />
            </mesh>
            <mesh position={[-0.68, 0, 0]} material={brassMat}>
              <boxGeometry args={[0.36, 0.24, 0.025]} />
            </mesh>
          </group>
          {/* Tall lightning rod spire */}
          <mesh position={[0, 4.18, 0]} material={copperPipeMat} castShadow>
            <cylinderGeometry args={[0.015, 0.048, 1.65, 10]} />
          </mesh>
          <mesh position={[0, 5.02, 0]} material={brassMat}>
            <coneGeometry args={[0.045, 0.18, 8]} />
          </mesh>
        </group>
      )}
    </group>
  );
};
