import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";

interface StormBoatProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  lights?: number;
}

export const StormBoat: React.FC<StormBoatProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  lights = 1.0,
}) => {
  // Smooth curved sheer hull silhouette
  const hullGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-6.2, 0.35);
    shape.lineTo(4.2, 0.15);
    shape.quadraticCurveTo(6.5, 0.48, 7.3, 2.45);
    shape.lineTo(5.6, 2.65);
    shape.quadraticCurveTo(0.8, 1.65, -6.4, 2.05);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 3.2,
      bevelEnabled: true,
      bevelThickness: 0.48,
      bevelSize: 0.18,
      bevelSegments: 4,
    });
    geo.translate(0, 0, -1.6);
    return geo;
  }, []);

  // Soft radial alpha bow foam texture on the water plane (zero shark-fin geometry!)
  const wakeTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(210, 64, 4, 150, 64, 140);
    g.addColorStop(0, "rgba(218,236,244,0.65)");
    g.addColorStop(0.5, "rgba(182,212,226,0.28)");
    g.addColorStop(1, "rgba(182,212,226,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(245, 64);
    ctx.lineTo(10, 8);
    ctx.lineTo(10, 120);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const hullMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#36424d",
        roughness: 0.62,
        metalness: 0.28,
      }),
    []
  );

  const bootMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.hullBoot,
        roughness: 0.7,
        metalness: 0.12,
      }),
    []
  );

  const deckMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#4a3e33",
        roughness: 0.82,
      }),
    []
  );

  const houseMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c6c1b4",
        roughness: 0.76,
      }),
    []
  );

  const ironMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#222931",
        roughness: 0.54,
        metalness: 0.76,
      }),
    []
  );

  const windowGlow = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ffe4a6",
        emissive: PALETTE.navAmber,
        emissiveIntensity: 2.0 * lights,
        toneMapped: false,
      }),
    [lights]
  );

  // Stay cables running from masthead down to bow & wheelhouse
  const stayFrontGeo = useMemo(() => {
    const c = new THREE.LineCurve3(new THREE.Vector3(1.85, 8.2, 0), new THREE.Vector3(6.2, 2.55, 0));
    return new THREE.TubeGeometry(c, 4, 0.025, 6, false);
  }, []);
  const stayBackGeo = useMemo(() => {
    const c = new THREE.LineCurve3(new THREE.Vector3(1.85, 8.2, 0), new THREE.Vector3(-4.2, 3.6, 0));
    return new THREE.TubeGeometry(c, 4, 0.025, 6, false);
  }, []);

  return (
    <group name="StormBoat" position={position} rotation={rotation}>
      <group position={[0, -0.58, 0]}>
        <mesh geometry={hullGeo} material={hullMat} castShadow receiveShadow />
        {/* Weathered red boot-top waterline band */}
        <mesh position={[-0.2, 0.44, 0]} material={bootMat}>
          <boxGeometry args={[11.2, 0.52, 4.18]} />
        </mesh>
        {/* Flat dark wooden deck cap */}
        <mesh position={[-0.3, 1.98, 0]} material={deckMat} receiveShadow>
          <boxGeometry args={[11.4, 0.14, 3.55]} />
        </mesh>
        {/* Hull portholes */}
        {[-3.4, -1.8, -0.2, 1.4].map((px, idx) => (
          <React.Fragment key={idx}>
            <mesh position={[px, 1.38, 2.08]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
              <torusGeometry args={[0.16, 0.03, 6, 12]} />
            </mesh>
            <mesh position={[px, 1.38, -2.08]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
              <torusGeometry args={[0.16, 0.03, 6, 12]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Gunwale rail stanchions & top rail */}
        {[-5.2, -3.4, -1.6, 0.2, 2.0, 3.8].map((rx, idx) => (
          <React.Fragment key={idx}>
            <mesh position={[rx, 2.34, 1.82]} material={ironMat}>
              <cylinderGeometry args={[0.035, 0.035, 0.58, 6]} />
            </mesh>
            <mesh position={[rx, 2.34, -1.82]} material={ironMat}>
              <cylinderGeometry args={[0.035, 0.035, 0.58, 6]} />
            </mesh>
          </React.Fragment>
        ))}
        <mesh position={[-0.7, 2.63, 1.82]} material={ironMat}>
          <boxGeometry args={[9.4, 0.06, 0.06]} />
        </mesh>
        <mesh position={[-0.7, 2.63, -1.82]} material={ironMat}>
          <boxGeometry args={[9.4, 0.06, 0.06]} />
        </mesh>

        {/* Deckhouse / Wheelhouse with framed window mullions & lifebuoy */}
        <group position={[-2.2, 2.98, 0]}>
          <mesh material={houseMat} castShadow receiveShadow>
            <boxGeometry args={[3.8, 1.92, 2.72]} />
          </mesh>
          <mesh position={[0.1, 1.04, 0]} material={ironMat} castShadow>
            <boxGeometry args={[4.25, 0.16, 3.08]} />
          </mesh>
          {/* Front windshield + mullions */}
          <mesh position={[1.92, 0.36, 0]} material={windowGlow}>
            <boxGeometry args={[0.08, 0.6, 2.12]} />
          </mesh>
          {[-0.68, 0, 0.68].map((mz, idx) => (
            <mesh key={idx} position={[1.96, 0.36, mz]} material={ironMat}>
              <boxGeometry args={[0.06, 0.66, 0.08]} />
            </mesh>
          ))}
          {/* Side windows + mullions */}
          {[-1.38, 1.38].map((wz, idx) => (
            <React.Fragment key={idx}>
              <mesh position={[0.6, 0.36, wz]} material={windowGlow}>
                <boxGeometry args={[1.65, 0.52, 0.08]} />
              </mesh>
              <mesh position={[0.6, 0.36, wz + (wz > 0 ? 0.04 : -0.04)]} material={ironMat}>
                <boxGeometry args={[0.08, 0.58, 0.06]} />
              </mesh>
              {/* Red-orange lifebuoy ring mounted on cabin wall */}
              <mesh position={[-1.05, 0.25, wz + (wz > 0 ? 0.08 : -0.08)]}>
                <torusGeometry args={[0.26, 0.07, 8, 16]} />
                <meshStandardMaterial color="#b83b2a" roughness={0.68} />
              </mesh>
            </React.Fragment>
          ))}
          {/* Exhaust funnel stack */}
          <mesh position={[-1.05, 1.65, 0]} material={bootMat} castShadow>
            <cylinderGeometry args={[0.32, 0.38, 1.45, 14]} />
          </mesh>
          <mesh position={[-1.05, 2.38, 0]} material={ironMat}>
            <cylinderGeometry args={[0.37, 0.35, 0.2, 14]} />
          </mesh>
          {/* Small brass radar arch */}
          <mesh position={[0.85, 1.45, 0]} material={ironMat}>
            <boxGeometry args={[0.14, 0.72, 0.14]} />
          </mesh>
          <mesh position={[0.85, 1.85, 0]} material={houseMat}>
            <boxGeometry args={[0.18, 0.1, 0.92]} />
          </mesh>
        </group>

        {/* Rigging Mast, Cross-tree, Boom, Stay Cables & Nav Lights */}
        <group position={[1.85, 2.0, 0]}>
          <mesh position={[0, 3.2, 0]} material={ironMat} castShadow>
            <cylinderGeometry args={[0.09, 0.16, 6.4, 10]} />
          </mesh>
          <mesh position={[0, 4.9, 0]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
            <cylinderGeometry args={[0.055, 0.055, 2.3, 8]} />
          </mesh>
          <mesh position={[-1.7, 2.3, 0]} rotation={[0, 0, -0.82]} material={ironMat}>
            <cylinderGeometry args={[0.06, 0.09, 4.4, 8]} />
          </mesh>
          <mesh position={[0, 6.55, 0]}>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshStandardMaterial
              color="#fff0bd"
              emissive={PALETTE.navAmber}
              emissiveIntensity={3.4 * lights}
              toneMapped={false}
            />
          </mesh>
        </group>
        <mesh geometry={stayFrontGeo} material={ironMat} />
        <mesh geometry={stayBackGeo} material={ironMat} />

        {/* Port (red) and Starboard (green) navigation lamps */}
        <mesh position={[-0.2, 3.92, 1.54]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color={PALETTE.navGreen} emissive={PALETTE.navGreen} emissiveIntensity={3.0 * lights} toneMapped={false} />
        </mesh>
        <mesh position={[-0.2, 3.92, -1.54]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color={PALETTE.navRed} emissive={PALETTE.navRed} emissiveIntensity={3.0 * lights} toneMapped={false} />
        </mesh>

        {/* Flat water-surface bow wake ribbon (never pokes through deck!) */}
        <mesh position={[2.8, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[12.5, 6.4]} />
          <meshBasicMaterial map={wakeTex} transparent opacity={0.72} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};
