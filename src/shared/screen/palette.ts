import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";

/** Monospace font for code and terminals. */
export const mono = "'JetBrains Mono', monospace";

/**
 * Colours for drawn app screens. These are deliberately separate from the
 * video palette `C` (theme.ts): a screen should look like a real app, while
 * everything around it (labels, banners, captions) stays on the video palette.
 */
export type ScreenTheme = "dark" | "light";

export const SCREEN = {
  dark: {
    bg: "#1b1b1b",
    panel: "#181818",
    editor: "#1f1f1f",
    bar: "#2b2b2b",
    border: "#3c3c3c",
    fg: "#d4d4d4",
    muted: "#9d9d9d",
    strong: "#ffffff",
    gutter: "#6e7681",
    bubbleYou: "#2f4f8f",
    bubbleThem: "#2a2d2e",
    good: "#3fb950",
    bad: "#f14c4c",
    info: "#4fa3ff",
    // syntax
    keyword: "#c586c0",
    string: "#ce9178",
    number: "#b5cea8",
    comment: "#6a9955",
    type: "#4ec9b0",
    fn: "#dcdcaa",
    ident: "#9cdcfe",
  },
  light: {
    bg: "#ffffff",
    panel: "#f6f8fa",
    editor: "#ffffff",
    bar: "#eaeef2",
    border: "#d0d7de",
    fg: "#1f2328",
    muted: "#656d76",
    strong: "#000000",
    gutter: "#8c959f",
    bubbleYou: "#dbe7ff",
    bubbleThem: "#f0f1f3",
    good: "#1a7f37",
    bad: "#cf222e",
    info: "#0969da",
    keyword: "#cf222e",
    string: "#0a3069",
    number: "#0550ae",
    comment: "#6e7781",
    type: "#953800",
    fn: "#8250df",
    ident: "#1f2328",
  },
};

/** The "look here" colour for callouts, cursor clicks and focus rings. */
export const CALLOUT = "#facc15";

export type Rect = { x: number; y: number; w: number; h: number };
export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
/** `r` grown by `d` on every side (negative shrinks). */
export const inset = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });
