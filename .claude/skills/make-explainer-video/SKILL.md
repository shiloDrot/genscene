---
name: make-explainer-video
description: Build, voice and check a narrated explainer video in this repo - how to use a website or software, or a general educational explanation - made of animated icons, labels and shapes, captured website pages, and (when needed) drawn code/terminal/chat screens. Runs on the in-repo open-source engine + local Kokoro TTS; you write the text and code, the user's machine does the voice and the render. Use when the user wants a video made, changed visually, re-voiced, or re-rendered.
---

# Make an explainer video

## Who does what

You do the text work: the script, `captures.json`, the scene code, and
fixes. Everything heavy runs locally on the user's machine - the voice
(Kokoro), the screenshots (Playwright) and the render (headless Chrome).
Every command you need prints text: `voice`, `capture`, `typecheck`
and `check`. **Don't open images** (screenshots, stills, renders) - read
`out/screens/<id>/<name>.elements.txt` and `npm run check -- <id> --describe`
instead. Look at an image only if the user asks you to, or a problem can't
be found any other way - and say so first. The user watches the result in
`npm run studio` and runs the final render.

Read `docs/making-a-video.md` (procedure), `docs/style-guide.md` (visual
rules), and - if the video shows any software - `docs/screens.md`. Copy
patterns from the examples:

- `src/how-a-cache-works/`: a concept, with shapes and icons.
- `src/site-tour/`: captured website screenshots, cursor, callouts, zoom, cross-fade between states.
- `src/reading-an-error/`: chapters, a drawn terminal and editor, typing.

## 0. Script and screens first

No approved `videos/<id>/voiceover.json` yet -> use `write-explainer-script`
and get the user's OK on the wording. The video shows a website -> use
`capture-screens` to capture it.

## 1. Scaffold

- `videos/<id>/<Name>.tsx`, starting from the closest example.
- `videos/<id>/index.tsx`: `export { Name as default } from "./Name";` -
  `src/Root.tsx` finds every video by it. (`videos/` is gitignored; the
  examples in `src/` are listed in `VIDEOS` in `src/Root.tsx`.)
- Import `useCurrentFrame`, `Sequence`, `AbsoluteFill`, `Img`, `staticFile`
  etc. from `src/engine` (relative path, e.g. `"../../src/engine"`).

## 2. Voice

```bash
npm run voice -- <id>          # writes public/vo/<id>/*.wav + videos/<id>/durations.json
```

Report the total length. If it's far off the plan, cut words; don't speed
the voice past ~1.05. Never hand-edit `durations.json`.

Hebrew (`"lang": "he"`): the same command uses the Hebrew voice (Piper
Noa); it needs `npm run setup-hebrew` once. `--voice he_blue_<name>` uses a
BlueTTS voice instead (15 voices, reads numbers and English; set up with
`npm run setup-hebrew -- --blue`; the video's description must say the voice
is AI-generated). Build Hebrew scenes right to left - see `docs/hebrew.md`.

Checking and fixing the Hebrew reading:

- The voice prints each scene's `read as:` line (Hebrew letters with niqqud:
  כ is always "ch", כּ "k") and its `ipa:` line. Read **every** `read as`
  line, word by word, before building on the audio: the voice guesses the
  vowels of unpointed Hebrew and often picks the wrong word with the same
  letters (שרת "sharet", לשנייה "la-shniya", עגלו "iglu", רינדור "rindor").
- Niqqud in the text does nothing (BlueTTS strips it). Fix the sounds, in
  IPA: `ʃ` sh, `χ` ch, `ʁ` r, `j` y, `ʔ` glottal stop (א/ע), `ˈ` before the
  stressed vowel (`[[beʃnijˈa]]`). Copy the scene's `ipa:` and correct it.
- A word that is wrong wherever it appears and has one reading in these
  videos: add it to the shared list `scripts/lib/he-sounds.json`, which every
  Hebrew video reads. A key matches whole words only, so add **every
  prefixed form** the script uses, each with its own sounds: ו (ve-, or u-
  before ב/מ/פ and before two consonants: ופריים `ufʁˈejm`), ה (ha-),
  ב/ל/כ (be-/le-/ke-, but ba-/la-/ka- when it means "the": בַּיום),
  ש (ʃe-), מ (me-). Then re-voice the scenes it changes in every Hebrew video.
- A word for one video only: the video's `"sounds"` (same format; `""` turns
  a shared word off).
- A word whose reading depends on the sentence (לשרת "to serve" or "to the
  server", ביום be-yom/ba-yom, ומספר "and tells" or "and a number"): a
  scene `"say"` (the whole scene text, with `[[IPA]]` where needed), or
  rephrase. A `say` is dropped when the scene's text is edited; the lists
  are not.
- English words: fine after ב and ה; after ל the voice says "el", and `ו-`
  before English breaks - rephrase ("וגם X"). "מה-" before English is read
  "ma": `say` with `[[mehˈa]] cache`.
- Re-voice only what changed: `--only k1,k2`, with the video's own voice and
  speed (they are in `public/vo/<id>/voiced.json`), then `check` again.

## 3. Build scenes

One component per scene key, mapped in `<ExplainerVideo scenes={{...}} />`.
A key with no entry shows its words (a draft), so you can build scenes one
at a time; the dashboard counts a scene as having a picture once its key
is in the map.


- Time every entrance, click and callout off `beats(text, voFrames)` or
  `phraseAt(text, "phrase", voFrames)`. Never hard-code a frame for
  something tied to speech.
- Nothing appears before the narrator mentions it. One callout at a time.
- Chapter scenes: `() => <ChapterCard n={2} total={3} title="..." />`.
- Screens: keep the window in the same place across scenes and pass those
  scenes in `joined` so they cut instead of fading. Put screens and their
  overlays inside a `Camera`; use a negative-frame first shot to fill the
  stage with a narrow window. Captured pages: `placeCapture(meta, area)`
  and `.mark(name)` for every callout/cursor target - never guess
  coordinates on a screenshot.
- Only the palette in `C` (from `theme.ts`) around screens; red = bad, green =
  good, accent = focus. Text >= 28 px on stage, labels <= ~6 words. Stay
  inside `STAGE_HEIGHT`.
- Use the shared blocks and icons (`icon-gallery` composition lists them)
  before inventing new ones; add genuinely reusable pieces to `src/shared/`
  in the same style.

## 4. Check

```bash
npm run typecheck
npm run check -- <id>                          # layout problems, as text
npm run check -- <id> --scene <key> --describe # what is on screen at each sentence
```

`check` renders the video locally (nothing is encoded) a moment after each
sentence starts and at the end of each scene, and reports text past the
frame edge or into the caption band, text cut off by or too wide for its box, overlapping
labels, text covering an icon, a callout label covering what its ring points
at, text under 24 px, and render errors. Fix and re-run until it prints OK.

Then read `--describe` for each scene you built: for every sentence it lists
the visible texts, icons, images, callouts and the cursor with positions.
Confirm that what the sentence names is on screen at that moment, and that
nothing appears before it's mentioned. Add `--every 15` to also sample
between sentences. A part that breaks a rule on purpose goes in
`<div data-check="ignore">`.

`check` can't judge colours, what's inside a screenshot, or the sound. Tell
the user to watch it in `npm run studio` (Space plays, PageUp/PageDown jump
between scenes) and to tell you what to change.

## 5. Render

Give the user the command - it runs on their machine and there is nothing
in it for you to read:

```bash
npm run publish -- <id>        # -> dist/<id>.mp4 + dist/<id>.jpg
npm run shots -- <id>          # optional: stills for written docs (videos/<id>/shots.json)
```

Run it yourself only if they ask. Rendering takes about 2-3x the video's
length; `--hardware` is faster for a draft (may leave a 1-pixel line on the
bottom edge). If the output is `.webm`, the browser can't encode H.264 -
Chrome or Edge can.
