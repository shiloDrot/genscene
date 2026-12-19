import React from "react";
import type { CompositionDef } from "./engine";
import { HowACacheWorks } from "./how-a-cache-works/Cache";
import cacheDurations from "./how-a-cache-works/durations.json";
import cacheScript from "./how-a-cache-works/voiceover.json";
import { HebrewHello } from "./hebrew-hello/HebrewHello";
import hebrewDurations from "./hebrew-hello/durations.json";
import hebrewScript from "./hebrew-hello/voiceover.json";
import { IconGallery } from "./icon-gallery/IconGallery";
import { ReadingAnError } from "./reading-an-error/ReadingAnError";
import errorDurations from "./reading-an-error/durations.json";
import errorScript from "./reading-an-error/voiceover.json";
import { Durations, sceneMarkers, totalFrames, VoiceoverScript } from "./shared/ExplainerVideo";
import { FPS, HEIGHT, WIDTH } from "./shared/theme";
import { SiteTour } from "./site-tour/SiteTour";
import tourDurations from "./site-tour/durations.json";
import tourScript from "./site-tour/voiceover.json";
import { GettingStarted } from "./getting-started/GettingStarted";
import startDurations from "./getting-started/durations.json";
import startScript from "./getting-started/voiceover.json";
import { EditingByHand } from "./editing-by-hand/EditingByHand";
import editingDurations from "./editing-by-hand/durations.json";
import editingScript from "./editing-by-hand/voiceover.json";
import { HowToCalculateFraction } from "./how-to-calculate-fraction/HowToCalculateFraction";
import howToCalculateFractionDurations from "./how-to-calculate-fraction/durations.json";
import howToCalculateFractionScript from "./how-to-calculate-fraction/voiceover.json";
import { BuildingAScene } from "./building-a-scene/BuildingAScene";
import buildingDurations from "./building-a-scene/durations.json";
import buildingScript from "./building-a-scene/voiceover.json";

// The example videos. `id` must match the folder under src/ and the "id" in
// its voiceover.json - the voice, capture, shots and publish scripts find
// files by that name.
const EXAMPLES: { id: string; component: React.FC; script: VoiceoverScript; durations: Durations }[] = [
  { id: "how-a-cache-works", component: HowACacheWorks, script: cacheScript, durations: cacheDurations },
  { id: "site-tour", component: SiteTour, script: tourScript, durations: tourDurations },
  { id: "reading-an-error", component: ReadingAnError, script: errorScript, durations: errorDurations },
  { id: "getting-started", component: GettingStarted, script: startScript, durations: startDurations },
  { id: "editing-by-hand", component: EditingByHand, script: editingScript, durations: editingDurations },
  { id: "how-to-calculate-fraction", component: HowToCalculateFraction, script: howToCalculateFractionScript, durations: howToCalculateFractionDurations },
  { id: "building-a-scene", component: BuildingAScene, script: buildingScript, durations: buildingDurations },
  { id: "hebrew-hello", component: HebrewHello, script: hebrewScript, durations: hebrewDurations },
];

// Your own videos: every videos/<id>/ (gitignored) with an index.tsx, whose
// default export is the video. An index.tsx may also export `stills`, more
// one-frame compositions (thumbnails); a folder with only stills needs no
// voiceover.json.
type Own = { default?: React.FC; stills?: { id: string; component: React.FC }[] };
const ownModules = import.meta.glob<Own>("../videos/*/index.tsx", { eager: true });
const ownScripts = import.meta.glob<VoiceoverScript>("../videos/*/voiceover.json", { eager: true, import: "default" });
const ownDurations = import.meta.glob<Durations>("../videos/*/durations.json", { eager: true, import: "default" });
const folderOf = (file: string) => file.split("/").at(-2)!;
const OWN = Object.entries(ownModules).flatMap(([file, mod]) => {
  const dir = file.slice(0, file.lastIndexOf("/"));
  const script = ownScripts[`${dir}/voiceover.json`];
  return mod.default && script ? [{ id: folderOf(file), component: mod.default, script, durations: ownDurations[`${dir}/durations.json`] ?? {} }] : [];
});
const STILLS = Object.values(ownModules).flatMap((mod) => mod.stills ?? []);
const VIDEOS = [...OWN, ...EXAMPLES];

// Where a video comes in videos/order.json (set in the dashboard by dragging,
// or with the arrows); videos not in it follow: yours, then the examples.
const orderFile = import.meta.glob<string[]>("../videos/order.json", { eager: true, import: "default" });
const ordered: string[] = Object.values(orderFile)[0] ?? [];
const place = (id: string) => (ordered.includes(id) ? ordered.indexOf(id) : ordered.length);

// Everything the studio lists and `npm run publish` / `npm run still` can render.
export const COMPOSITIONS: CompositionDef[] = [
  ...[...VIDEOS].sort((a, b) => place(a.id) - place(b.id)).map(({ id, component, script, durations }) => ({
    id,
    folder: script.folder,
    component,
    durationInFrames: totalFrames(script, durations),
    fps: FPS,
    width: WIDTH,
    height: HEIGHT,
    markers: sceneMarkers(script, durations),
  })),
  { id: "icon-gallery", folder: "Stills", component: IconGallery, durationInFrames: 1, fps: FPS, width: WIDTH, height: HEIGHT },
  ...STILLS.map(({ id, component }) => ({ id, folder: "Stills", component, durationInFrames: 1, fps: FPS, width: WIDTH, height: HEIGHT })),
];
