import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../palette";

export type KeeperPose = "galleryWatch" | "inspect" | "crank";

interface KeeperFigureProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  pose?: KeeperPose;
  /** Simulation time in seconds */
  t?: number;
  /** Crank rotation phase in radians (used in pose === "crank") */
  crankAngle?: number;
  /** Storm wind strength 0..1 */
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
        roughness: 0.36,
        metalness: 0.08,
      }),
    []
  );

  const coatDarkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.oilskinDark,
        roughness: 0.42,
        metalness: 0.08,
      }),
    []
  );

  const bootMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.bootDark,
        roughness: 0.38,
        metalness: 0.14,
      }),
    []
  );

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.brassBase,
        metalness: 0.9,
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

  const breathe = Math.sin(t * 2.1) * 0.018;
  const gust = Math.sin(t * 4.5) * 0.08 * storm;

  // Articulated pose kinematics with staggered follow-through
  const isCrank = pose === "crank";
  const torsoLean = isCrank ? 0.38 + Math.sin(crankAngle) * 0.22 : pose === "galleryWatch" ? 0.14 + gust * 0.3 : 0.08;
  const rightShoulderX = isCrank ? -1.15 - Math.cos(crankAngle) * 0.45 : pose === "galleryWatch" ? -0.92 : -0.35;
  const rightElbowX = isCrank ? -0.45 - Math.sin(crankAngle - 0.15) * 0.35 : -0.42;
  const leftShoulderX = isCrank ? -0.82 - Math.cos(crankAngle - 0.12) * 0.38 : -0.18;
  const lanternSwing = Math.sin(t * 3.6) * (0.14 + storm * 0.16);

  return (
    <group name="KeeperFigure" position={position} rotation={rotation}>
      {/* Boots & Legs planted solidly on ground y = 0 */}
      {[-0.14, 0.14].map((lx, idx) => (
        <group key={idx} position={[lx, 0.0, idx === 0 ? 0.04 : -0.05]}>
          {/* Boot sole & toe */}
          <mesh position={[0, 0.06, 0.06]} material={bootMat} castShadow>
            <boxGeometry args={[0.13, 0.12, 0.28]} />
          </mesh>
          {/* Boot shaft */}
          <mesh position={[0, 0.24, 0]} material={bootMat} castShadow>
            <cylinderGeometry args={[0.075, 0.068, 0.34, 12]} />
          </mesh>
          {/* Thigh */}
          <mesh position={[0, 0.56, 0]} material={coatDarkMat} castShadow>
            <cylinderGeometry args={[0.095, 0.08, 0.42, 12]} />
          </mesh>
        </group>
      ))}

      {/* Pelvis / Torso Pivot */}
      <group position={[0, 0.78 + breathe * 0.5, 0]} rotation={[torsoLean, 0, gust * 0.22]}>
        {/* Flared Oilskin Slicker Skirt */}
        <mesh position={[0, 0.04, 0]} material={coatMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.21, 0.34, 0.62, 16]} />
        </mesh>
        {/* Leather Belt & Brass Buckle */}
        <mesh position={[0, 0.2, 0]} material={bootMat}>
          <cylinderGeometry args={[0.23, 0.235, 0.07, 16]} />
        </mesh>
        <mesh position={[0, 0.2, 0.225]} material={brassMat}>
          <boxGeometry args={[0.08, 0.07, 0.03]} />
        </mesh>
        {/* Broad Torso */}
        <mesh position={[0, 0.5, 0]} material={coatMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.21, 0.56, 16]} />
        </mesh>
        {/* Brass toggle buttons along storm flap */}
        {[0.32, 0.46, 0.6].map((by, idx) => (
          <mesh key={idx} position={[0, by, 0.235]} material={brassMat}>
            <sphereGeometry args={[0.022, 8, 6]} />
          </mesh>
        ))}

        {/* Scarf flapping in wind */}
        <group position={[0, 0.74, -0.08]} rotation={[0.35 + gust * 0.9, 0, gust * 0.5]}>
          <mesh position={[0, -0.06, -0.22]} material={coatDarkMat} castShadow>
            <boxGeometry args={[0.14, 0.045, 0.46]} />
          </mesh>
        </group>

        {/* Neck, Head & Sou'wester Wide-Brim Hat */}
        <group position={[0, 0.84, 0.02]} rotation={[-torsoLean * 0.38, isCrank ? -0.15 : 0, 0]}>
          <mesh position={[0, 0.06, 0]} material={skinShadowMat} castShadow>
            <sphereGeometry args={[0.125, 16, 14]} />
          </mesh>
          {/* Sou'wester Hat Crown */}
          <mesh position={[0, 0.14, -0.02]} rotation={[-0.14, 0, 0]} material={coatMat} castShadow>
            <cylinderGeometry args={[0.115, 0.148, 0.16, 16]} />
          </mesh>
          {/* Swept Wide Brim (longer at back for rain runoff) */}
          <mesh position={[0, 0.09, -0.04]} rotation={[-0.18, 0, 0]} scale={[1.0, 0.25, 1.24]} material={coatDarkMat} castShadow>
            <cylinderGeometry args={[0.25, 0.28, 0.08, 18]} />
          </mesh>
        </group>

        {/* Right Arm (holds lantern in galleryWatch, drives crank in crank) */}
        <group position={[0.27, 0.68, 0]} rotation={[rightShoulderX, 0, -0.12]}>
          <mesh position={[0, -0.16, 0]} material={coatMat} castShadow>
            <cylinderGeometry args={[0.072, 0.065, 0.32, 12]} />
          </mesh>
          <group position={[0, -0.32, 0]} rotation={[rightElbowX, 0, 0]}>
            <mesh position={[0, -0.15, 0]} material={coatMat} castShadow>
              <cylinderGeometry args={[0.062, 0.056, 0.3, 12]} />
            </mesh>
            {/* Gloved hand */}
            <mesh position={[0, -0.31, 0]} material={bootMat}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
            {/* Handheld Brass Storm Lantern (only when watching or inspecting) */}
            {pose === "galleryWatch" && (
              <group position={[0, -0.34, 0.04]} rotation={[lanternSwing, 0, lanternSwing * 0.6]}>
                <mesh position={[0, -0.08, 0]} material={brassMat}>
                  <cylinderGeometry args={[0.085, 0.095, 0.04, 12]} />
                </mesh>
                <mesh position={[0, -0.2, 0]}>
                  <cylinderGeometry args={[0.068, 0.068, 0.2, 12]} />
                  <meshStandardMaterial
                    color="#fff0bc"
                    emissive={PALETTE.beamAmber}
                    emissiveIntensity={2.8}
                    toneMapped={false}
                  />
                </mesh>
                <mesh position={[0, -0.32, 0]} material={brassMat}>
                  <cylinderGeometry args={[0.095, 0.105, 0.06, 12]} />
                </mesh>
              </group>
            )}
          </group>
        </group>

        {/* Left Arm */}
        <group position={[-0.27, 0.68, 0]} rotation={[leftShoulderX, 0, 0.14]}>
          <mesh position={[0, -0.16, 0]} material={coatMat} castShadow>
            <cylinderGeometry args={[0.072, 0.065, 0.32, 12]} />
          </mesh>
          <group position={[0, -0.32, 0]} rotation={[isCrank ? -0.52 : -0.35, 0, 0]}>
            <mesh position={[0, -0.15, 0]} material={coatMat} castShadow>
              <cylinderGeometry args={[0.062, 0.056, 0.3, 12]} />
            </mesh>
            <mesh position={[0, -0.31, 0]} material={bootMat}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};
