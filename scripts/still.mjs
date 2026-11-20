// One frame of a composition as an image:
//
//   node scripts/still.mjs <id> <out.png|out.jpg> [--frame 120] [--scale 0.5]
//   node scripts/still.mjs icon-gallery docs/images/icons.png
import { openEngine } from "./lib/engine.mjs";

const args = process.argv.slice(2);
const [id, out] = args;
if (!id || !out || id.startsWith("--")) {
  console.error("usage: node scripts/still.mjs <id> <out.png|out.jpg> [--frame N] [--scale S]");
  process.exit(1);
}
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : fallback;
};
const engine = await openEngine();
try {
  await engine.renderStill(id, flag("frame", 0), out, { scale: flag("scale", 1) });
  console.log(`wrote ${out}`);
} finally {
  await engine.close();
}
