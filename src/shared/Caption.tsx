import React from "react";
import { AbsoluteFill, useCurrentFrame } from "../engine";
import { C, beats, fontFamily, HEIGHT, ramp, sentences, STAGE_HEIGHT } from "./theme";

/** Burned-in caption: one sentence at a time, timed by `beats` (or by measured `starts`, in frames). */
export const Caption: React.FC<{ text: string; voFrames: number; starts?: number[] }> = ({ text, voFrames, starts: measured }) => {
  const frame = useCurrentFrame();
  const parts = sentences(text);
  const starts = measured && measured.length === parts.length ? measured : beats(text, voFrames);
  let i = 0;
  while (i + 1 < starts.length && frame >= starts[i + 1]) i++;
  const opacity = ramp(frame, starts[i] - 4, 6);

  return (
    <AbsoluteFill style={{ top: STAGE_HEIGHT, height: HEIGHT - STAGE_HEIGHT - 30, justifyContent: "center", alignItems: "center" }}>
      <div
        data-check="caption"
        style={{
          fontFamily,
          fontSize: 40,
          fontWeight: 400,
          lineHeight: 1.3,
          color: C.ink,
          textAlign: "center",
          maxWidth: 1720,
          opacity,
        }}
      >
        {parts[i]}
      </div>
    </AbsoluteFill>
  );
};
