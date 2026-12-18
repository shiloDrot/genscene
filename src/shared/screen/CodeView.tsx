import React from "react";
import { ramp } from "../theme";
import { mono, Rect, SCREEN, ScreenTheme } from "./palette";

// Shared defaults, exported so callers can place callouts on exact lines.
export const CODE_FONT = 22;
export const CODE_LINE_H = 36;
export const CODE_PAD_TOP = 16;
export const GUTTER_W = 64;
/** Width of one monospace character at `fontSize`. */
export const charW = (fontSize = CODE_FONT) => fontSize * 0.6;

/**
 * Stage rect of line `i` (0-based) of a CodeView drawn at `area`, from column
 * `from` to column `to` (defaults: the whole visible line).
 */
export const codeLineRect = (area: Rect, i: number, from = 0, to?: number, fontSize = CODE_FONT, lineH = CODE_LINE_H): Rect => {
  const x0 = area.x + GUTTER_W + 16;
  return {
    x: x0 + from * charW(fontSize),
    y: area.y + CODE_PAD_TOP + i * lineH,
    w: to === undefined ? area.w - (x0 - area.x) - 16 : (to - from) * charW(fontSize),
    h: lineH,
  };
};

// A small, language-agnostic highlighter: enough to read as real code in a
// video. Not a parser - it colours keywords, strings, numbers, comments,
// Capitalised types and function calls.
const KEYWORDS = new Set(
  (
    "def class return if elif else for while in not and or is import from as with try except finally raise pass break continue lambda yield " +
    "None True False self const let var function new this null undefined true false public private protected static void final " +
    "int long float double boolean bool string char async await throw throws catch switch case default interface type enum extends implements package func go defer struct"
  ).split(" "),
);
const TOKEN = /(\/\/.*$|#.*$|"[^"]*"?|'[^']*'?|`[^`]*`?|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b|\s+|.)/g;

export const CodeLine: React.FC<{ code: string; theme?: ScreenTheme }> = ({ code, theme = "dark" }) => {
  const P = SCREEN[theme];
  const parts = code.match(TOKEN) ?? [];
  return (
    <>
      {parts.map((p, i) => {
        let color: string | undefined;
        if (p.startsWith("//") || p.startsWith("#")) color = P.comment;
        else if (/^["'`]/.test(p)) color = P.string;
        else if (/^\d/.test(p)) color = P.number;
        else if (KEYWORDS.has(p)) color = P.keyword;
        else if (/^[A-Z][\w$]*$/.test(p)) color = P.type;
        else if (/^[A-Za-z_$][\w$]*$/.test(p) && parts[i + 1] === "(") color = P.fn;
        else if (/^[A-Za-z_$][\w$]*$/.test(p)) color = P.ident;
        return color ? (
          <span key={i} style={{ color }}>
            {p}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        );
      })}
    </>
  );
};

export type LineMark = { line: number; tone: "bad" | "good" | "info"; at?: number; until?: number };

/**
 * A code editor pane: line numbers, highlighted lines, an optional caret.
 * Fill `area` (absolute, stage or parent coordinates). Pass already-typed
 * lines (see `typedLines` in typing.ts) to animate typing.
 */
export const CodeView: React.FC<{
  area: Rect;
  lines: string[];
  frame?: number;
  theme?: ScreenTheme;
  firstLine?: number;
  marks?: LineMark[];
  caret?: { line: number; col?: number };
  fontSize?: number;
  lineH?: number;
}> = ({ area, lines, frame = 0, theme = "dark", firstLine = 1, marks = [], caret, fontSize = CODE_FONT, lineH = CODE_LINE_H }) => {
  const P = SCREEN[theme];
  const markColor = { bad: P.bad, good: P.good, info: P.info };
  return (
    <div data-check="scroll"
      style={{
        position: "absolute",
        left: area.x,
        top: area.y,
        width: area.w,
        height: area.h,
        background: P.editor,
        fontFamily: mono,
        fontVariantLigatures: "none",
        // Code reads left to right, even in a Hebrew (right-to-left) video.
        direction: "ltr",
        fontSize,
        overflow: "hidden",
      }}
    >
      {marks.map((m, k) => {
        const o = Math.min(m.at === undefined ? 1 : ramp(frame, m.at, 8), m.until === undefined ? 1 : 1 - ramp(frame, m.until, 8));
        if (o <= 0) return null;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: 0,
              top: CODE_PAD_TOP + m.line * lineH,
              width: area.w,
              height: lineH,
              background: markColor[m.tone],
              opacity: 0.22 * o,
              borderLeft: `5px solid ${markColor[m.tone]}`,
            }}
          />
        );
      })}
      {lines.map((l, i) => (
        <div key={i} style={{ position: "absolute", left: 0, top: CODE_PAD_TOP + i * lineH, height: lineH, display: "flex", alignItems: "center", whiteSpace: "pre" }}>
          <div style={{ width: GUTTER_W, textAlign: "right", color: P.gutter, flex: "none" }}>{firstLine + i}</div>
          <div style={{ marginLeft: 16, color: P.fg }}>
            <CodeLine code={l} theme={theme} />
            {caret && caret.line === i && caret.col === undefined && <Caret h={lineH * 0.7} color={P.fg} />}
          </div>
        </div>
      ))}
      {caret && caret.col !== undefined && (
        <div
          style={{
            position: "absolute",
            left: GUTTER_W + 16 + caret.col * charW(fontSize),
            top: CODE_PAD_TOP + caret.line * lineH + lineH * 0.15,
          }}
        >
          <Caret h={lineH * 0.7} color={P.fg} />
        </div>
      )}
    </div>
  );
};

export const Caret: React.FC<{ h: number; color: string }> = ({ h, color }) => (
  <span style={{ display: "inline-block", width: 2, height: h, background: color, verticalAlign: "middle", marginLeft: 1 }} />
);
