// The video engine's runtime: what scenes import to know the current frame and
// to place things in time. Part of this repo, MIT licensed.
//
// It is deliberately small. A video is a React component; the engine renders
// it at one frame at a time - in the studio (src/engine/Studio.tsx) while you
// scrub, and in headless Chrome (scripts/lib/engine.mjs) to make the MP4.
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";

export type Mode = "studio" | "render";

type Timeline = {
  /** Frame relative to the innermost <Sequence>. */
  frame: number;
  /** Absolute frame at which the innermost <Sequence> starts. */
  from: number;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  playing: boolean;
  mode: Mode;
};

const TimelineContext = createContext<Timeline | null>(null);

const useTimeline = () => {
  const t = useContext(TimelineContext);
  if (!t) throw new Error("useCurrentFrame() and friends only work inside a composition");
  return t;
};

/** The current frame, counted from the start of the enclosing <Sequence> (or the video). */
export const useCurrentFrame = () => useTimeline().frame;

export const useVideoConfig = () => {
  const { fps, width, height, durationInFrames } = useTimeline();
  return { fps, width, height, durationInFrames };
};

/** One video (or still) the studio can show and the renderer can render. */
export type CompositionDef = {
  id: string;
  component: React.FC;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  /** Where the studio lists it ("Series/Part"; "/" nests). Unset: at the top level. */
  folder?: string;
  /** Named points on the timeline, shown under the studio's scrub bar (e.g. scene starts). */
  markers?: { frame: number; label: string }[];
};

/** Renders a composition at `frame`. Used by the studio and the renderer. */
export const CompositionView: React.FC<{ comp: CompositionDef; frame: number; playing?: boolean; mode: Mode }> = ({
  comp,
  frame,
  playing = false,
  mode,
}) => {
  const Component = comp.component;
  return (
    <TimelineContext.Provider
      value={{
        frame,
        from: 0,
        fps: comp.fps,
        width: comp.width,
        height: comp.height,
        durationInFrames: comp.durationInFrames,
        playing,
        mode,
      }}
    >
      <div style={{ position: "relative", width: comp.width, height: comp.height, overflow: "hidden" }}>
        <Component />
      </div>
    </TimelineContext.Provider>
  );
};

// ---- Layout ------------------------------------------------------------------

/** A full-size, absolutely positioned flex column. */
export const AbsoluteFill: React.FC<React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }> = ({
  style,
  ...rest
}) => (
  <div
    {...rest}
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      ...style,
    }}
  />
);

// ---- Time --------------------------------------------------------------------

type SequenceProps = {
  /** Absolute frame (within the parent) at which the children start. */
  from?: number;
  /** How many frames the children are shown for. Default: until the end. */
  durationInFrames?: number;
  /** Label, for reading code; not shown. */
  name?: string;
  /** "absolute-fill" (default) wraps the children in an AbsoluteFill. */
  layout?: "absolute-fill" | "none";
  children?: React.ReactNode;
};

/** Shows its children from `from` for `durationInFrames`; inside, useCurrentFrame() counts from 0. */
export const Sequence: React.FC<SequenceProps> = ({ from = 0, durationInFrames = Infinity, layout = "absolute-fill", children }) => {
  const t = useTimeline();
  const local = t.frame - from;
  if (local < 0 || local >= durationInFrames) return null;
  const inner = <TimelineContext.Provider value={{ ...t, frame: local, from: t.from + from }}>{children}</TimelineContext.Provider>;
  return layout === "none" ? inner : <AbsoluteFill>{inner}</AbsoluteFill>;
};

type SeriesSequenceProps = { durationInFrames: number; name?: string; children?: React.ReactNode };

const SeriesSequence: React.FC<SeriesSequenceProps> = () => {
  throw new Error("<Series.Sequence> must be a direct child of <Series>");
};

const SeriesRoot: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  let from = 0;
  const items = React.Children.toArray(children).map((child) => {
    if (!React.isValidElement<SeriesSequenceProps>(child) || child.type !== SeriesSequence) {
      throw new Error("<Series> only takes <Series.Sequence> children");
    }
    const { durationInFrames, name, children: inner } = child.props;
    const el = (
      <Sequence key={child.key} from={from} durationInFrames={durationInFrames} name={name}>
        {inner}
      </Sequence>
    );
    from += durationInFrames;
    return el;
  });
  return <>{items}</>;
};

/** Shows its children stuck at `frame` (counted like the enclosing Sequence's), e.g. a still from a video drawn inside another. */
export const Freeze: React.FC<{ frame: number; children?: React.ReactNode }> = ({ frame, children }) => {
  const t = useTimeline();
  return <TimelineContext.Provider value={{ ...t, frame }}>{children}</TimelineContext.Provider>;
};

/** Plays its <Series.Sequence> children one after another. */
export const Series = Object.assign(SeriesRoot, { Sequence: SeriesSequence });

// ---- Animation maths ---------------------------------------------------------

type Extrapolate = "clamp" | "extend" | "identity";

/** Maps `input` from `inputRange` to `outputRange` (piecewise linear, optionally eased). */
export function interpolate(
  input: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  opts: { easing?: (t: number) => number; extrapolateLeft?: Extrapolate; extrapolateRight?: Extrapolate } = {},
): number {
  if (inputRange.length !== outputRange.length || inputRange.length < 2) {
    throw new Error("interpolate(): inputRange and outputRange need the same length, at least 2");
  }
  for (let i = 1; i < inputRange.length; i++) {
    if (!(inputRange[i] > inputRange[i - 1])) throw new Error("interpolate(): inputRange must be strictly increasing");
  }
  let i = 1;
  while (i < inputRange.length - 1 && input > inputRange[i]) i++;
  const a = inputRange[i - 1];
  const b = inputRange[i];
  let t = (input - a) / (b - a);
  if (t < 0) {
    const mode = opts.extrapolateLeft ?? "extend";
    if (mode === "identity") return input;
    if (mode === "clamp") t = 0;
  }
  if (t > 1) {
    const mode = opts.extrapolateRight ?? "extend";
    if (mode === "identity") return input;
    if (mode === "clamp") t = 1;
  }
  const e = opts.easing ? opts.easing(t) : t;
  return outputRange[i - 1] + (outputRange[i] - outputRange[i - 1]) * e;
}

/** A CSS-style cubic-bezier easing curve. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  const solveT = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-7) return t;
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 60 && hi - lo > 1e-7; i++) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : sampleY(solveT(x)));
}

export const Easing = {
  linear: (t: number) => t,
  bezier: cubicBezier,
  ease: cubicBezier(0.25, 0.1, 0.25, 1),
  in: cubicBezier(0.42, 0, 1, 1),
  out: cubicBezier(0, 0, 0.58, 1),
  inOut: cubicBezier(0.42, 0, 0.58, 1),
};

/**
 * A damped spring from `from` to `to`, `frame` frames after it starts.
 * Underdamped springs (damping below 2 * sqrt(stiffness * mass)) overshoot and
 * settle; anything more damped is treated as critically damped - no overshoot.
 */
export function spring({
  frame,
  fps,
  config = {},
  from = 0,
  to = 1,
}: {
  frame: number;
  fps: number;
  config?: { damping?: number; mass?: number; stiffness?: number; overshootClamping?: boolean };
  from?: number;
  to?: number;
}): number {
  const { damping = 10, mass = 1, stiffness = 100, overshootClamping = false } = config;
  const t = Math.max(0, frame) / fps;
  const x0 = to - from;
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const w0 = Math.sqrt(stiffness / mass);
  let offset: number;
  if (zeta < 1) {
    const w1 = w0 * Math.sqrt(1 - zeta * zeta);
    offset = Math.exp(-zeta * w0 * t) * ((Math.sin(w1 * t) * zeta * w0 * x0) / w1 + x0 * Math.cos(w1 * t));
  } else {
    offset = Math.exp(-w0 * t) * (x0 + w0 * x0 * t);
  }
  const value = to - offset;
  if (overshootClamping) return to >= from ? Math.min(value, to) : Math.max(value, to);
  return value;
}

// ---- Assets ------------------------------------------------------------------

/** URL of a file under public/. */
export const staticFile = (p: string) => "/" + p.replace(/^\/+/, "");

/** Images still loading, with their src (for the timeout message). */
const pending = new Map<Promise<void>, string>();

/** How long one frame may wait for its images and fonts before the render fails. */
const ASSET_TIMEOUT_MS = 30_000;

/**
 * Resolves once every <Img> on screen has loaded and every font is ready.
 * Rejects after ASSET_TIMEOUT_MS, naming what is still loading, so a render
 * fails instead of hanging.
 */
export async function waitForAssets() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const what = [...pending.values()];
      reject(new Error(`assets still loading after ${ASSET_TIMEOUT_MS / 1000} s: ${what.length ? what.join(", ") : "fonts"}`));
    }, ASSET_TIMEOUT_MS);
  });
  const ready = (async () => {
    // Reading layout makes the browser start loading any font the frame uses.
    void document.body.offsetHeight;
    while (pending.size) await Promise.all([...pending.keys()]);
    await document.fonts.ready;
  })();
  try {
    await Promise.race([ready, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Holds the render until continueRender(handle): for a component that has to
 * measure its own layout (after fonts load) before its frames are right.
 * The release waits a moment more so React can draw the measured state.
 */
const holds = new Map<number, () => void>();
let nextHold = 0;
export const delayRender = (label = "delayRender") => {
  const handle = nextHold++;
  const p = new Promise<void>((resolve) => holds.set(handle, () => setTimeout(resolve, 50)));
  pending.set(p, label);
  p.then(() => pending.delete(p));
  return handle;
};
export const continueRender = (handle: number) => {
  holds.get(handle)?.();
  holds.delete(handle);
};

/** An <img> the renderer waits for, so a frame is never captured half-loaded. */
export const Img: React.FC<React.ImgHTMLAttributes<HTMLImageElement>> = (props) => {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const img = ref.current;
    if (!img) return;
    if (img.complete) {
      // Already done: loaded, or already failed (its "error" event has fired, so don't wait for it).
      if (img.naturalWidth === 0 && props.src) console.error(`image failed to load: ${props.src}`);
      return;
    }
    const p = new Promise<void>((resolve) => {
      img.addEventListener("load", () => img.decode().catch(() => {}).then(() => resolve()), { once: true });
      img.addEventListener(
        "error",
        () => {
          console.error(`image failed to load: ${props.src}`);
          resolve();
        },
        { once: true },
      );
    }).finally(() => pending.delete(p));
    pending.set(p, String(props.src));
  }, [props.src]);
  return <img ref={ref} {...props} />;
};

export type AudioPlacement = { src: string; startFrame: number };
const placements = new Map<string, AudioPlacement>();

/** Every <Audio> rendered so far, with the absolute frame it starts at. */
export const getAudioPlacements = () => [...placements.values()];

/**
 * Plays `src` from the start of the enclosing <Sequence>. In the studio it
 * plays along while you press play; when rendering, the renderer mixes it in.
 */
export const Audio: React.FC<{ src: string }> = ({ src }) => {
  const t = useTimeline();
  if (t.mode === "render") {
    placements.set(`${t.from}|${src}`, { src, startFrame: t.from });
    return null;
  }
  return <StudioAudio src={src} frame={t.frame} fps={t.fps} playing={t.playing} />;
};

const StudioAudio: React.FC<{ src: string; frame: number; fps: number; playing: boolean }> = ({ src, frame, fps, playing }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const a = new window.Audio(src);
    a.preload = "auto";
    ref.current = a;
    return () => {
      a.pause();
      a.removeAttribute("src");
      a.load();
      ref.current = null;
    };
  }, [src]);
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const time = frame / fps;
    if (!playing) {
      if (!a.paused) a.pause();
      return;
    }
    if (Number.isFinite(a.duration) && time >= a.duration) return;
    if (a.paused) {
      a.currentTime = time;
      a.play().catch(() => {});
    } else if (Math.abs(a.currentTime - time) > 0.25) {
      a.currentTime = time;
    }
  }, [frame, fps, playing]);
  return null;
};
