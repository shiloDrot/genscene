import React from "react";
import { AbsoluteFill, useCurrentFrame } from "../engine";
import { C, fontFamily, pop, ramp, STAGE_HEIGHT } from "./theme";

/**
 * The shared last scene: an icon, a short headline and one line under it.
 * Give every video in a series the same closing card so they feel like a set.
 */
export const ClosingCard: React.FC<{ title?: string; subtitle?: string; icon?: React.ReactNode }> = ({
  title = "Thanks for watching",
  subtitle = "Read the docs for the details",
  icon,
}) => {
  const frame = useCurrentFrame();
  const s = pop(frame, 4);
  return (
    <AbsoluteFill style={{ height: STAGE_HEIGHT, justifyContent: "center", alignItems: "center", gap: 36 }}>
      <div style={{ transform: `scale(${s})` }}>
        {icon ?? (
          <svg width={150} viewBox="0 0 120 100">
            <path d="M14 8 H106 Q114 8 114 16 V62 Q114 70 106 70 H48 L26 90 L28 70 H14 Q6 70 6 62 V16 Q6 8 14 8 Z" fill={C.accent} />
            <circle cx={38} cy={39} r={6} fill={C.bg} />
            <circle cx={60} cy={39} r={6} fill={C.bg} />
            <circle cx={82} cy={39} r={6} fill={C.bg} />
          </svg>
        )}
      </div>
      <div style={{ fontFamily, fontSize: 96, fontWeight: 700, color: C.ink, opacity: ramp(frame, 10, 14) }}>{title}</div>
      <div style={{ fontFamily, fontSize: 40, color: C.muted, opacity: ramp(frame, 22, 14) }}>{subtitle}</div>
    </AbsoluteFill>
  );
};
