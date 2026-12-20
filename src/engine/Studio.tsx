// The studio (`npm run studio`): pick a video, scrub through it frame by
// frame, play it with its voiceover. Edits reload the page and keep your
// place (the video and frame are in the URL).
//
// Keys: Space play/pause - Left/Right one frame - Shift+Left/Right one second -
// Home/End start/end - PageUp/PageDown previous/next marker (scene).
//
// `&embed=1` leaves out the list of videos (the dashboard shows one video
// inside its page); `&scene=<key>` plays and scrubs that one scene only.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { C } from "../shared/theme";
import { UI } from "../app/palette";
import { CompositionDef, CompositionView } from "./core";
import { closedFolders, FolderNode, folderTree, saveClosedFolders } from "./folders";

/** The frames the studio plays: the whole video, or one scene (by its marker). */
const rangeOf = (comp: CompositionDef, scene: string | null): [number, number] => {
  const markers = comp.markers ?? [];
  const i = scene ? markers.findIndex((m) => m.label === scene) : -1;
  return i < 0 ? [0, comp.durationInFrames] : [markers[i].frame, markers[i + 1]?.frame ?? comp.durationInFrames];
};
const fmt = (frames: number, fps: number) => {
  const s = frames / fps;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
};

class ErrorBoundary extends React.Component<{ resetKey: string; children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <pre style={{ position: "absolute", inset: 0, margin: 0, padding: 40, background: C.badSoft, color: C.bad, font: "28px/1.4 monospace", whiteSpace: "pre-wrap" }}>
        {this.state.error.message}
      </pre>
    );
  }
}

type Marker = { frame: number; label: string };

/**
 * The scrubber: the video as a track of clips, one per scene, each as wide as
 * the scene is long. A clip's name shows only when it fits (hover for it
 * otherwise), so a video with many short scenes stays readable. Click or drag
 * anywhere to move the amber playhead.
 */
const ClipTrack: React.FC<{ comp: CompositionDef; lo: number; hi: number; frame: number; seek: (f: number) => void; current?: Marker }> = ({ comp, lo, hi, frame, seek, current }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPx(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const span = Math.max(1, hi - lo);
  const markers = comp.markers ?? [];
  const clips = markers
    .map((m, i) => ({ m, n: i + 1, from: Math.max(lo, m.frame), to: Math.min(hi, markers[i + 1]?.frame ?? comp.durationInFrames) }))
    .filter((c) => c.to > c.from);
  if (!clips.length) clips.push({ m: { frame: lo, label: "" }, n: 0, from: lo, to: hi });
  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    seek(lo + ((clientX - r.left) / r.width) * span);
  };
  const head = ((frame - lo) / Math.max(1, span - 1)) * 100;
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Position in the video"
      aria-valuemin={lo}
      aria-valuemax={hi - 1}
      aria-valuenow={frame}
      aria-valuetext={`${fmt(frame - lo, comp.fps)}${current ? `, ${current.label}` : ""}`}
      className="studio-track"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        at(e.clientX);
      }}
      onPointerMove={(e) => e.buttons === 1 && at(e.clientX)}
    >
      {clips.map((c, i) => {
        const w = ((c.to - c.from) / span) * px;
        const on = c.m === current;
        return (
          <div
            key={c.m.frame}
            title={c.n ? `${c.n}. ${c.m.label} - ${fmt(c.to - c.from, comp.fps)}` : undefined}
            className={`studio-clip${on ? " on" : ""}${i % 2 ? " odd" : ""}`}
            style={{ left: `${((c.from - lo) / span) * 100}%`, width: `${((c.to - c.from) / span) * 100}%` }}
          >
            {w >= 30 && c.n > 0 && (
              <>
                <span className="studio-clip-n">{c.n}</span>
                {w >= 56 && <span className="studio-clip-name">{c.m.label}</span>}
              </>
            )}
          </div>
        );
      })}
      <div className="studio-played" style={{ width: `${head}%` }} />
      <div className="studio-head" style={{ left: `${head}%` }} />
    </div>
  );
};

const STUDIO_CSS = `
  body { margin: 0; }
  .studio-play { width: 38px; height: 38px; border-radius: 99px; border: none; background: ${UI.accent}; color: white; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .studio-play:hover { background: ${UI.accentDeep}; }
  .studio-play:focus-visible, .studio-track:focus-visible { outline: 2px solid ${UI.accent}; outline-offset: 2px; }
  .studio-track { position: relative; height: 40px; border-radius: 8px; overflow: hidden; background: ${UI.night}; cursor: pointer; touch-action: none; user-select: none; }
  .studio-clip { position: absolute; top: 0; bottom: 0; background: ${UI.nightRaised}; border-left: 1px solid ${UI.night}; display: flex; align-items: center; gap: 5px; padding: 0 7px; overflow: hidden; color: ${UI.nightMuted}; font: 500 12px/1 ${UI.display}; white-space: nowrap; }
  .studio-clip.odd { background: #1B375A; }
  .studio-clip:hover { background: #24466F; color: ${UI.nightInk}; }
  .studio-clip.on { background: ${UI.accentDeep}; color: white; }
  .studio-clip-n { font-weight: 700; opacity: .75; font-variant-numeric: tabular-nums; }
  .studio-clip-name { overflow: hidden; text-overflow: ellipsis; }
  .studio-played { position: absolute; left: 0; top: 0; height: 3px; background: ${UI.amber}; pointer-events: none; }
  .studio-head { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: ${UI.amber}; box-shadow: 0 0 0 1px rgba(14,30,51,.5); pointer-events: none; }
  .studio-head::before { content: ""; position: absolute; top: 0; left: -4px; border: 5px solid transparent; border-top-color: ${UI.amber}; }
`;

/** The studio's list of videos: folders first (click to open or close), then loose videos. */
const VideoList: React.FC<{ node: FolderNode<CompositionDef>; current: CompositionDef; depth: number }> = ({ node, current, depth }) => {
  const [closed, setClosed] = useState(closedFolders);
  const toggle = (path: string) => {
    const next = new Set(closedFolders());
    if (next.has(path)) next.delete(path);
    else next.add(path);
    saveClosedFolders(next);
    setClosed(next);
  };
  const pad = 16 + depth * 14;
  return (
    <>
      {node.folders.map((f) => {
        // The folder of the open video never starts closed.
        const open = !closed.has(f.path) || (current.folder ?? "").startsWith(f.path);
        return (
          <div key={f.path}>
            <button
              onClick={() => toggle(f.path)}
              aria-expanded={open}
              style={{ display: "flex", width: "100%", gap: 6, alignItems: "center", padding: `7px 16px 7px ${pad}px`, border: "none", background: "transparent", cursor: "pointer", font: `600 14px ${UI.font}`, color: UI.ink, textAlign: "left" }}
            >
              <span style={{ width: 12, color: UI.muted }}>{open ? "▾" : "▸"}</span>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
              <span style={{ color: UI.muted, fontWeight: 400, fontSize: 13 }}>{f.count}</span>
            </button>
            {open && <VideoList node={f} current={current} depth={depth + 1} />}
          </div>
        );
      })}
      {node.items.map((c) => (
        <a
          key={c.id}
          href={`?id=${c.id}`}
          style={{
            display: "block",
            padding: `8px 16px 8px ${pad + (depth ? 18 : 0)}px`,
            font: `${c.id === current.id ? 600 : 400} 14px ${UI.font}`,
            color: c.id === current.id ? UI.accent : UI.ink,
            background: c.id === current.id ? UI.accentSoft : "transparent",
            textDecoration: "none",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ float: "right", color: UI.muted, fontSize: 13, marginLeft: 8 }}>{c.durationInFrames > 1 ? fmt(c.durationInFrames, c.fps) : "still"}</span>
          {c.id}
        </a>
      ))}
    </>
  );
};

export const Studio: React.FC<{ compositions: CompositionDef[] }> = ({ compositions }) => {
  const params = new URLSearchParams(location.search);
  const comp = compositions.find((c) => c.id === params.get("id")) ?? compositions[0];
  const embed = params.get("embed") === "1";
  const scene = params.get("scene");
  const [lo, hi] = rangeOf(comp, scene);
  const one = scene !== null && (lo > 0 || hi < comp.durationInFrames);
  const clampFrame = (_c: CompositionDef, f: number) => Math.max(lo, Math.min(hi - 1, Math.round(f)));
  const [frame, setFrame] = useState(() => clampFrame(comp, Number(params.get("frame") ?? lo)));
  const [playing, setPlaying] = useState(false);
  const [scale, setScale] = useState(0.5);
  const stageBox = useRef<HTMLDivElement>(null);

  // Fit the stage into the space available.
  useEffect(() => {
    const box = stageBox.current;
    if (!box) return;
    const fit = () => setScale(Math.min(box.clientWidth / comp.width, box.clientHeight / comp.height));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [comp]);

  // Keep the place across reloads.
  useEffect(() => {
    if (playing) return;
    const p = new URLSearchParams({ id: comp.id, frame: String(frame), ...(embed ? { embed: "1" } : {}), ...(scene ? { scene } : {}) });
    history.replaceState(null, "", `?${p}`);
  }, [comp, frame, playing]);

  // Playback, in real time.
  useEffect(() => {
    if (!playing) return;
    const startFrame = frame >= hi - 1 ? lo : frame;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const f = startFrame + Math.floor(((performance.now() - t0) / 1000) * comp.fps);
      if (f >= hi - 1) {
        setFrame(hi - 1);
        setPlaying(false);
        return;
      }
      setFrame(f);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, comp]);

  const seek = useCallback(
    (f: number) => {
      setPlaying(false);
      setFrame(clampFrame(comp, f));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [comp, lo, hi],
  );

  useEffect(() => {
    const markers = one ? [] : (comp.markers ?? []);
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== "range") return;
      const step = e.shiftKey ? comp.fps : 1;
      if (e.key === " ") setPlaying((p) => !p);
      else if (e.key === "ArrowRight") seek(frame + step);
      else if (e.key === "ArrowLeft") seek(frame - step);
      else if (e.key === "Home") seek(lo);
      else if (e.key === "End") seek(hi - 1);
      else if (e.key === "PageDown") seek(markers.find((m) => m.frame > frame)?.frame ?? hi - 1);
      else if (e.key === "PageUp") seek([...markers].reverse().find((m) => m.frame < frame)?.frame ?? lo);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [comp, frame, seek, lo, hi, one]);

  const current = [...(comp.markers ?? [])].reverse().find((m) => m.frame <= frame);

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", fontFamily: UI.font, background: embed ? UI.card : UI.bg, color: UI.ink }}>
      <style>{STUDIO_CSS}</style>
      {!embed && <nav style={{ width: 240, background: UI.card, borderRight: `1px solid ${UI.line}`, padding: "16px 0", overflowY: "auto", flexShrink: 0 }}>
        <a href={`/app#/v/${comp.id}/video`} style={{ display: "block", padding: "0 16px 14px", font: `600 14px ${UI.font}`, color: UI.accent, textDecoration: "none" }}>
          ← Dashboard
        </a>
        <div style={{ font: `700 20px ${UI.display}`, color: UI.night, padding: "0 16px 10px" }}>Studio</div>
        <VideoList node={folderTree(compositions, (c) => c.folder)} current={comp} depth={0} />
      </nav>}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, padding: embed ? "2px 2px 4px" : 16, gap: 12 }}>
        <div ref={stageBox} style={{ flex: 1, position: "relative", minHeight: 0 }}>
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: comp.width,
              height: comp.height,
              transform: `translate(-50%, -50%) scale(${scale})`,
              boxShadow: "0 2px 16px rgba(0,0,0,0.12)",
            }}
          >
            <ErrorBoundary resetKey={`${comp.id}:${frame}`}>
              <CompositionView comp={comp} frame={frame} playing={playing} mode="studio" />
            </ErrorBoundary>
          </div>
        </div>
        {comp.durationInFrames > 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <button className="studio-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause (Space)" : "Play (Space)"}>
                <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden>
                  {playing ? (
                    <path d="M3 2h3v10H3zM8 2h3v10H8z" fill="currentColor" />
                  ) : (
                    <path d="M3.5 1.5 L12 7 L3.5 12.5 Z" fill="currentColor" />
                  )}
                </svg>
              </button>
              <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 14, whiteSpace: "nowrap" }}>
                {fmt(frame - lo, comp.fps)} <span style={{ color: UI.muted }}>/ {fmt(hi - lo, comp.fps)}</span>
                {!embed && <span style={{ color: UI.muted }}>{"  "}frame {frame} of {comp.durationInFrames}</span>}
              </span>
              {current && (
                <span style={{ marginLeft: "auto", minWidth: 0, display: "flex", gap: 8, alignItems: "baseline", fontSize: 14 }}>
                  {!one && (
                    <span style={{ color: UI.muted, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                      Scene {(comp.markers ?? []).indexOf(current) + 1} of {(comp.markers ?? []).length}
                    </span>
                  )}
                  <b style={{ font: `600 15px ${UI.display}`, color: UI.accent, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{current.label}</b>
                </span>
              )}
            </div>
            <ClipTrack comp={comp} lo={lo} hi={hi} frame={frame} seek={seek} current={current} />
          </div>
        )}
      </main>
    </div>
  );
};
