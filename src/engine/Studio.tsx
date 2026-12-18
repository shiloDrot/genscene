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
import { C, fontFamily } from "../shared/theme";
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
              style={{ display: "flex", width: "100%", gap: 6, alignItems: "center", padding: `7px 16px 7px ${pad}px`, border: "none", background: "transparent", cursor: "pointer", font: `600 14px ${fontFamily}`, color: C.ink, textAlign: "left" }}
            >
              <span style={{ width: 12, color: C.muted }}>{open ? "▾" : "▸"}</span>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
              <span style={{ color: C.muted, fontWeight: 400, fontSize: 13 }}>{f.count}</span>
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
            font: `${c.id === current.id ? 600 : 400} 15px ${fontFamily}`,
            color: c.id === current.id ? C.accent : C.ink,
            background: c.id === current.id ? C.accentSoft : "transparent",
            textDecoration: "none",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ float: "right", color: C.muted, fontSize: 13, marginLeft: 8 }}>{c.durationInFrames > 1 ? fmt(c.durationInFrames, c.fps) : "still"}</span>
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
  const button: React.CSSProperties = { font: `600 15px ${fontFamily}`, padding: "8px 14px", border: `1px solid ${C.line}`, borderRadius: 8, background: C.card, color: C.ink, cursor: "pointer" };

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily, background: C.bg, color: C.ink }}>
      {!embed && <nav style={{ width: 230, borderRight: `1px solid ${C.line}`, padding: "16px 0", overflowY: "auto", flexShrink: 0 }}>
        <a href={`/app#/v/${comp.id}/video`} style={{ display: "block", padding: "0 16px 14px", font: `600 14px ${fontFamily}`, color: C.accent, textDecoration: "none" }}>
          ← Dashboard
        </a>
        <div style={{ font: `700 13px ${fontFamily}`, color: C.muted, padding: "0 16px 8px", letterSpacing: 1 }}>STUDIO - VIDEOS</div>
        <VideoList node={folderTree(compositions, (c) => c.folder)} current={comp} depth={0} />
      </nav>}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, padding: embed ? 8 : 16, gap: embed ? 8 : 12 }}>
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
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button style={button} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause (Space)" : "Play (Space)"}>
                {playing ? "Pause" : "Play"}
              </button>
              <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 15 }}>
                {fmt(frame - lo, comp.fps)} / {fmt(hi - lo, comp.fps)}
                {!embed && (
                  <span style={{ color: C.muted }}>
                    {"  "}frame {frame} of {comp.durationInFrames}
                  </span>
                )}
              </span>
              {current && <span style={{ marginLeft: "auto", color: C.accent, fontWeight: 600, fontSize: 15 }}>{current.label}</span>}
            </div>
            <input
              type="range"
              min={lo}
              max={hi - 1}
              value={frame}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Position in the video"
              style={{ width: "100%", accentColor: C.accent }}
            />
            {!one && <div style={{ position: "relative", height: 22 }}>
              {(comp.markers ?? []).map((m) => (
                <button
                  key={m.frame}
                  title={`${m.label} - frame ${m.frame}`}
                  onClick={() => seek(m.frame)}
                  style={{
                    position: "absolute",
                    left: `${(m.frame / comp.durationInFrames) * 100}%`,
                    border: "none",
                    borderLeft: `2px solid ${m === current ? C.accent : C.line}`,
                    background: "none",
                    padding: "0 4px",
                    font: `400 12px ${fontFamily}`,
                    color: m === current ? C.accent : C.muted,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>}
          </div>
        )}
      </main>
    </div>
  );
};
