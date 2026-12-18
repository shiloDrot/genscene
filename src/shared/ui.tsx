import React from "react";
import { AbsoluteFill } from "../engine";
import { C, fontFamily, pop, ramp, STAGE_HEIGHT } from "./theme";

export const Stage: React.FC<{ children: React.ReactNode; opacity?: number }> = ({ children, opacity = 1 }) => (
  <AbsoluteFill style={{ height: STAGE_HEIGHT, fontFamily, color: C.ink, opacity }}>{children}</AbsoluteFill>
);

export const Text: React.FC<{
  x: number;
  y: number;
  size?: number;
  weight?: number;
  color?: string;
  opacity?: number;
  scale?: number;
  /** Which point of the text sits at `x`: its left edge, centre, or right edge (for right-to-left labels). */
  anchor?: "left" | "center" | "right";
  children: React.ReactNode;
}> = ({ x, y, size = 40, weight = 600, color = C.ink, opacity = 1, scale = 1, anchor = "left", children }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      fontSize: size,
      fontWeight: weight,
      color,
      opacity,
      whiteSpace: "nowrap",
      transform: `${anchor === "center" ? "translateX(-50%) " : anchor === "right" ? "translateX(-100%) " : ""}scale(${scale})`,
      transformOrigin: anchor === "center" ? "center" : `${anchor} center`,
    }}
  >
    {children}
  </div>
);

export const Chip: React.FC<{ bg: string; fg: string; children: React.ReactNode; style?: React.CSSProperties }> = ({
  bg,
  fg,
  children,
  style,
}) => (
  <div
    style={{
      display: "inline-block",
      padding: "8px 20px",
      borderRadius: 999,
      background: bg,
      color: fg,
      fontSize: 30,
      fontWeight: 600,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </div>
);

/**
 * "<label> - ..." pill at the top of the first scene, so the viewer knows
 * what the video is about within its first seconds. `label` defaults to
 * "Your task"; use e.g. "Today" or "The idea" for a non-task explainer.
 */
export const TaskBanner: React.FC<{ frame: number; at: number; label?: string; children: React.ReactNode }> = ({ frame, at, label = "Your task", children }) => (
  <div
    style={{
      position: "absolute",
      left: 960,
      top: 48,
      transform: `translateX(-50%) translateY(${(1 - pop(frame, at)) * -30}px)`,
      opacity: ramp(frame, at, 10),
      display: "flex",
      alignItems: "center",
      gap: 22,
      padding: "18px 36px",
      borderRadius: 999,
      background: C.accentSoft,
      whiteSpace: "nowrap",
    }}
  >
    <span style={{ fontSize: 40, fontWeight: 600, color: C.accent }}>{label}</span>
    <span style={{ fontSize: 48, fontWeight: 700, color: C.ink }}>{children}</span>
  </div>
);
