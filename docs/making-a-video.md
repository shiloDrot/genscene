# Making a video, step by step

This walks through a new video called `how-dns-works`. Replace the id with
yours; use lowercase-with-dashes.

## 1. Write the script

Follow [writing-scripts.md](writing-scripts.md), short or chaptered. Finish
it before writing any code: read the full transcript aloud and time it.

If the video shows your website, capture it now (`npm run capture`, see
[screens.md](screens.md)) - you'll want to see the real screens while you
write the narration.

## 2. Create the folder

The quickest way is the dashboard (`npm start`): **+ New video** takes a
name and the narration (an empty line between scenes), creates
`videos/<id>/` with every scene still a draft, and its `index.tsx`. Rename the scene keys on its Voice step. By hand:

```bash
cp -r src/how-a-cache-works videos/how-dns-works
mv videos/how-dns-works/Cache.tsx videos/how-dns-works/Dns.tsx
```

A copied example imports from `../shared/` and `../engine`; one level
deeper, in `videos/`, those are `../../src/shared/` and `../../src/engine`.

Put your narration in `videos/how-dns-works/voiceover.json` and set
`"id": "how-dns-works"`.

Then give it an `index.tsx` whose default export is the video - that's how
`src/Root.tsx` finds it (every `videos/<id>/index.tsx`), so the preview and the
renderer can show it:

```tsx
export { HowDnsWorks as default } from "./Dns";
```

`videos/` is gitignored: your videos, their screenshots and scripts stay on
your computer. The example videos are in `src/` (listed in `src/Root.tsx`).

## 3. Voice it

```bash
npm run voice -- how-dns-works
```

This writes `public/vo/how-dns-works/<scene>.wav` and
`videos/how-dns-works/durations.json`, and prints each scene's length and the
total. Listen to the WAVs now - a wording problem is cheaper to fix before
the animation exists. Re-voice a single scene with `--only <key>`.

Pick a different voice with `--voice` (`npm run voice-samples` to compare).
Kokoro's voice names start with `a` (American) or `b` (British) and `f`/`m`.

## 4. Build the scenes

In `Dns.tsx`, write one component per scene and map them by key:

```tsx
export const HowDnsWorks: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    scenes={{ hook: Hook, lookup: Lookup, answer: Answer, closing: Closing }}
  />
);
```

A key left out of `scenes` plays as a draft that shows its words, so a
video can be built one scene at a time.


Every scene component receives `{ text, voFrames, frames }`:

- `text` - that scene's narration.
- `voFrames` - how many frames the narration lasts.
- `frames` - the scene's total length (narration + lead-in + tail).

Time everything off the words:

```tsx
const Lookup: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [first, second] = beats(text, voFrames);        // sentence starts
  const resolver = phraseAt(text, "the resolver", voFrames); // a phrase
  return (
    <Stage>
      <Text x={960} y={200} anchor="center" size={56} opacity={ramp(f, first, 10)}>
        Ask for a name
      </Text>
      <Card style={{ position: "absolute", left: 800, top: 400, opacity: pop(f, resolver) }}>
        ...
      </Card>
    </Stage>
  );
};
```

Patterns that work well:

- **One layout, many scenes.** Build a `Diagram` component with props for
  each state (as `how-a-cache-works` does) and render it in every scene, so
  objects don't jump between scenes.
- **Objects already on screen** at the start of a scene: pass a negative
  appear time (`appearAt={-30}`) so they are fully in from frame 0.
- **Things that travel:** `MovingDot` from one point to another.
- **Before/after:** colour a `Chip` with `goodSoft`/`badSoft`.
- **The opening:** `TaskBanner` with a `label` ("Your task", "The idea") at
  the first beat.
- **The ending:** `ClosingCard` with your own title and subtitle; use the
  same one across a series.

- **Chapters (long videos):** a scene that is just
  `() => <ChapterCard n={2} total={3} title="Where it happened" />`, with a
  short narration naming the chapter. See `src/reading-an-error/`.
- **Software on screen:** a captured page of your site, or a drawn editor,
  terminal or chat, with callouts, a cursor and zoom - see
  [screens.md](screens.md) and the `site-tour` / `reading-an-error`
  examples.
- **Icons:** `src/shared/icons.tsx`. See them all with
  `npm run still -- icon-gallery out/icons.png`. Some take an
  animatable prop (`Gear turn`, `Clock hours`, `BarChart values`,
  `Door open`).

Scenes fade into each other by default. To keep one picture across a scene
boundary without a blink, list the second scene in `joined`:
`<ExplainerVideo ... joined={["answer"]} />`. For a video with no fades at
all, `fade={false}`. To leave out the subtitles, set `"captions": false` in
`voiceover.json` (or untick **Subtitles** in the dashboard): `ExplainerVideo`
then drops them and moves the picture down to the middle of the frame, and
`check` and `shots` allow for that.

## 5. Check and preview

First let the machine check the layout:

```bash
npm run typecheck                               # a missing scene key, a typo in an import
npm run check -- how-dns-works                  # layout problems, as text
npm run check -- how-dns-works --scene resolver --describe   # what's on screen at each sentence
```

`check` renders the video in headless Chrome (without encoding it) a moment
after each sentence starts and at the end of each scene, and lists:

- text past the edge of the frame or into the caption band, or cut off by its box
- labels overlapping each other, or covering an icon
- a callout label covering the thing its ring points at
- text smaller than 24 px (`--min-font` to change)
- errors thrown while rendering

`--describe` adds a text version of each moment: the sentence being spoken
and every visible text, icon, image, callout and the cursor, with its
position. It's how Claude checks a video without looking at images (which
cost far more than text), and it's handy for you too. `--every 15` also
samples between sentences. Wrap something that breaks a rule on purpose in
`<div data-check="ignore">`.

Then watch it:

```bash
npm run studio
```

Pick the composition, scrub through each scene, and check:

- Each animation lands on the word that names it.
- Nothing appears before it's mentioned.
- Captions don't overlap the stage.
- Text is readable at 1/3 size (zoom the preview out).
- Colours, and anything inside screenshots, look right - `check` can't see those.

## 6. Render

```bash
npm run publish -- how-dns-works
```

Writes `dist/how-dns-works.mp4` and `dist/how-dns-works.jpg` (a poster from
2.5 s in). It renders in headless Chrome, Edge or Chromium and encodes in the
browser - no ffmpeg. The first render takes about 2-3x the video's length;
for a quick draft add `--hardware`. See Troubleshooting in the README if it
fails.

Re-renders are faster: the video is encoded one scene at a time, and each
scene is kept in `out/render-cache/<id>/`. Before encoding, the renderer
steps through every frame without capturing it and takes a fingerprint of
what it shows (the page's HTML and the files it uses, such as screenshots).
A scene whose fingerprints all match the last render is reused as it is, so
after changing one scene only that scene is encoded. Still moments are
cheaper too: a run of identical frames is encoded once, as one long frame.
`--fresh` ignores the kept scenes and encodes everything again.

## Changing a finished video

- **Wording or voice:** edit `voiceover.json`, re-run `npm run voice`, then
  re-render. The timing follows the audio. If you changed a phrase that a
  scene passes to `phraseAt`, update that call too - it throws if the phrase
  is gone, so the studio will tell you.
- **Palette or font:** edit `src/shared/colors.ts` (palette) or
  `src/shared/theme.ts` (font); every video changes.
