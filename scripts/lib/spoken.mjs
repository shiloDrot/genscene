// The words a scene's voice reads.
//
// A scene's "say" wins (the whole sentence, respelled). Otherwise, in a Hebrew
// video, every word in the shared list (scripts/lib/he-sounds.json) and in the
// video's own "sounds" is replaced by its exact sounds, wherever it appears:
//
//   "sounds": { "רינדור": "ʁindˈuʁ", "ורינדור": "veʁindˈuʁ" }
//
// The video's "sounds" wins over the shared list; "" there turns a shared word
// off for that video. Unlike "say", both survive edits to a scene's text (the
// dashboard drops a "say" left untouched while its text changed). A key matches whole words only,
// with no Hebrew letter right before or after it, so list each prefixed form
// (רינדור, ורינדור, ברינדור).

import fs from "node:fs";

const LETTER = "\u05D0-\u05EA";
const SHARED = JSON.parse(fs.readFileSync(new URL("./he-sounds.json", import.meta.url), "utf8")).words;
/** The shared list (scripts/lib/he-sounds.json): word -> sounds (IPA). */
export const sharedSounds = SHARED;

/** @param {{ text: string, say?: string }} scene @param {{ lang?: string, sounds?: Record<string, string> }} video */
export function spokenText(scene, video) {
  if (scene.say) return scene.say;
  if (video?.lang !== "he") return scene.text;
  const sounds = { ...SHARED, ...(video.sounds ?? {}) };
  let text = scene.text;
  // Longest first, so a multi-word key wins over one of its words.
  for (const word of Object.keys(sounds).sort((a, b) => b.length - a.length)) {
    if (!sounds[word]) continue;
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`(?<![${LETTER}])${escaped}(?![${LETTER}])`, "g"), `[[${sounds[word]}]]`);
  }
  return text;
}
