import React from "react";
import { C } from "./theme";

/** One step chip; `on` 0-1 blends it from quiet to accent. */
export const StepChip: React.FC<{ label: string; on: number; size?: number; opacity?: number; scale?: number }> = ({
  label,
  on,
  size = 30,
  opacity = 1,
  scale = 1,
}) => (
  <div
    style={{
      padding: `${size * 0.35}px ${size * 0.8}px`,
      borderRadius: 999,
      fontSize: size,
      fontWeight: 700,
      whiteSpace: "nowrap",
      background: on > 0.5 ? C.accent : C.card,
      color: on > 0.5 ? C.card : C.muted,
      border: `3px solid ${on > 0.5 ? C.accent : C.line}`,
      opacity,
      transform: `scale(${scale})`,
    }}
  >
    {label}
  </div>
);

/** The ">" between steps. */
export const ChevronGap: React.FC<{ size: number; opacity?: number }> = ({ size, opacity = 1 }) => (
  <svg width={size} viewBox="0 0 40 40" style={{ opacity, flex: "none" }}>
    <path d="M12 8 L28 20 L12 32" fill="none" stroke={C.line} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * A small row of steps across the top of the stage, the current one in
 * accent - keeps a chaptered video's map on screen in every scene.
 */
export const StepRow: React.FC<{ steps: string[]; current: number; size?: number }> = ({ steps, current, size = 28 }) => (
  <div style={{ position: "absolute", left: 0, top: 28, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
    {steps.map((s, i) => (
      <React.Fragment key={s}>
        {i > 0 && <ChevronGap size={30} />}
        <StepChip label={s} on={i === current ? 1 : 0} size={size} />
      </React.Fragment>
    ))}
  </div>
);

/**
 * A row of sound-wave bars, `width` px wide. `play` makes them move; `gaps`
 * lists bar indexes to leave flat (a pause in the speech).
 */
export const Wave: React.FC<{ f: number; width: number; height?: number; color?: string; seed?: number; play?: boolean; gaps?: number[] }> = ({
  f,
  width,
  height = 80,
  color = C.accent,
  seed = 1,
  play = false,
  gaps = [],
}) => {
  const n = Math.max(3, Math.floor(width / 16));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, width, height }}>
      {Array.from({ length: n }, (_, i) => {
        const base = 0.3 + 0.6 * Math.abs(Math.sin(i * 1.7 + seed * 2.3) * Math.cos(i * 0.6 + seed));
        const live = play ? 0.75 + 0.25 * Math.sin(f * 0.5 + i) : 1;
        const h = gaps.includes(i) ? 6 : Math.max(8, height * base * live);
        return <div key={i} style={{ width: 10, height: h, borderRadius: 5, background: color, flex: "none" }} />;
      })}
    </div>
  );
};
