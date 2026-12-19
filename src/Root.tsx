import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import React from "react";
import { Composition } from "remotion";
import { AssetQAProps, AssetQAScene } from "./scenes/AssetQAScene";
import { FilmScene, FilmSceneProps } from "./scenes/FilmScene";
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from "./timeline";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition<any, FilmSceneProps>
        id="Film"
        component={FilmScene}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ enableAudio: false }}
      />
      <Composition<any, AssetQAProps>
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
