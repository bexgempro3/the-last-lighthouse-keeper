import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";

interface StormBoatProps {
  /** World transform supplied from deterministic shipPath(t) + waveY slopes */
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Running light glow multiplier */
  lights?: number;
}

export const StormBoat: React.FC<StormBoatProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  lights = 1.0,
}) => {
  // Curved sheer hull silhouette built with ExtrudeGeometry
  const hullGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-6.2, 0.35); // stern bottom
    shape.lineTo(4.2, 0.15); // keel
    shape.quadraticCurveTo(6.4, 0.45, 7.2, 2.25); // flared bow curve
    shape.lineTo(5.8, 2.45); // bow bulwark
    shape.quadraticCurveTo(0.8, 1.55, -6.4, 1.95); // sheer deck line
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 3.4,
      bevelEnabled: true,
      bevelThickness: 0.42,
      bevelSize: 0.18,
      bevelSegments: 3,
    });
    geo.translate(0, 0, -1.7);
    return geo;
  }, []);

  const hullMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.hullDark,
        roughness: 0.46,
        metalness: 0.38,
      }),
    []
  );

  const bootMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.hullBoot,
        roughness: 0.62,
        metalness: 0.15,
      }),
    []
  );

  const houseMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.wheelhouse,
        roughness: 0.72,
      }),
    []
  );

  const ironMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.ironDark,
        roughness: 0.5,
        metalness: 0.78,
      }),
    []
  );

  const windowGlow = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ffe4a6",
        emissive: PALETTE.navAmber,
        emissiveIntensity: 2.2 * lights,
        toneMapped: false,
      }),
    [lights]
  );

  return (
    <group name="StormBoat" position={position} rotation={rotation}>
      {/* Main hull shifted so waterline sits around local y = 0.5 */}
      <group position={[0, -0.55, 0]}>
        <mesh geometry={hullGeo} material={hullMat} castShadow receiveShadow />
        {/* Weathered red boot-top waterline band */}
        <mesh position={[0.1, 0.42, 0]} material={bootMat}>
          <boxGeometry args={[11.4, 0.52, 4.1]} />
        </mesh>

        {/* Deckhouse / Wheelhouse */}
        <group position={[-2.2, 2.55, 0]}>
          <mesh material={houseMat} castShadow receiveShadow>
            <boxGeometry args={[3.8, 1.95, 2.75]} />
          </mesh>
          {/* Roof overhang */}
          <mesh position={[0.1, 1.05, 0]} material={ironMat} castShadow>
            <boxGeometry args={[4.2, 0.16, 3.05]} />
          </mesh>
          {/* Glowing cabin windows */}
          <mesh position={[1.92, 0.38, 0]} material={windowGlow}>
            <boxGeometry args={[0.08, 0.62, 2.1]} />
          </mesh>
          {[-1.39, 1.39].map((wz, idx) => (
            <mesh key={idx} position={[0.6, 0.38, wz]} material={windowGlow}>
              <boxGeometry args={[1.65, 0.52, 0.08]} />
            </mesh>
          ))}
          {/* Exhaust funnel stack */}
          <mesh position={[-1.05, 1.65, 0]} material={bootMat} castShadow>
            <cylinderGeometry args={[0.32, 0.38, 1.45, 12]} />
          </mesh>
          <mesh position={[-1.05, 2.38, 0]} material={ironMat}>
            <cylinderGeometry args={[0.36, 0.34, 0.18, 12]} />
          </mesh>
        </group>

        {/* Rigging Mast, Cross-tree, Boom & Running Lights */}
        <group position={[1.85, 1.8, 0]}>
          <mesh position={[0, 3.4, 0]} material={ironMat} castShadow>
            <cylinderGeometry args={[0.09, 0.16, 6.8, 10]} />
          </mesh>
          {/* Cross-tree arm */}
          <mesh position={[0, 5.1, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
            <cylinderGeometry args={[0.055, 0.055, 2.2, 8]} />
          </mesh>
          {/* Angled fishing boom */}
          <mesh position={[-1.8, 2.6, 0]} rotation={[0, 0, -0.82]} material={ironMat}>
            <cylinderGeometry args={[0.06, 0.09, 4.6, 8]} />
          </mesh>
          {/* Masthead amber navigation beacon */}
          <mesh position={[0, 6.95, 0]}>
            <sphereGeometry args={[0.22, 10, 8]} />
            <meshStandardMaterial
              color="#fff0bd"
              emissive={PALETTE.navAmber}
              emissiveIntensity={3.6 * lights}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Port (red) and Starboard (green) running lights */}
        <mesh position={[-0.2, 3.55, 1.56]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color={PALETTE.navGreen} emissive={PALETTE.navGreen} emissiveIntensity={3.2 * lights} toneMapped={false} />
        </mesh>
        <mesh position={[-0.2, 3.55, -1.56]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial color={PALETTE.navRed} emissive={PALETTE.navRed} emissiveIntensity={3.2 * lights} toneMapped={false} />
        </mesh>

        {/* Subtle bow foam wake wedge */}
        <mesh position={[6.1, 0.72, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          <coneGeometry args={[2.6, 5.5, 3]} />
          <meshBasicMaterial color={PALETTE.seaFoam} transparent opacity={0.45} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};
