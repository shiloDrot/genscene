// Entry point of index.html.
//   /                      the studio: pick a video, scrub, play with sound
//   /?render=<id>          one composition, full size, driven frame by frame
//                          by the renderer (scripts/lib/engine.mjs)
import React, { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { COMPOSITIONS } from "../Root";
import { CompositionView, getAudioPlacements, waitForAssets } from "./core";
import { Studio } from "./Studio";

declare global {
  interface Window {
    __engine?: {
      ready: boolean;
      error?: string;
      comp?: { id: string; width: number; height: number; fps: number; durationInFrames: number };
      setFrame?: (frame: number) => Promise<void>;
      audio?: () => ReturnType<typeof getAudioPlacements>;
    };
  }
}

/** Loads every @font-face declared (Inter, JetBrains Mono), so the first frame already has them. */
const loadFonts = () => Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));

const params = new URLSearchParams(location.search);
const renderId = params.get("render");
const el = document.getElementById("root")!;

if (renderId) {
  window.__engine = { ready: false };
  const fail = (e: unknown) => {
    window.__engine!.error = e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e);
  };
  window.addEventListener("error", (e) => fail(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => fail(e.reason));
  const comp = COMPOSITIONS.find((c) => c.id === renderId);
  if (!comp) {
    fail(`no composition "${renderId}" - ids: ${COMPOSITIONS.map((c) => c.id).join(", ")}`);
  } else {
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    let setFrame: (n: number) => void = () => {};
    const Host: React.FC = () => {
      const [frame, set] = useState(0);
      setFrame = set;
      return <CompositionView comp={comp} frame={frame} mode="render" />;
    };
    const root = createRoot(el);
    loadFonts().then(async () => {
      try {
        flushSync(() => root.render(<Host />));
        await waitForAssets();
        Object.assign(window.__engine!, {
          comp: { id: comp.id, width: comp.width, height: comp.height, fps: comp.fps, durationInFrames: comp.durationInFrames },
          setFrame: async (n: number) => {
            flushSync(() => setFrame(n));
            await waitForAssets();
          },
          audio: getAudioPlacements,
          ready: true,
        });
      } catch (e) {
        fail(e);
      }
    });
  }
} else {
  loadFonts();
  createRoot(el).render(<Studio compositions={COMPOSITIONS} />);
}
