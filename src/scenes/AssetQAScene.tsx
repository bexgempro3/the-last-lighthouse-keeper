import React, { useMemo } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { FresnelLens } from "../assets/FresnelLens";
import { KeeperFigure } from "../assets/KeeperFigure";
import { LanternRoom } from "../assets/LanternRoom";
import { LighthouseTower } from "../assets/LighthouseTower";
import { SeaCliff } from "../assets/SeaCliff";
import { StormBoat } from "../assets/StormBoat";
import { HEIGHT, WIDTH } from "../timeline";
import { ProceduralIBL } from "./WorldEnv";

export interface AssetQAProps {
  asset?: string;
  view?: string;
}

const CameraRig: React.FC<{ pos: [number, number, number]; target: [number, number, number]; fov?: number }> = ({
  pos,
  target,
  fov = 38,
}) => {
  const { camera } = useThree();
  React.useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.fov = fov;
    cam.near = 0.08;
    cam.far = 200;
    cam.updateProjectionMatrix();
    cam.lookAt(target[0], target[1], target[2]);
  }, [camera, pos, target, fov]);
  return null;
};

export const AssetQAScene: React.FC<AssetQAProps> = ({ asset = "lighthouse", view = "three-quarter" }) => {
  const camSpec = useMemo((): { pos: [number, number, number]; target: [number, number, number]; fov: number } => {
    switch (asset) {
      case "lighthouse":
        if (view === "front") return { pos: [0, 15.5, 42], target: [0, 15.0, 0], fov: 38 };
        if (view === "side") return { pos: [42, 15.5, 0], target: [0, 15.0, 0], fov: 38 };
        if (view === "detail") return { pos: [6.8, 22.8, 8.2], target: [0, 22.0, 0], fov: 40 };
        return { pos: [-26, 17.5, 32], target: [0, 15.2, 0], fov: 38 };

      case "fresnel":
        if (view === "front") return { pos: [0, 2.2, 6.2], target: [0, 2.0, 0], fov: 40 };
        if (view === "side") return { pos: [6.2, 2.1, 0], target: [0, 1.9, 0], fov: 40 };
        if (view === "detail") return { pos: [2.8, 1.85, 2.4], target: [0.7, 1.45, 0.1], fov: 38 };
        return { pos: [3.8, 3.0, 4.8], target: [0, 1.95, 0], fov: 40 };

      case "lanternRoom":
        if (view === "front") return { pos: [0, 2.6, 8.2], target: [0, 2.0, 0], fov: 44 };
        if (view === "side") return { pos: [8.2, 2.6, 0], target: [0, 2.0, 0], fov: 44 };
        if (view === "detail") return { pos: [1.5, 2.3, 4.2], target: [-1.4, 1.2, -0.8], fov: 44 };
        return { pos: [5.4, 4.6, 6.6], target: [0, 1.8, 0], fov: 44 };

      case "seaCliff":
        if (view === "front") return { pos: [0, 8.5, 34], target: [0, 2.0, 0], fov: 40 };
        if (view === "side") return { pos: [-30, 8.5, 16], target: [-3, 1.8, 2], fov: 40 };
        if (view === "detail") return { pos: [-11.5, 4.8, 14.5], target: [-4.5, 1.8, 4.8], fov: 42 };
        return { pos: [-20, 15.5, 26], target: [-1, 1.8, 1], fov: 40 };

      case "stormBoat":
        if (view === "front") return { pos: [18, 4.2, 0], target: [0, 2.2, 0], fov: 38 };
        if (view === "side") return { pos: [0, 4.0, 20], target: [0, 2.2, 0], fov: 38 };
        if (view === "detail") return { pos: [6.5, 5.2, 8.2], target: [-0.8, 2.6, 0], fov: 40 };
        return { pos: [13, 6.2, 14], target: [0, 2.2, 0], fov: 38 };

      case "keeper":
        if (view === "front") return { pos: [0, 1.15, 3.6], target: [0, 0.95, 0], fov: 38 };
        if (view === "side") return { pos: [3.6, 1.15, 0.1], target: [0, 0.95, 0], fov: 38 };
        if (view === "detail") return { pos: [1.1, 1.48, 1.55], target: [0.15, 1.15, 0.05], fov: 36 };
        return { pos: [2.1, 1.55, 2.8], target: [0, 0.95, 0], fov: 38 };

      default:
        return { pos: [12, 10, 18], target: [0, 4, 0], fov: 40 };
    }
  }, [asset, view]);

  return (
    <div style={{ width: WIDTH, height: HEIGHT, background: "#232a32" }}>
      <ThreeCanvas
        width={WIDTH}
        height={HEIGHT}
        shadows="percentage"
        dpr={1}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
      >
        <color attach="background" args={["#262e36"]} />
        <ProceduralIBL intensity={0.78} />
        <CameraRig pos={camSpec.pos} target={camSpec.target} fov={camSpec.fov} />

        {/* Neutral studio 3-point lighting for honest silhouette & material audit */}
        <hemisphereLight args={["#c8d8e6", "#2a2e33", 0.72]} />
        <directionalLight
          position={[18, 28, 22]}
          intensity={2.2}
          color="#fff4e6"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0004}
          shadow-normalBias={0.025}
        />
        <directionalLight position={[-16, 12, -14]} intensity={0.85} color="#a4c2de" />

        {/* Subtle neutral floor disc */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[52, 64]} />
          <meshStandardMaterial color="#313942" roughness={0.88} />
        </mesh>

        {asset === "lighthouse" && (
          <group position={[0, 0, 0]}>
            <LighthouseTower baseY={0} vaneAngle={0.5} stairGlow={0.85} />
            <LanternRoom floorY={15.8} t={2.5} storm={0.6} warmGlow={0.9} />
            <FresnelLens floorY={15.8} angle={0.45} beamIntensity={0.85} showBeams={false} />
          </group>
        )}

        {asset === "fresnel" && (
          <FresnelLens floorY={0} angle={0.55} beamIntensity={1.0} spinFactor={0.9} pressure={0.35} t={3.0} showBeams={false} />
        )}

        {asset === "lanternRoom" && (
          <group>
            <LanternRoom floorY={0} t={3.0} storm={0.85} warmGlow={1.0} cutaway />
            <FresnelLens floorY={0} angle={0.4} beamIntensity={0.9} showBeams={false} />
          </group>
        )}

        {asset === "seaCliff" && <SeaCliff t={1.5} storm={0.7} />}

        {asset === "stormBoat" && <StormBoat position={[0, 0.8, 0]} rotation={[0.04, 0, -0.05]} lights={1.0} />}

        {asset === "keeper" && <KeeperFigure pose={view === "detail" ? "galleryWatch" : "crank"} t={1.2} crankAngle={0.8} storm={0.6} />}
      </ThreeCanvas>
    </div>
  );
};
