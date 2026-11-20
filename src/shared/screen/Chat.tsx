import React from "react";
import { fontFamily, pop } from "../theme";
import { Rect, SCREEN, ScreenTheme } from "./palette";

export type ChatMsg = { who: "you" | "them"; text: string; at?: number };

/**
 * A chat pane: your messages on the right, theirs on the left, newest at the
 * bottom. A message with `at` pops in at that frame. `typing` shows the
 * three-dot "is typing" bubble under the last message.
 */
export const Chat: React.FC<{
  area: Rect;
  frame: number;
  messages: ChatMsg[];
  typing?: boolean;
  theme?: ScreenTheme;
  fontSize?: number;
}> = ({ area, frame, messages, typing = false, theme = "dark", fontSize = 24 }) => {
  const P = SCREEN[theme];
  const visible = messages.filter((m) => m.at === undefined || frame >= m.at);
  return (
    <div data-check="scroll"
      style={{
        position: "absolute",
        left: area.x,
        top: area.y,
        width: area.w,
        height: area.h,
        background: P.panel,
        fontFamily,
        fontSize,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        gap: 16,
        padding: 22,
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
      {visible.map((m, i) => {
        const s = m.at === undefined ? 1 : pop(frame, m.at);
        const you = m.who === "you";
        return (
          <div
            key={i}
            style={{
              alignSelf: you ? "flex-end" : "flex-start",
              maxWidth: "82%",
              padding: "12px 18px",
              borderRadius: 16,
              borderBottomRightRadius: you ? 4 : 16,
              borderBottomLeftRadius: you ? 16 : 4,
              background: you ? P.bubbleYou : P.bubbleThem,
              color: theme === "dark" ? P.strong : P.fg,
              lineHeight: 1.35,
              opacity: s,
              transform: `translateY(${(1 - s) * 16}px)`,
              flex: "none",
            }}
          >
            {m.text}
          </div>
        );
      })}
      {typing && (
        <div style={{ alignSelf: "flex-start", padding: "16px 20px", borderRadius: 16, background: P.bubbleThem, display: "flex", gap: 8, flex: "none" }}>
          {[0, 1, 2].map((d) => (
            <div key={d} style={{ width: 10, height: 10, borderRadius: 99, background: P.muted, opacity: 0.4 + 0.6 * Math.abs(Math.sin((frame - d * 4) / 6)) }} />
          ))}
        </div>
      )}
    </div>
  );
};
