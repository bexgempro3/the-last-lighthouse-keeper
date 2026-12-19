import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { PALETTE } from "../palette";
import { DUR } from "../timeline";

interface Cue {
  start: number;
  end: number;
  text: string;
}

// Locked directly to public/audio/subtitles.vtt (whisper-large-v3 + 0.35s LEAD_IN)
const CUES: Cue[] = [
  { start: 0.39, end: 3.29, text: "Forty miles off the mainland," },
  { start: 3.29, end: 6.69, text: "a tower of cut granite refuses the dark." },
  { start: 10.53, end: 12.65, text: "Every four seconds," },
  { start: 12.65, end: 15.57, text: "a ring of French glass turns two tons" },
  { start: 15.57, end: 17.77, text: "of sea air into gold." },
  { start: 21.91, end: 23.45, text: "Brass teeth bite iron." },
  { start: 25.21, end: 27.03, text: "Mercury holds the drum level." },
  { start: 28.77, end: 32.13, text: "All night, gravity keeps the lamp alive." },
  { start: 36.11, end: 38.05, text: "Out beyond the reef," },
  { start: 38.05, end: 40.31, text: "someone is running blind toward stone." },
  { start: 43.55, end: 46.09, text: "Then the gale shakes the crown wheel free." },
  { start: 48.91, end: 50.69, text: "No backup motor waits downstairs." },
  { start: 51.83, end: 54.59, text: "Only iron, rope," },
  { start: 54.59, end: 55.59, text: "and a keeper’s shoulder." },
  { start: 59.01, end: 61.27, text: "Hold the beam on the headland until her" },
  { start: 61.27, end: 62.61, text: "wake clears the foam." },
  { start: 67.59, end: 70.63, text: "When dawn finally splits the cloud line," },
  { start: 70.63, end: 72.37, text: "the glass is still turning." },
];

export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const active = CUES.find((c) => t >= c.start - 0.12 && t <= c.end + 0.18);
  const titleOpacity =
    t >= 7.0 && t <= 10.35
      ? Math.min(
          interpolate(t, [7.0, 7.65], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          interpolate(t, [9.55, 10.35], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
        )
      : 0;

  const endCardOpacity =
    t >= DUR - 2.35
      ? interpolate(t, [DUR - 2.35, DUR - 1.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : 0;

  let cueOpacity = 0;
  if (active) {
    const fadeIn = interpolate(t, [active.start - 0.12, active.start + 0.14], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const fadeOut = interpolate(t, [active.end - 0.1, active.end + 0.18], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    cueOpacity = Math.min(fadeIn, fadeOut);
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Subtle lower edge vignette strictly for caption readability (no opaque box/bar) */}
      {active && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 150,
            background: "linear-gradient(to top, rgba(6,11,16,0.58) 0%, rgba(6,11,16,0) 100%)",
            opacity: cueOpacity,
          }}
        />
      )}

      {/* Floating editorial opening title */}
      {titleOpacity > 0.005 && (
        <div
          style={{
            position: "absolute",
            top: 96,
            left: 0,
            right: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: titleOpacity,
          }}
        >
          <div
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 58,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: PALETTE.textPrimary,
              textTransform: "uppercase",
              textShadow: "0 4px 24px rgba(0,0,0,0.85), 0 1px 4px rgba(0,0,0,0.95)",
            }}
          >
            The Last Lighthouse Keeper
          </div>
          <div
            style={{
              marginTop: 12,
              width: 140,
              height: 1,
              background: "linear-gradient(90deg, rgba(255,210,122,0), rgba(255,210,122,0.85), rgba(255,210,122,0))",
            }}
          />
        </div>
      )}

      {/* Floating cinema caption */}
      {active && cueOpacity > 0.005 && (
        <div
          style={{
            position: "absolute",
            bottom: 42,
            left: 96,
            right: 96,
            textAlign: "center",
            fontFamily: "'Inter', system-ui, sans-serif",
            fontSize: 27,
            fontWeight: 400,
            letterSpacing: "0.02em",
            lineHeight: 1.35,
            color: PALETTE.textPrimary,
            textShadow: "0 2px 14px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)",
            opacity: cueOpacity,
          }}
        >
          {active.text}
        </div>
      )}

      {/* Gentle closing breath fade */}
      {endCardOpacity > 0.005 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(6, 10, 14, 1)",
            opacity: endCardOpacity * 0.88,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 34,
              fontWeight: 400,
              letterSpacing: "0.22em",
              color: PALETTE.textPrimary,
              textTransform: "uppercase",
              opacity: Math.max(0, (endCardOpacity - 0.35) / 0.65),
            }}
          >
            The Last Lighthouse Keeper
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
