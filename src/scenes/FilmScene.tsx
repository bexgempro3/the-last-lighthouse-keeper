import React, { useMemo } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FresnelLens } from "../assets/FresnelLens";
import { KeeperFigure, KeeperPose } from "../assets/KeeperFigure";
import { LanternRoom } from "../assets/LanternRoom";
import { LighthouseTower, TOWER_DECK_Y } from "../assets/LighthouseTower";
import { SeaCliff, groundY } from "../assets/SeaCliff";
import { StormBoat } from "../assets/StormBoat";
import { Captions } from "../overlay/Captions";
import { PALETTE } from "../palette";
import {
  HEIGHT,
  WIDTH,
  beamIntensity,
  clamp,
  crankAngleAt,
  dawnFactor,
  getBoatTransform,
  getShotAt,
  jamSparkAt,
  lensAngle,
  lerp,
  lightningFlash,
  smoothstep,
  spinFactorAt,
  stormIntensity,
} from "../timeline";
import { ProceduralIBL, WorldEnv } from "./WorldEnv";

interface CamState {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

function getCameraState(t: number): CamState {
  const shot = getShotAt(t);
  const p = clamp((t - shot.start) / (shot.end - shot.start), 0, 1);
  const boat = getBoatTransform(t);

  switch (shot.id) {
    case "S1": {
      // Low-angle storm sea establishing shot (24mm feel -> fov 50)
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(-24, -18, e), lerp(5.4, 7.6, e) + Math.sin(t * 1.1) * 0.25, lerp(34, 27, e)],
        target: [0, lerp(14.5, 16.5, e), 0],
        fov: 48,
      };
    }
    case "S2": {
      // Sweeping crane push up wet basalt cliff past jetty & tower flank
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(-22.5, -14.5, e), lerp(5.4, 11.4, e), lerp(22.0, 15.8, e)],
        target: [lerp(-2.0, 0, e), lerp(4.2, 13.8, e), lerp(2.0, 0, e)],
        fov: 46,
      };
    }
    case "S3": {
      // Thermal cut into lantern room framed cleanly through a single open pane (no center mullion)
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(-2.25, -1.7, e), lerp(22.35, 22.75, e), lerp(4.15, 4.45, e)],
        target: [0.0, 22.45, 0.0],
        fov: 40,
      };
    }
    case "S4": {
      // Macro horology insert: bevel gears, mercury bath & pressure gauge (85mm feel)
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(2.45, 2.15, e), lerp(21.75, 21.55, e), lerp(1.55, 1.85, e)],
        target: [0.65, 21.45, 0.08],
        fov: 32,
      };
    }
    case "S5": {
      // Gallery deck mid-shot: keeper silhouette with storm lantern
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(-4.6, -3.8, e), lerp(21.8, 22.0, e), lerp(3.2, 4.1, e)],
        target: [-0.8, 21.2, 2.4],
        fov: 44,
      };
    }
    case "S6": {
      // Telephoto tracking pan revealing distant trawler inside beam sweep
      return {
        pos: [-6.5, 21.8, 2.2],
        target: [boat.position[0], boat.position[1] + 2.4, boat.position[2]],
        fov: 28,
      };
    }
    case "S7": {
      // Tight interior locked shot on bevel gear & lens during lightning + jam
      const shake = jamSparkAt(t) * Math.sin(t * 95) * 0.09;
      return {
        pos: [2.25 + shake, 21.68 + shake * 0.6, 1.85],
        target: [0.45, 21.62, 0.0],
        fov: 36,
      };
    }
    case "S8": {
      // Dynamic interior push safely inside parapet (r <= 2.4m, well above 21.15m parapet wall)
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(1.48, 1.32, e), lerp(21.72, 21.56, e), lerp(1.98, 1.68, e)],
        target: [1.34, 21.22, -0.32],
        fov: 52,
      };
    }
    case "S9": {
      // Signature Shot: soaring arc pull-out following restored twin beams to trawler
      const e = smoothstep(0, 1, p);
      const ang = lerp(0.55, 1.25, e);
      const dist = lerp(7.5, 42.0, Math.pow(e, 1.15));
      return {
        pos: [Math.cos(ang) * dist, lerp(22.8, 26.5, e), Math.sin(ang) * dist],
        target: [lerp(0, boat.position[0] * 0.45, e), lerp(22.0, 9.5, e), lerp(0, boat.position[2] * 0.45, e)],
        fov: 48,
      };
    }
    case "S10":
    default: {
      // Locked elevated dawn wide resolution
      const e = smoothstep(0, 1, p);
      return {
        pos: [lerp(30, 34, e), lerp(18.5, 20.5, e), lerp(36, 40, e)],
        target: [0, 14.2, -6],
        fov: 42,
      };
    }
  }
}

const CameraController: React.FC<{ cam: CamState }> = ({ cam }) => {
  const { camera } = useThree();
  React.useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    // Clamp exterior camera safely above cliff ground
    const safeY = Math.max(cam.pos[1], groundY(cam.pos[0], cam.pos[2]) + 1.4);
    c.position.set(cam.pos[0], safeY, cam.pos[2]);
    c.fov = cam.fov;
    c.near = 0.1;
    c.far = 700;
    c.updateProjectionMatrix();
    c.lookAt(cam.target[0], cam.target[1], cam.target[2]);
  }, [camera, cam]);
  return null;
};

export type FilmSceneProps = {
  enableAudio?: boolean;
};

export const FilmScene: React.FC<FilmSceneProps> = ({ enableAudio = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const shot = getShotAt(t);
  const cam = getCameraState(t);
  const camVec = useMemo(() => new THREE.Vector3(), []);
  camVec.set(cam.pos[0], cam.pos[1], cam.pos[2]);

  const storm = stormIntensity(t);
  const dawn = dawnFactor(t);
  const lightning = lightningFlash(t);
  const angle = lensAngle(t);
  const bInt = beamIntensity(t);
  const spin = spinFactorAt(t);
  const crank = crankAngleAt(t);
  const spark = jamSparkAt(t);
  const boat = getBoatTransform(t);

  const isInteriorShot = shot.id === "S3" || shot.id === "S4" || shot.id === "S7" || shot.id === "S8";
  const pressure = 0.3 + Math.sin(t * 9.2) * 0.08 + (shot.id === "S7" ? 0.55 : 0) - (shot.id === "S8" ? 0.15 : 0);

  // Keeper placement & pose per shot
  let keeperPose: KeeperPose = "galleryWatch";
  let keeperPos: [number, number, number] = [-1.05, TOWER_DECK_Y, 2.95];
  let keeperRot: [number, number, number] = [0, -0.32, 0];
  let showKeeper = false;

  if (shot.id === "S5" || shot.id === "S1") {
    showKeeper = true;
    keeperPose = "galleryWatch";
    keeperPos = [-1.05, TOWER_DECK_Y, 3.05];
    keeperRot = [0, Math.PI * 0.92, 0];
  } else if (shot.id === "S8") {
    showKeeper = true;
    keeperPose = "crank";
    keeperPos = [1.58, TOWER_DECK_Y + 0.06, -0.45];
    keeperRot = [0, 0.08, 0];
  }

  // Dynamic storm moonlight vs pre-dawn horizon break
  const moonColor = useMemo(() => new THREE.Color(), []);
  moonColor.set(PALETTE.moonKey).lerp(new THREE.Color("#f0c694"), dawn * 0.85);
  if (lightning > 0.05) {
    moonColor.lerp(new THREE.Color(PALETTE.lightning), lightning * 0.92);
  }

  // Dynamic warm tungsten interior light synced to mantle state
  const mantleLightColor = bInt < 0.35 ? "#ff7730" : PALETTE.beamGold;
  const mantleLightIntensity = 18.0 * Math.max(0.22, bInt);

  return (
    <AbsoluteFill style={{ background: PALETTE.skyZenith }}>
      {enableAudio && <Audio src={staticFile("audio/mix.wav")} />}

      <ThreeCanvas
        width={WIDTH}
        height={HEIGHT}
        shadows="percentage"
        dpr={1}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isInteriorShot ? 1.12 : 1.02 + dawn * 0.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
      >
        <ProceduralIBL intensity={isInteriorShot ? 0.44 : 0.56 + dawn * 0.16} />
        <CameraController cam={cam} />

        {/* Exterior Cool Storm Key / Dawn Break + Restrained Hemisphere Fill */}
        <hemisphereLight
          args={[
            dawn > 0.3 ? "#a4b3bf" : "#6286a3",
            "#1c232b",
            isInteriorShot ? 0.32 : 0.68 + dawn * 0.24 + lightning * 0.5,
          ]}
        />
        <directionalLight
          position={[lerp(-28, 32, dawn), lerp(36, 18, dawn), lerp(18, -34, dawn)]}
          intensity={lerp(1.9, 2.35, dawn) + lightning * 4.2}
          color={moonColor}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-32}
          shadow-camera-right={32}
          shadow-camera-top={36}
          shadow-camera-bottom={-14}
          shadow-camera-near={5}
          shadow-camera-far={120}
          shadow-bias={-0.0004}
          shadow-normalBias={0.025}
        />
        {/* Subtle rim fill from rear sea side for wet basalt separation */}
        <directionalLight position={[24, 14, 28]} intensity={0.45 + lightning * 1.4} color="#6b8ea8" />

        {/* Living World (Sky, Fog, Gerstner Ocean, Rain, Sea Spray, Dawn Gulls) */}
        <WorldEnv t={t} cameraPos={camVec} />

        {/* Hero Environments & Assets */}
        <SeaCliff t={t} storm={storm} />
        <LighthouseTower
          baseY={4.2}
          vaneAngle={0.45 + Math.sin(t * 2.8) * 0.18 * storm}
          stairGlow={bInt}
        />
        <LanternRoom
          floorY={TOWER_DECK_Y}
          t={t}
          storm={storm}
          warmGlow={clamp(bInt, 0.2, 1.15)}
          cutaway={false}
        />
        <FresnelLens
          floorY={TOWER_DECK_Y}
          angle={angle}
          beamIntensity={bInt}
          storm={storm}
          t={t}
          spinFactor={spin}
          pressure={pressure}
          crankAngle={crank}
          jamSpark={spark}
          showBeams={!isInteriorShot || shot.id === "S3"}
        />

        {/* Dynamic Mantle Point Light inside Lantern Room */}
        <pointLight
          position={[0, TOWER_DECK_Y + 2.55, 0]}
          color={mantleLightColor}
          intensity={mantleLightIntensity}
          distance={26}
          decay={1.65}
        />
        {/* Subtle secondary warm sconce bounce inside S4/S8 */}
        {isInteriorShot && (
          <pointLight
            position={[1.8, TOWER_DECK_Y + 1.85, -1.3]}
            color="#ffaa55"
            intensity={4.5}
            distance={8}
            decay={2}
          />
        )}

        {/* Distant Storm Trawler pitched by Gerstner wave slopes */}
        <StormBoat position={boat.position} rotation={boat.rotation} lights={1.0} />

        {/* The Keeper */}
        {showKeeper && (
          <KeeperFigure
            position={keeperPos}
            rotation={keeperRot}
            pose={keeperPose}
            t={t}
            crankAngle={crank}
            storm={storm}
          />
        )}
      </ThreeCanvas>

      <Captions />
    </AbsoluteFill>
  );
};
