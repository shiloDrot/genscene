// Still images taken from a video, for a written guide, a blog post or docs
// that should always match what the video shows:
//
//   node scripts/shots.mjs <video-id>
//
// Reads videos/<id>/shots.json - a list of moments, each found by a phrase of a
// scene's narration, so re-voicing or re-timing the video moves the shots
// with it:
//
//   [
//     { "name": "01-search", "scene": "search", "phrase": "Only the matching", "after": 20 },
//     ...
//   ]
//
// `after` is frames past the moment the phrase is spoken (default 15), to let
// an animation land. Writes dist/<id>/shots/<name>.jpg, cropped to the stage
// (the caption band is left out) and scaled to 1440 px wide. Pass --captions
// to keep the captions in.
import fs from "node:fs";
import path from "node:path";
import { openEngine, root } from "./lib/engine.mjs";
import { HEIGHT, loadTimeline, phraseFrame, STAGE_HEIGHT, WIDTH } from "./lib/timing.mjs";
import { videoDir } from "./lib/paths.mjs";

const id = process.argv[2];
const keepCaptions = process.argv.includes("--captions");
if (!id || id.startsWith("--")) {
  console.error("usage: node scripts/shots.mjs <video-id> [--captions]");
  process.exit(1);
}
const out = path.join(root, "dist", id, "shots");
fs.mkdirSync(out, { recursive: true });

const timeline = loadTimeline(id);
const shots = JSON.parse(fs.readFileSync(path.join(videoDir(id), "shots.json"), "utf8"));
const frameAt = ({ scene, phrase, after = 15 }) => phraseFrame(timeline, scene, phrase, after);

// 1440 px wide; the stage only (captions cut off) unless --captions.
const engine = await openEngine();
try {
  for (const shot of shots) {
    const frame = frameAt(shot);
    await engine.renderStill(id, frame, path.join(out, `${shot.name}.jpg`), {
      scale: 1440 / WIDTH,
      clip: keepCaptions ? { x: 0, y: 0, width: WIDTH, height: HEIGHT } : { x: 0, y: timeline.stageTop, width: WIDTH, height: STAGE_HEIGHT },
    });
    console.log(`dist/${id}/shots/${shot.name}.jpg  (frame ${frame})`);
  }
} finally {
  await engine.close();
}
