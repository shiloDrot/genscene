import React from "react";
import { AbsoluteFill, useCurrentFrame } from "../engine";
import { C, fontFamily, pop, ramp, STAGE_HEIGHT } from "./theme";

export type RecapItem = { icon: React.ReactNode; label: string; at: number };

/**
 * The shared last scene: an icon, a short headline and one line under it.
 * Give every video in a series the same closing card so they feel like a set.
 * `endScreen` is for YouTube: the headline and the `recap` cards (each popping
 * in at its own frame, as the voice says it) fill the top of the frame, and the
 * bottom stays free for the end-screen elements (next video, playlist,
 * subscribe) added in YouTube Studio after upload. The card has to look
 * finished without them. Keep the scene's `hold` in voiceover.json short (about
 * 3 s): a long silent hold looks like the video was cut. The subtitle is left out.
 */
export const ClosingCard: React.FC<{ title?: string; subtitle?: string; icon?: React.ReactNode; endScreen?: boolean; recap?: RecapItem[] }> = ({
  title = "Thanks for watching",
  subtitle = "Read the docs for the details",
  icon,
  endScreen = false,
  recap = [],
}) => {
  const frame = useCurrentFrame();
  const s = pop(frame, 4);
  if (endScreen)
    return (
      <AbsoluteFill style={{ height: STAGE_HEIGHT, justifyContent: "flex-start", alignItems: "center", paddingTop: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <div style={{ transform: `scale(${s})` }}>{icon ?? <Bubble width={90} />}</div>
          <div style={{ fontFamily, fontSize: 72, fontWeight: 700, color: C.ink, opacity: ramp(frame, 10, 14) }}>{title}</div>
        </div>
        <div style={{ display: "flex", gap: 36, marginTop: 50 }}>
          {recap.map((r) => (
            <div
              key={r.label}
              style={{
                width: recap.length > 4 ? 320 : recap.length > 3 ? 400 : 500,
                height: 290,
                boxSizing: "border-box",
                borderRadius: 20,
                background: C.card,
                border: `4px solid ${C.line}`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 26,
                opacity: pop(frame, r.at),
                transform: `translateY(${(1 - pop(frame, r.at)) * 24}px)`,
              }}
            >
              <div style={{ height: 120, display: "flex", alignItems: "center" }}>{r.icon}</div>
              <div style={{ fontFamily, fontSize: recap.length > 4 ? 34 : 38, fontWeight: 700, color: C.ink, whiteSpace: "nowrap" }}>{r.label}</div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{ height: STAGE_HEIGHT, justifyContent: "center", alignItems: "center", gap: 36 }}>
      <div style={{ transform: `scale(${s})` }}>
        {icon ?? <Bubble width={150} />}
      </div>
      <div style={{ fontFamily, fontSize: 96, fontWeight: 700, color: C.ink, opacity: ramp(frame, 10, 14) }}>{title}</div>
      <div style={{ fontFamily, fontSize: 40, color: C.muted, opacity: ramp(frame, 22, 14) }}>{subtitle}</div>
    </AbsoluteFill>
  );
};

const Bubble: React.FC<{ width: number }> = ({ width }) => (
  <svg width={width} viewBox="0 0 120 100">
    <path d="M14 8 H106 Q114 8 114 16 V62 Q114 70 106 70 H48 L26 90 L28 70 H14 Q6 70 6 62 V16 Q6 8 14 8 Z" fill={C.accent} />
    <circle cx={38} cy={39} r={6} fill={C.bg} />
    <circle cx={60} cy={39} r={6} fill={C.bg} />
    <circle cx={82} cy={39} r={6} fill={C.bg} />
  </svg>
);
