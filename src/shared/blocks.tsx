import React from "react";
import { C, pop, ramp } from "./theme";

/** White rounded panel with a soft shadow. */
export const Card: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children }) => (
  <div
    style={{
      background: C.card,
      borderRadius: 20,
      boxShadow: "0 6px 24px rgba(31,35,40,0.08)",
      boxSizing: "border-box",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Bug: React.FC<{ size: number; color?: string }> = ({ size, color = C.bad }) => (
  <svg width={size} viewBox="0 0 60 60">
    <g stroke={color} strokeWidth={4} strokeLinecap="round">
      <path d="M18 24 L8 18 M18 32 L6 32 M18 40 L8 46 M42 24 L52 18 M42 32 L54 32 M42 40 L52 46 M25 12 L20 5 M35 12 L40 5" />
    </g>
    <ellipse cx={30} cy={34} rx={13} ry={17} fill={color} />
    <circle cx={30} cy={15} r={8} fill={color} />
    <path d="M30 20 L30 50" stroke={C.bg} strokeWidth={3} />
  </svg>
);

/** Card with a red bug, popping in at `at` - for symptoms / complaints. */
export const BugCard: React.FC<{ frame: number; at: number; label: string; width?: number }> = ({ frame, at, label, width }) => {
  const s = pop(frame, at - 4);
  return (
    <Card
      style={{
        width,
        height: 150,
        display: "flex",
        alignItems: "center",
        gap: 28,
        padding: "0 34px",
        fontSize: 38,
        fontWeight: 600,
        whiteSpace: "nowrap",
        opacity: s,
        transform: `translateY(${(1 - s) * 30}px)`,
      }}
    >
      <Bug size={64} />
      {label}
    </Card>
  );
};

/** Vertical checklist; each item's box ticks green at its `at` frame. */
export const Checklist: React.FC<{
  frame: number;
  appearAt: number;
  items: { label: string; at: number }[];
  style?: React.CSSProperties;
}> = ({ frame, appearAt, items, style }) => (
  <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: 40, ...style }}>
    {items.map((it, i) => {
      const tick = pop(frame, it.at);
      return (
        <div
          key={it.label}
          style={{ display: "flex", alignItems: "center", gap: 34, opacity: pop(frame, appearAt + i * 6), fontSize: 52, fontWeight: 600 }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              flex: "none",
              borderRadius: 16,
              border: `5px solid ${tick > 0.5 ? C.good : C.line}`,
              background: tick > 0.5 ? C.good : C.card,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: C.card,
              fontSize: 48,
              fontWeight: 700,
            }}
          >
            <span style={{ transform: `scale(${tick})` }}>✓</span>
          </div>
          {it.label}
        </div>
      );
    })}
  </div>
);

/** A dot travelling between two points over [start, start + dur], fading out at the end. */
export const MovingDot: React.FC<{
  frame: number;
  start: number;
  dur: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  color?: string;
  size?: number;
  fade?: boolean;
}> = ({ frame, start, dur, from, to, color = C.accent, size = 24, fade = true }) => {
  if (frame < start || frame > start + dur + 8) return null;
  const t = Math.min(1, (frame - start) / dur);
  const opacity = fade ? 1 - ramp(frame, start + dur, 8) : 1;
  return (
    <div
      style={{
        position: "absolute",
        left: from.x + (to.x - from.x) * t - size / 2,
        top: from.y + (to.y - from.y) * t - size / 2,
        width: size,
        height: size,
        borderRadius: 99,
        background: color,
        opacity,
      }}
    />
  );
};
