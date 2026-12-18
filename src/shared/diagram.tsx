// Building blocks for drawn system diagrams: boxes, arrows, and a helper that
// centres anything at a point. Shared by the system design series.
import React from "react";
import type { Rect } from "./screen";
import { C } from "./theme";

/** Puts `children` with its centre at (x, y). */
export const At: React.FC<{ x: number; y: number; opacity?: number; scale?: number; children: React.ReactNode }> = ({ x, y, opacity = 1, scale = 1, children }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${scale})`, opacity, display: "flex", flexDirection: "column", alignItems: "center" }}>{children}</div>
);

export type Line = [number, number, number, number];

/** Straight arrows (x1, y1 -> x2, y2), head at the end; each fades in with its own opacity if given. */
export const Arrows: React.FC<{ lines: Line[]; color?: string; opacity?: number | number[]; dashed?: boolean; width?: number }> = ({
  lines,
  color = C.ink,
  opacity = 1,
  dashed = false,
  width = 6,
}) => (
  <svg width={1920} height={900} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
    {lines.map(([x1, y1, x2, y2], i) => {
      const a = Math.atan2(y2 - y1, x2 - x1);
      const p = (da: number) => `${x2 - 24 * Math.cos(a + da)},${y2 - 24 * Math.sin(a + da)}`;
      const o = Array.isArray(opacity) ? opacity[i] ?? 0 : opacity;
      return (
        <g key={i} opacity={o}>
          <line x1={x1} y1={y1} x2={x2 - 10 * Math.cos(a)} y2={y2 - 10 * Math.sin(a)} stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? "16 14" : undefined} />
          <polygon points={`${x2},${y2} ${p(0.45)} ${p(-0.45)}`} fill={color} />
        </g>
      );
    })}
  </svg>
);

export type Tone = "plain" | "accent" | "good" | "bad" | "muted";
export const TONES: Record<Tone, { bg: string; border: string; color: string }> = {
  plain: { bg: C.card, border: C.line, color: C.ink },
  accent: { bg: C.accentSoft, border: C.accent, color: C.accent },
  good: { bg: C.goodSoft, border: C.good, color: C.good },
  bad: { bg: C.badSoft, border: C.bad, color: C.bad },
  muted: { bg: C.bg, border: C.line, color: C.muted },
};

/** A rounded box with a centred label. */
export const Panel: React.FC<{ r: Rect; tone?: Tone; size?: number; opacity?: number; dy?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  r,
  tone = "plain",
  size = 38,
  opacity = 1,
  dy = 0,
  style,
  children,
}) => (
  <div
    style={{
      position: "absolute",
      left: r.x,
      top: r.y,
      width: r.w,
      height: r.h,
      boxSizing: "border-box",
      borderRadius: 20,
      background: TONES[tone].bg,
      border: `4px solid ${TONES[tone].border}`,
      color: TONES[tone].color,
      fontSize: size,
      fontWeight: 700,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 20,
      opacity,
      transform: `translateY(${dy}px)`,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </div>
);

/** Centre points of a rect's edges, for wiring arrows between panels. */
export const edges = (r: Rect) => ({
  left: { x: r.x, y: r.y + r.h / 2 },
  right: { x: r.x + r.w, y: r.y + r.h / 2 },
  top: { x: r.x + r.w / 2, y: r.y },
  bottom: { x: r.x + r.w / 2, y: r.y + r.h },
  center: { x: r.x + r.w / 2, y: r.y + r.h / 2 },
});
