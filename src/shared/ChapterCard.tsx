import React from "react";
import { AbsoluteFill, useCurrentFrame } from "../engine";
import { C, fontFamily, pop, ramp, STAGE_HEIGHT } from "./theme";

/**
 * Title card that opens a chapter of a longer video: "Part 2 of 3" over the
 * chapter title, with a row of dots showing progress. Its scene's narration
 * should be short and just name the chapter ("Part two: where it happened.").
 * `kicker` replaces the "PART n OF total" line, e.g. in another language.
 */
export const ChapterCard: React.FC<{ n: number; total: number; title: string; kicker?: string }> = ({ n, total, title, kicker }) => {
  const f = useCurrentFrame();
  const s = pop(f, 4);
  return (
    <AbsoluteFill style={{ height: STAGE_HEIGHT, justifyContent: "center", alignItems: "center", gap: 30, fontFamily }}>
      <div style={{ fontSize: 40, fontWeight: 600, color: C.accent, letterSpacing: 2, opacity: ramp(f, 2, 10) }}>
        {kicker ?? `PART ${n} OF ${total}`}
      </div>
      <div style={{ fontSize: 104, fontWeight: 700, color: C.ink, transform: `scale(${0.94 + 0.06 * s})`, opacity: s, textAlign: "center", maxWidth: 1600 }}>
        {title}
      </div>
      <div style={{ display: "flex", gap: 18, marginTop: 20, opacity: ramp(f, 12, 10) }}>
        {Array.from({ length: total }, (_, i) => (
          <div
            key={i}
            style={{
              width: i + 1 === n ? 64 : 18,
              height: 18,
              borderRadius: 99,
              background: i + 1 < n ? C.accentSoft : i + 1 === n ? C.accent : C.line,
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};
