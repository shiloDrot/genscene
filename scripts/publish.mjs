// Renders a finished video and its poster image into dist/:
//
//   node scripts/publish.mjs how-a-cache-works    -> dist/how-a-cache-works.mp4 + .jpg
//   node scripts/publish.mjs how-a-cache-works --hardware   # draft: GPU encoder, about 2x faster,
//                                                           # may leave a 1-pixel line at the bottom edge
//   node scripts/publish.mjs how-a-cache-works --fresh      # encode every scene again, ignoring
//                                                           # the ones kept from the last render
//
// Scenes that didn't change since the last render are reused from
// out/render-cache/<id>/, so a re-render after a small edit is quick.
//
// The poster is frame 75 (2.5 s in), once the opening banner is up - change
// POSTER_FRAME if your first scene settles later.
//
// Rendering runs in headless Chrome (see scripts/lib/engine.mjs); the video is
// encoded in the browser, so no ffmpeg is needed.
import path from "node:path";
import { openEngine, root } from "./lib/engine.mjs";

const POSTER_FRAME = 75;
const args = process.argv.slice(2);
const id = args[0];
if (!id || id.startsWith("--")) {
  console.error("usage: node scripts/publish.mjs <video-id> [--hardware] [--fresh] [--concurrency N]");
  process.exit(1);
}
const i = args.indexOf("--concurrency");
const concurrency = i >= 0 ? Number(args[i + 1]) : undefined;

const engine = await openEngine();
try {
  const t0 = Date.now();
  const { file } = await engine.renderVideo(id, path.join(root, "dist", `${id}.mp4`), {
    concurrency,
    hardware: args.includes("--hardware"),
    fresh: args.includes("--fresh"),
  });
  const poster = await engine.renderStill(id, POSTER_FRAME, path.join(root, "dist", `${id}.jpg`), { scale: 0.5 });
  console.log(`wrote ${path.relative(root, file)} and ${path.relative(root, poster)} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally {
  await engine.close();
}
