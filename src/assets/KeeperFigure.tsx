import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";

export type KeeperPose = "galleryWatch" | "inspect" | "crank";

interface KeeperFigureProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  pose?: KeeperPose;
  t?: number;
  crankAngle?: number;
  storm?: number;
}

export const KeeperFigure: React.FC<KeeperFigureProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  pose = "galleryWatch",
  t = 0,
  crankAngle = 0,
  storm = 1.0,
}) => {
  const coatMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.oilskin,
        roughness: 0.44,
        metalness: 0.05,
      }),
    []
  );

  const hatMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.oilskin,
        roughness: 0.44,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    []
  );

  const coatDarkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.oilskinDark,
        roughness: 0.48,
        metalness: 0.05,
      }),
    []
  );

  const bootMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#1b1f24",
        roughness: 0.46,
        metalness: 0.1,
      }),
    []
  );

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.brassBase,
        metalness: 0.88,
        roughness: 0.3,
      }),
    []
  );

  const skinShadowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#8f6f58",
        roughness: 0.78,
      }),
    []
  );

  // Sculpted continuous oilskin coat silhouette via LatheGeometry (no open cylinder top!)
  const coatGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, -0.28),
      new THREE.Vector2(0.35, -0.28),
      new THREE.Vector2(0.32, -0.05),
      new THREE.Vector2(0.24, 0.2),
      new THREE.Vector2(0.23, 0.44),
      new THREE.Vector2(0.27, 0.64),
      new THREE.Vector2(0.24, 0.75),
      new THREE.Vector2(0.14, 0.81),
      new THREE.Vector2(0.12, 0.87),
      new THREE.Vector2(0.0, 0.87),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);

  // Rounded storm cape shoulder yoke
  const yokeGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.31, 0.56),
      new THREE.Vector2(0.29, 0.67),
      new THREE.Vector2(0.22, 0.76),
      new THREE.Vector2(0.125, 0.81),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);

  // Sculpted boot toe using Capsule-like rounded form
  const bootToeGeo = useMemo(() => {
    const g = new THREE.CapsuleGeometry(0.068, 0.14, 6, 12);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  // Proper sou'wester swept wide brim
  const hatGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.18),
      new THREE.Vector2(0.1, 0.17),
      new THREE.Vector2(0.135, 0.08),
      new THREE.Vector2(0.145, 0.01),
      new THREE.Vector2(0.27, -0.04),
      new THREE.Vector2(0.26, -0.055),
      new THREE.Vector2(0.13, -0.01),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);

  const breathe = Math.sin(t * 2.1) * 0.015;
  const gust = Math.sin(t * 4.5) * 0.07 * storm;

  const isCrank = pose === "crank";
  const torsoLean = isCrank ? 0.34 + Math.sin(crankAngle) * 0.18 : pose === "galleryWatch" ? 0.12 + gust * 0.24 : 0.06;
  const rightShoulderX = isCrank ? -1.12 - Math.cos(crankAngle) * 0.42 : pose === "galleryWatch" ? -0.78 : -0.32;
  const rightElbowX = isCrank ? -0.45 - Math.sin(crankAngle - 0.15) * 0.32 : -0.48;
  const leftShoulderX = isCrank ? -0.82 - Math.cos(crankAngle - 0.12) * 0.36 : -0.18;
  const lanternSwing = Math.sin(t * 3.6) * (0.12 + storm * 0.14);

  return (
    <group name="KeeperFigure" position={position} rotation={rotation}>
      {/* Boots & Legs planted solidly on ground y = 0 */}
      {[-0.135, 0.135].map((lx, idx) => (
        <group key={idx} position={[lx, 0.0, idx === 0 ? 0.04 : -0.04]}>
          <mesh geometry={bootToeGeo} position={[0, 0.07, 0.06]} material={bootMat} castShadow />
          <mesh position={[0, 0.24, 0]} material={bootMat} castShadow>
            <cylinderGeometry args={[0.078, 0.068, 0.34, 14]} />
          </mesh>
          <mesh position={[0, 0.56, 0]} material={coatDarkMat} castShadow>
            <cylinderGeometry args={[0.095, 0.082, 0.42, 14]} />
          </mesh>
        </group>
      ))}

      {/* Pelvis / Torso Pivot */}
      <group position={[0, 0.78 + breathe * 0.4, 0]} rotation={[torsoLean, 0, gust * 0.18]}>
        {/* Continuous contoured oilskin coat + shoulder storm yoke */}
        <mesh geometry={coatGeo} scale={[1.05, 1.0, 0.88]} material={coatMat} castShadow receiveShadow />
        <mesh geometry={yokeGeo} scale={[1.08, 1.0, 0.92]} material={coatDarkMat} castShadow />

        {/* Leather Belt & Brass Buckle (offset cleanly outside coat radius to prevent Z-fighting) */}
        <mesh position={[0, 0.2, 0]} scale={[1.05, 1, 0.89]} material={bootMat}>
          <cylinderGeometry args={[0.264, 0.268, 0.078, 24]} />
        </mesh>
        <mesh position={[0, 0.2, 0.236]} material={brassMat}>
          <boxGeometry args={[0.082, 0.074, 0.032]} />
        </mesh>

        {/* Brass toggle buttons along front storm flap */}
        {[0.32, 0.45, 0.58].map((by, idx) => (
          <mesh key={idx} position={[0, by, 0.215]} material={brassMat}>
            <sphereGeometry args={[0.024, 8, 6]} />
          </mesh>
        ))}

        {/* Wool scarf tucked into collar with soft fluttering tail */}
        <mesh position={[0, 0.79, 0]} rotation={[Math.PI / 2, 0, 0]} material={coatDarkMat}>
          <torusGeometry args={[0.125, 0.038, 10, 20]} />
        </mesh>
        <group position={[-0.04, 0.74, -0.14]} rotation={[0.45 + gust * 0.75, 0, gust * 0.35]}>
          <mesh position={[0, -0.12, -0.14]} material={coatDarkMat} castShadow>
            <boxGeometry args={[0.11, 0.036, 0.34]} />
          </mesh>
        </group>

        {/* Neck, Head & Sculpted Sou'wester Wide-Brim Hat */}
        <group position={[0, 0.88, 0.02]} rotation={[-torsoLean * 0.36, isCrank ? -0.15 : 0, 0]}>
          <mesh position={[0, -0.02, 0]} material={skinShadowMat}>
            <cylinderGeometry args={[0.068, 0.078, 0.12, 12]} />
          </mesh>
          <mesh position={[0, 0.08, 0]} material={skinShadowMat} castShadow>
            <sphereGeometry args={[0.12, 18, 14]} />
          </mesh>
          <mesh
            geometry={hatGeo}
            position={[0, 0.1, -0.02]}
            rotation={[-0.14, 0, 0]}
            scale={[1.0, 1.0, 1.24]}
            material={hatMat}
            castShadow
          />
        </group>

        {/* Right Arm with rounded shoulder cap + elbow joint sphere */}
        <group position={[0.26, 0.65, 0]} rotation={[rightShoulderX, 0, -0.14]}>
          <mesh material={coatDarkMat} castShadow>
            <sphereGeometry args={[0.088, 14, 12]} />
          </mesh>
          <mesh position={[0, -0.15, 0]} material={coatMat} castShadow>
            <capsuleGeometry args={[0.068, 0.24, 6, 12]} />
          </mesh>
          <group position={[0, -0.31, 0]} rotation={[rightElbowX, 0, 0]}>
            <mesh position={[0, -0.14, 0]} material={coatMat} castShadow>
              <capsuleGeometry args={[0.06, 0.22, 6, 12]} />
            </mesh>
            <mesh position={[0, -0.29, 0]} material={bootMat}>
              <sphereGeometry args={[0.056, 12, 10]} />
            </mesh>
            {/* Detailed Brass Storm Lantern with protective cage bars & bail handle */}
            {pose === "galleryWatch" && (
              <group position={[0, -0.32, 0.02]} rotation={[lanternSwing, 0, lanternSwing * 0.5]}>
                {/* Top bail ring */}
                <mesh position={[0, -0.02, 0]} rotation={[0, Math.PI / 2, 0]} material={brassMat}>
                  <torusGeometry args={[0.062, 0.011, 6, 14, Math.PI]} />
                </mesh>
                {/* Vented dome cap */}
                <mesh position={[0, -0.07, 0]} material={brassMat}>
                  <cylinderGeometry args={[0.052, 0.1, 0.05, 16]} />
                </mesh>
                {/* Glass globe & glowing wick */}
                <mesh position={[0, -0.18, 0]}>
                  <cylinderGeometry args={[0.062, 0.062, 0.18, 16]} />
                  <meshStandardMaterial
                    color="#fff0bc"
                    emissive={PALETTE.beamAmber}
                    emissiveIntensity={2.8}
                    toneMapped={false}
                  />
                </mesh>
                {/* 4 protective vertical brass guard bars */}
                {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((ga, gIdx) => (
                  <mesh key={gIdx} position={[Math.cos(ga) * 0.078, -0.18, Math.sin(ga) * 0.078]} material={brassMat}>
                    <cylinderGeometry args={[0.008, 0.008, 0.2, 6]} />
                  </mesh>
                ))}
                {/* Weighted oil reservoir base */}
                <mesh position={[0, -0.29, 0]} material={brassMat}>
                  <cylinderGeometry args={[0.092, 0.108, 0.07, 16]} />
                </mesh>
              </group>
            )}
          </group>
        </group>

        {/* Left Arm with rounded shoulder cap & smooth capsule sleeves */}
        <group position={[-0.26, 0.65, 0]} rotation={[leftShoulderX, 0, 0.14]}>
          <mesh material={coatDarkMat} castShadow>
            <sphereGeometry args={[0.088, 14, 12]} />
          </mesh>
          <mesh position={[0, -0.15, 0]} material={coatMat} castShadow>
            <capsuleGeometry args={[0.068, 0.24, 6, 12]} />
          </mesh>
          <group position={[0, -0.31, 0]} rotation={[isCrank ? -0.5 : -0.34, 0, 0]}>
            <mesh position={[0, -0.14, 0]} material={coatMat} castShadow>
              <capsuleGeometry args={[0.06, 0.22, 6, 12]} />
            </mesh>
            <mesh position={[0, -0.29, 0]} material={bootMat}>
              <sphereGeometry args={[0.056, 12, 10]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};
