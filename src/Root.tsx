import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import React from "react";
import { Composition } from "remotion";
import { AssetQAScene } from "./scenes/AssetQAScene";
import { FilmScene } from "./scenes/FilmScene";
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from "./timeline";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Film"
        component={FilmScene}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ enableAudio: false }}
      />
      <Composition
        id="AssetQA"
        component={AssetQAScene}
        durationInFrames={1}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ asset: "lighthouse", view: "three-quarter" }}
      />
    </>
  );
};
