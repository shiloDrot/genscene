import React from "react";
import { useCurrentFrame } from "../engine";
import type { SceneProps } from "./ExplainerVideo";
import { beats, C, pop, sentences } from "./theme";
import { Stage } from "./ui";

/**
 * What a scene shows until it has its own picture: the sentence being
 * spoken, timed to the voice. ExplainerVideo uses it for any scene key that
 * has no entry in `scenes`, so a scene added to voiceover.json plays at once.
 */
export const DraftScene: React.FC<SceneProps & { name: string }> = ({ text, voFrames, name }) => {
  const frame = useCurrentFrame();
  const parts = sentences(text);
  const at = beats(text, voFrames);
  const i = Math.max(0, at.filter((f) => f <= frame).length - 1);
  const p = pop(frame, at[i]);
  return (
    <Stage>
      <div style={{ position: "absolute", insetInlineStart: 160, top: 120, fontSize: 28, fontWeight: 600, color: C.accent, letterSpacing: 2 }}>
        DRAFT - {name.toUpperCase()}
      </div>
      <div style={{ position: "absolute", left: 160, right: 160, top: 300, fontSize: 64, fontWeight: 700, lineHeight: 1.25, opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
        {parts[i]}
      </div>
    </Stage>
  );
};
