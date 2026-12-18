import React from "react";
import { fontFamily } from "../theme";
import { Rect, SCREEN, ScreenTheme } from "./palette";

export const TITLE_H = 48;

/** The area under a window's title bar, in stage pixels - lay content and callouts out from this. */
export const contentRect = (r: Rect): Rect => ({ x: r.x, y: r.y + TITLE_H, w: r.w, h: r.h - TITLE_H });

/**
 * An app or browser window: rounded frame, traffic-light dots, a title or a
 * URL bar. Children are laid out inside the content area with absolute
 * positions relative to it (0,0 = just under the title bar).
 */
export const Window: React.FC<{
  rect: Rect;
  title?: string;
  url?: string;
  theme?: ScreenTheme;
  opacity?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ rect, title, url, theme = "dark", opacity = 1, style, children }) => {
  const P = SCREEN[theme];
  return (
    <div
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        borderRadius: 14,
        overflow: "hidden",
        background: P.bg,
        border: `1px solid ${P.border}`,
        boxShadow: "0 18px 50px rgba(31,35,40,0.22)",
        opacity,
        ...style,
      }}
    >
      <div
        data-check="chrome"
        style={{
          height: TITLE_H,
          background: P.bar,
          borderBottom: `1px solid ${P.border}`,
          display: "flex",
          alignItems: "center",
          padding: "0 18px",
          gap: 10,
          fontFamily,
          // The window bar keeps its usual layout in a right-to-left video.
          direction: "ltr",
        }}
      >
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <div key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />
        ))}
        {url ? (
          <div
            style={{
              marginLeft: 24,
              flex: 1,
              maxWidth: 760,
              height: 30,
              borderRadius: 8,
              background: P.bg,
              color: P.muted,
              fontSize: 18,
              display: "flex",
              alignItems: "center",
              padding: "0 14px",
            }}
          >
            {url}
          </div>
        ) : (
          <div style={{ flex: 1, textAlign: "center", color: P.muted, fontSize: 19, fontWeight: 600, marginRight: 66 }}>{title}</div>
        )}
      </div>
      <div style={{ position: "relative", width: rect.w, height: rect.h - TITLE_H }}>{children}</div>
    </div>
  );
};
