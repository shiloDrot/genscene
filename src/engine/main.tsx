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
      comp?: { id: string; width: number; height: number; fps: number; durationInFrames: number; markers?: { frame: number; label: string }[] };
      setFrame?: (frame: number) => Promise<void>;
      fingerprints?: (from: number, to: number) => Promise<string[]>;
      styles?: () => Promise<string>;
      audio?: () => ReturnType<typeof getAudioPlacements>;
    };
  }
}

/** Loads every @font-face declared (Inter, JetBrains Mono), so the first frame already has them. */
const loadFonts = () => Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));

/** First 128 bits of the SHA-256 of `data`, as hex. */
const sha = async (data: string | ArrayBuffer) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...d.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

// Files a frame shows: <img src>, SVG <image href>, CSS url(...). A frame's
// fingerprint covers their bytes, so a recaptured screenshot under the same
// name counts as a change.
const ASSET_URL = /\s(?:src|href)="([^"#][^"]*)"|url\((?:&quot;|["'])?([^"')&]+)/g;
const assetHashes = new Map<string, Promise<string>>();
const assetHash = (raw: string) => {
  const url = new URL(raw.replaceAll("&amp;", "&"), location.href);
  if (url.origin !== location.origin) return Promise.resolve(raw); // data: or another site: the URL itself
  const key = url.href;
  if (!assetHashes.has(key)) {
    assetHashes.set(key, fetch(key).then((r) => (r.ok ? r.arrayBuffer().then(sha) : `missing ${key}`)));
  }
  return assetHashes.get(key)!;
};

/**
 * What a frame shows, as a hash: its HTML plus the files it uses. Two frames
 * with the same fingerprint look the same - the renderer encodes such a run
 * once, and reuses a whole scene's chunk from an earlier render when every
 * fingerprint in it matches.
 */
const fingerprint = async (root: HTMLElement) => {
  const html = root.innerHTML;
  const urls = new Set<string>();
  for (const m of html.matchAll(ASSET_URL)) urls.add(m[1] ?? m[2]);
  const files = await Promise.all([...urls].sort().map(assetHash));
  return sha(html + "\n" + files.join("\n"));
};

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
          comp: { id: comp.id, width: comp.width, height: comp.height, fps: comp.fps, durationInFrames: comp.durationInFrames, markers: comp.markers },
          setFrame: async (n: number) => {
            flushSync(() => setFrame(n));
            await waitForAssets();
          },
          fingerprints: async (from: number, to: number) => {
            const out: string[] = [];
            for (let n = from; n < to; n++) {
              flushSync(() => setFrame(n));
              await waitForAssets();
              out.push(await fingerprint(el));
            }
            return out;
          },
          // The page's CSS (fonts, global rules): part of every chunk's key.
          styles: () =>
            sha(
              [...document.styleSheets]
                .map((s) => {
                  try {
                    return [...s.cssRules].map((r) => r.cssText).join("\n");
                  } catch {
                    return s.href ?? "";
                  }
                })
                .join("\n"),
            ),
          audio: getAudioPlacements,
          ready: true,
        });
      } catch (e) {
        fail(e);
      }
    });
  }
} else {
  import("../app/fonts"); // the studio's own fonts - never on the render page
  loadFonts();
  createRoot(el).render(<Studio compositions={COMPOSITIONS} />);
}
