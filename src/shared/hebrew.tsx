// Pieces for right-to-left (Hebrew) diagram videos, shared by the Hebrew
// system design series. The stage is laid out as in English and mirrored with
// mx/mr/ml/mp, so "forward" (client -> server) runs right to left. Addresses,
// code and numbers stay left to right (<Ltr>).
import React from "react";
import { ChapterCard } from "./ChapterCard";
import { At, Line } from "./diagram";
import type { Rect } from "./screen";
import { mono } from "./screen";
import { C, lerp, phraseAt, pop, ramp } from "./theme";
import { Chip, Stage } from "./ui";

export const W = 1920;
export const mx = (x: number) => W - x;
export const mr = (r: Rect): Rect => ({ ...r, x: W - r.x - r.w });
export const ml = (l: Line): Line => [W - l[0], l[1], W - l[2], l[3]];
export const mp = (p: { x: number; y: number }) => ({ x: W - p.x, y: p.y });

/** `P("phrase")`: the frame a phrase of this scene is spoken. */
export const usePhrase = (text: string, voFrames: number) => (p: string) => phraseAt(text, p, voFrames);
/** "Already there" for things carried over from the previous scene. */
export const BEFORE = -30;

/** A chapter card with the Hebrew "part n of total" line. */
export const heChapter = (n: number, total: number, title: string) => {
  const Chapter = () => <ChapterCard n={n} total={total} title={title} kicker={`חלק ${n} מתוך ${total}`} />;
  return Chapter;
};

/** Text that reads left to right inside a Hebrew line (addresses, code, numbers with units). */
export const Ltr: React.FC<{ children: React.ReactNode }> = ({ children }) => <span dir="ltr">{children}</span>;

/** A label whose right edge is at `right`. */
export const HeText: React.FC<{ right: number; y: number; size?: number; weight?: number; color?: string; opacity?: number; children: React.ReactNode }> = ({ right, y, size = 38, weight = 600, color = C.ink, opacity = 1, children }) => (
  <div style={{ position: "absolute", right: W - right, top: y, fontSize: size, fontWeight: weight, color, opacity, whiteSpace: "nowrap" }}>{children}</div>
);

export type HeTone = "accent" | "good" | "bad" | "muted";
const pillColors = (tone: HeTone) =>
  tone === "good" ? { bg: C.goodSoft, fg: C.good } : tone === "bad" ? { bg: C.badSoft, fg: C.bad } : tone === "muted" ? { bg: C.card, fg: C.muted } : { bg: C.accentSoft, fg: C.accent };

/** A rounded pill centred at (x, y), popping in at `at`. `until` fades it out. */
export const Pill: React.FC<{ x: number; y: number; at: number; f: number; until?: number; tone?: HeTone; size?: number; children: React.ReactNode }> = ({ x, y, at, f, until = Infinity, tone = "accent", size = 36, children }) => {
  const c = pillColors(tone);
  return (
    <At x={x} y={y} opacity={pop(f, at) * (1 - ramp(f, until, 8))}>
      <Chip bg={c.bg} fg={c.fg} style={{ fontSize: size }}>
        {children}
      </Chip>
    </At>
  );
};

/** A boxed, monospaced, left-to-right label (a header, a message name, an address). */
export const Tag: React.FC<{ x: number; y: number; opacity: number; size?: number; tone?: HeTone; children: React.ReactNode }> = ({ x, y, opacity, size = 44, tone = "accent", children }) => {
  const c = pillColors(tone);
  return (
    <At x={x} y={y} opacity={opacity}>
      <div dir="ltr" style={{ fontFamily: mono, fontSize: size, fontWeight: 700, color: c.fg, background: c.bg, border: `4px solid ${c.fg}`, borderRadius: 14, padding: "8px 24px", whiteSpace: "nowrap" }}>
        {children}
      </div>
    </At>
  );
};

/** A small square packet or segment, centred at (x, y). */
export const Packet: React.FC<{ x: number; y: number; opacity?: number; color?: string; size?: number; label?: string; fontSize?: number }> = ({ x, y, opacity = 1, color = C.accent, size = 44, label, fontSize = 28 }) => (
  <div dir="ltr" style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: 8, background: color, opacity, color: C.card, fontSize, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
    {label}
  </div>
);

export type Item = { icon: React.ReactNode; label: React.ReactNode; at: number; tone?: HeTone; sub?: React.ReactNode };

/**
 * A centred row of icon cards (the first item on the right), each popping in
 * at its own frame. `lit` outlines one card in the accent colour.
 */
export const Items: React.FC<{ f: number; y: number; items: Item[]; w?: number; h?: number; gap?: number; size?: number; lit?: number; until?: number }> = ({ f, y, items, w = 380, h = 280, gap = 40, size = 36, lit = -1, until = Infinity }) => (
  <div style={{ position: "absolute", left: 0, top: y, width: W, display: "flex", justifyContent: "center", gap }}>
    {items.map((it, i) => {
      const o = pop(f, it.at) * (1 - ramp(f, until, 8));
      const border = i === lit ? C.accent : it.tone === "bad" ? C.bad : it.tone === "good" ? C.good : C.line;
      return (
        <div
          key={i}
          style={{
            width: w,
            height: h,
            boxSizing: "border-box",
            borderRadius: 20,
            background: i === lit ? C.accentSoft : C.card,
            border: `4px solid ${border}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
            opacity: o,
            transform: `translateY(${(1 - pop(f, it.at)) * 24}px)`,
          }}
        >
          <div style={{ height: h * 0.42, display: "flex", alignItems: "center" }}>{it.icon}</div>
          <div style={{ fontSize: size, fontWeight: 700, color: it.tone === "bad" ? C.bad : it.tone === "good" ? C.good : C.ink, whiteSpace: "nowrap" }}>{it.label}</div>
          {it.sub && <div style={{ fontSize: 28, fontWeight: 600, color: C.muted, whiteSpace: "nowrap", marginTop: -8 }}>{it.sub}</div>}
        </div>
      );
    })}
  </div>
);

export type Msg = {
  at: number;
  label: React.ReactNode;
  /** "in": client (right) -> server (left); "out": server -> client. */
  dir: "in" | "out";
  tone?: HeTone;
  /** Lost on the way: the arrow stops in the middle with a cross. */
  lost?: boolean;
  /** Hebrew text under the arrow. */
  note?: React.ReactNode;
  /** When the note appears (default: just after the arrow). */
  noteAt?: number;
};

/**
 * A message sequence diagram: the client's lifeline on the right, the
 * server's on the left, and one arrow a row, drawn from the sender as its
 * phrase is spoken.
 */
export const Seq: React.FC<{
  f: number;
  at: number;
  msgs: Msg[];
  client?: React.ReactNode;
  server?: React.ReactNode;
  clientLabel?: string;
  serverLabel?: string;
  top?: number;
  row?: number;
  xc?: number;
  xs?: number;
  dim?: number;
}> = ({ f, at, msgs, client, server, clientLabel = "לקוח", serverLabel = "שרת", top = 250, row = 100, xc = mx(360), xs = mx(1560), dim = 1 }) => {
  const bottom = top + Math.max(4, msgs.length) * row + 20;
  const head = (x: number, icon: React.ReactNode, label: string) => (
    <At x={x} y={top - 100} opacity={pop(f, at)}>
      {icon}
      <div style={{ fontSize: 32, fontWeight: 700, color: C.ink, marginTop: 6, whiteSpace: "nowrap" }}>{label}</div>
    </At>
  );
  return (
    <div style={{ opacity: dim }}>
      {head(xc, client, clientLabel)}
      {head(xs, server, serverLabel)}
      <svg width={1920} height={900} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
        {[xc, xs].map((x) => (
          <line key={x} x1={x} y1={top - 30} x2={x} y2={bottom} stroke={C.line} strokeWidth={6} opacity={pop(f, at)} />
        ))}
        {msgs.map((m, i) => {
          const y = top + i * row + row / 2;
          const from = m.dir === "in" ? xc : xs;
          const to = m.dir === "in" ? xs : xc;
          const end = m.lost ? lerp(from, to, 0.5) : to;
          const g = ramp(f, m.at, 12);
          if (g <= 0) return null;
          const x2 = lerp(from, end, g);
          const color = m.tone === "bad" ? C.bad : m.tone === "good" ? C.good : m.tone === "muted" ? C.muted : C.accent;
          const s = Math.sign(end - from);
          return (
            <g key={i}>
              <line x1={from} y1={y} x2={x2 - s * 14} y2={y} stroke={color} strokeWidth={6} strokeLinecap="round" />
              {!m.lost && g > 0.9 && <polygon points={`${x2},${y} ${x2 - s * 24},${y - 12} ${x2 - s * 24},${y + 12}`} fill={color} />}
            </g>
          );
        })}
      </svg>
      {msgs.map((m, i) => {
        const y = top + i * row + row / 2;
        const from = m.dir === "in" ? xc : xs;
        const to = m.dir === "in" ? xs : xc;
        const mid = m.lost ? lerp(from, to, 0.3) : (from + to) / 2;
        const color = m.tone === "bad" ? C.bad : m.tone === "good" ? C.good : m.tone === "muted" ? C.muted : C.accent;
        return (
          <React.Fragment key={i}>
            <At x={mid} y={y - 30} opacity={ramp(f, m.at + 4, 8)}>
              <div style={{ fontSize: 32, fontWeight: 700, color, whiteSpace: "nowrap", background: C.bg, padding: "0 12px" }}>{m.label}</div>
            </At>
            {m.note && (
              <At x={mid} y={y + 30} opacity={ramp(f, m.noteAt ?? m.at + 8, 8)}>
                <div style={{ fontSize: 28, fontWeight: 600, color: C.muted, whiteSpace: "nowrap" }}>{m.note}</div>
              </At>
            )}
            {m.lost && (
              <At x={lerp(from, to, 0.5)} y={y} opacity={ramp(f, m.at + 10, 6)}>
                <div style={{ fontSize: 56, fontWeight: 700, color: C.bad, lineHeight: 1 }}>✕</div>
              </At>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/** A bar of time segments laid right to left (the first segment on the right), each growing in at its frame. */
export type Seg = { w: number; label: React.ReactNode; tone?: HeTone; at: number };
export const Timeline: React.FC<{ f: number; x: number; y: number; segs: Seg[]; h?: number; size?: number }> = ({ f, x, y, segs, h = 90, size = 30 }) => {
  let right = x;
  return (
    <>
      {segs.map((s, i) => {
        const c = pillColors(s.tone ?? "accent");
        const r = right;
        right -= s.w + 8;
        const g = ramp(f, s.at, 14);
        return (
          <div key={i} style={{ position: "absolute", left: r - s.w * g, top: y, width: s.w * g, height: h, borderRadius: 12, background: c.bg, border: g > 0 ? `4px solid ${c.fg}` : "none", boxSizing: "border-box", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: size, fontWeight: 700, color: c.fg, whiteSpace: "nowrap", opacity: ramp(f, s.at + 8, 8) }}>{s.label}</span>
          </div>
        );
      })}
    </>
  );
};

/**
 * The episode's map: a small stack of network layers in the top left corner
 * (above the stage, in the space a captionless video gains), the ones being
 * explained lit. Layer names stay in English.
 */
export const LayerMap: React.FC<{ layers?: string[]; lit: string[] }> = ({ layers = ["Application", "Transport", "Network", "Link"], lit }) => (
  <Stage>
    {layers.map((name, i) => {
      const on = lit.includes(name);
      return (
        <div
          key={name}
          style={{ position: "absolute", left: 40, top: -70 + i * 46, width: 230, height: 42, boxSizing: "border-box", borderRadius: 8, border: `3px solid ${on ? C.accent : C.line}`, background: on ? C.accent : C.card, color: on ? C.card : C.muted, fontSize: 28, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          {name}
        </div>
      );
    })}
  </Stage>
);

/** Wraps a scene so the layer map is drawn over it. Call once, outside any component. */
export const withMap = <T,>(Scene: React.FC<T>, lit: string[], layers?: string[]): React.FC<T> => {
  const Wrapped: React.FC<T> = (p) => (
    <>
      <Scene {...(p as T & React.JSX.IntrinsicAttributes)} />
      <LayerMap lit={lit} layers={layers} />
    </>
  );
  return Wrapped;
};

/** A packet laid out in the flow (for icon rows and cards), not positioned. */
export const Chunk: React.FC<{ color?: string; size?: number; label?: string; fontSize?: number }> = ({ color = C.accent, size = 44, label, fontSize = 28 }) => (
  <div dir="ltr" style={{ width: size, height: size, borderRadius: 8, background: color, color: C.card, fontSize, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {label}
  </div>
);
