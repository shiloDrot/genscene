// Where a video's files live. Two places, same id rules:
//
// - Your own videos: videos/<id>/ (gitignored) - the component, voiceover.json,
//   durations.json, captures.json, shots.json, the Markdown script (script.md)
//   and the screenshots (videos/<id>/screens/). New videos go here.
// - The repo's example videos: src/<id>/, public/screens/<id>/, scripts/<id>.md.
//
// Either way the screenshots are served at /screens/<id>/ (vite.config.mjs) and
// the voice at /vo/<id>/ (public/vo/, gitignored), so scene code is the same.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const VIDEOS_DIR = path.join(root, "videos");
/** The order videos are listed in (the dashboard sets it): an array of ids. */
export const ORDER_FILE = path.join(VIDEOS_DIR, "order.json");

/** True for one of your own videos (videos/<id>/), false for an example in src/. */
export const isOwn = (id) => fs.existsSync(path.join(VIDEOS_DIR, id)) || !fs.existsSync(path.join(root, "src", id));
/** The folder with the video's component and JSON files. */
export const videoDir = (id) => (isOwn(id) ? path.join(VIDEOS_DIR, id) : path.join(root, "src", id));
/** The folder its screenshots are captured to. */
export const screensDir = (id) => (isOwn(id) ? path.join(VIDEOS_DIR, id, "screens") : path.join(root, "public", "screens", id));
/** Its Markdown script. */
export const scriptFile = (id) => (isOwn(id) ? path.join(VIDEOS_DIR, id, "script.md") : path.join(root, "scripts", `${id}.md`));
/** A path for messages: relative to the repo, with forward slashes. */
export const shown = (p) => path.relative(root, p).replace(/\\/g, "/");

/** Every video id (a folder with a voiceover.json), yours first, by name. */
export function videoIds() {
  const list = (dir) =>
    fs.existsSync(dir)
      ? fs
          .readdirSync(dir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, "voiceover.json")))
          .map((d) => d.name)
      : [];
  return [...new Set([...list(VIDEOS_DIR), ...list(path.join(root, "src"))])].sort();
}
