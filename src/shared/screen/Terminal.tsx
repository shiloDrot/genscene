import React from "react";
import { Caret } from "./CodeView";
import { mono, Rect, SCREEN, ScreenTheme } from "./palette";

export const TERM_FONT = 22;
export const TERM_LINE_H = 34;
export const TERM_PAD = 18;

export type TermLine = { text: string; tone?: "bad" | "good" | "muted" | "strong" | "info" };

/** Stage rect of terminal line `i` (0-based) in a Terminal drawn at `area`. */
export const termLineRect = (area: Rect, i: number, lineH = TERM_LINE_H): Rect => ({
  x: area.x + TERM_PAD - 6,
  y: area.y + TERM_PAD + i * lineH,
  w: area.w - TERM_PAD * 2 + 12,
  h: lineH,
});

/**
 * A terminal pane. Lines starting with "$ " are drawn as commands (prompt in
 * the muted colour). `caret` puts a caret after the last line. Only the last
 * lines that fit are shown, like a real terminal scrolling.
 */
export const Terminal: React.FC<{
  area: Rect;
  lines: TermLine[];
  theme?: ScreenTheme;
  caret?: boolean;
  fontSize?: number;
  lineH?: number;
}> = ({ area, lines, theme = "dark", caret = false, fontSize = TERM_FONT, lineH = TERM_LINE_H }) => {
  const P = SCREEN[theme];
  const rows = Math.floor((area.h - TERM_PAD * 2) / lineH);
  const shown = lines.slice(Math.max(0, lines.length - rows));
  const tone = { bad: P.bad, good: P.good, muted: P.muted, strong: P.strong, info: P.info };
  return (
    <div data-check="scroll"
      style={{
        position: "absolute",
        left: area.x,
        top: area.y,
        width: area.w,
        height: area.h,
        background: P.panel,
        fontFamily: mono,
        fontVariantLigatures: "none",
        // Code reads left to right, even in a Hebrew (right-to-left) video.
        direction: "ltr",
        fontSize,
        color: P.fg,
        overflow: "hidden",
      }}
    >
      {shown.map((l, i) => {
        const cmd = l.text.startsWith("$ ");
        return (
          <div key={i} style={{ position: "absolute", left: TERM_PAD, top: TERM_PAD + i * lineH, height: lineH, display: "flex", alignItems: "center", whiteSpace: "pre" }}>
            {cmd ? (
              <>
                <span style={{ color: P.good }}>$ </span>
                <span style={{ color: P.strong }}>{l.text.slice(2)}</span>
              </>
            ) : (
              <span style={{ color: l.tone ? tone[l.tone] : P.fg, fontWeight: l.tone === "strong" ? 700 : 400 }}>{l.text}</span>
            )}
            {caret && i === shown.length - 1 && <Caret h={lineH * 0.7} color={P.fg} />}
          </div>
        );
      })}
    </div>
  );
};
