# The complete guide

This repo turns a few files of text and React into a narrated explainer
video: a calm voice, captions, and animated icons, labels or real website
screens that move in time with the words. Everything runs on your own
computer.

The guide has two parts:

- **[Part 1 - Your first video](#part-1---your-first-video)**: the
  simplest video possible, from an empty folder to an MP4, in six steps.
- **[Part 2 - Every feature](#part-2---every-feature)**: everything else,
  topic by topic.

Prefer buttons to commands? `npm start` opens **the dashboard**, a page on
your own computer where you can do all of this - see
[Or: the same loop in the dashboard](#or-the-same-loop-in-the-dashboard).

The other docs go deeper on single topics:
[writing-scripts.md](writing-scripts.md) (the narration),
[screens.md](screens.md) (websites, code, terminals),
[style-guide.md](style-guide.md) (colours, type, motion) and
[making-a-video.md](making-a-video.md) (the procedure for a bigger video).

---

# Part 1 - Your first video

You'll make `hello-world`: two scenes, about 10 seconds. The first shows a
title, then a light bulb and the words "One idea" appear just as the
narrator says "one idea". The second is a closing card.

## 0. Install (once)

You need **Node 20+** and **Chrome, Edge or Chromium** (or run
`npx playwright-core install chromium`).

```bash
npm install
```

## 1. Write the words

Every video lives in its own folder under `videos/` (gitignored, so your
videos stay yours; the examples are in `src/`). The folder name is the
video's **id**: lowercase, with dashes.

Create `videos/hello-world/voiceover.json`:

```json
{
  "id": "hello-world",
  "scenes": [
    { "key": "hook", "text": "This is the simplest video you can make. It has one idea, and the picture follows the words." },
    { "key": "closing", "text": "That's all it takes. Now make your own." }
  ]
}
```

- `id` must be the same as the folder name.
- Each scene has a short `key` (you'll use it in the code) and the `text`
  the narrator says. Each sentence becomes one caption.

## 2. Give it a voice

```bash
npm run voice -- hello-world
```

The first run downloads the voice model (~330 MB, once). Then it writes one
WAV per scene to `public/vo/hello-world/` and the length of each scene to
`videos/hello-world/durations.json`:

```
hook: 6.28s
closing: 2.73s
voice af_heart, speed 1: 9.0s of speech
```

Listen to the WAVs now: changing words is cheapest before there's any
animation. Never edit `durations.json` by hand; it's rewritten every time
you run `voice`.

## 3. Draw the scenes

Create `videos/hello-world/HelloWorld.tsx`:

```tsx
import React from "react";
import { useCurrentFrame } from "../../src/engine";
import { ClosingCard } from "../../src/shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../../src/shared/ExplainerVideo";
import { Lightbulb } from "../../src/shared/icons";
import { beats, phraseAt, pop } from "../../src/shared/theme";
import { Stage, TaskBanner, Text } from "../../src/shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [first] = beats(text, voFrames);             // the frame the first sentence starts
  const idea = phraseAt(text, "one idea", voFrames); // the frame "one idea" is spoken
  return (
    <Stage>
      <TaskBanner frame={f} at={first} label="The idea">
        The simplest video
      </TaskBanner>
      <div style={{ position: "absolute", left: 890, top: 300, opacity: pop(f, idea) }}>
        <Lightbulb size={140} />
      </div>
      <Text x={960} y={500} anchor="center" size={48} opacity={pop(f, idea)}>
        One idea
      </Text>
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = () => <ClosingCard title="That's all it takes" subtitle="Now make your own" />;

export const HelloWorld: React.FC = () => (
  <ExplainerVideo script={script} durations={durations} scenes={{ hook: Hook, closing: Closing }} />
);
```

What's going on:

- A **scene** is a React component. It's drawn once per frame (30 per
  second); `useCurrentFrame()` tells it which frame it's on, counted from
  the start of the scene.
- **Nothing is timed by hand.** `beats()` gives the frame each sentence
  starts; `phraseAt()` gives the frame a phrase is spoken. Change the words
  or the voice, re-run `voice`, and the light bulb still appears on "one
  idea".
- `pop(f, start)` goes smoothly from 0 to 1 starting at frame `start` - use
  it for opacity or scale, so things fade or grow in.
- `ExplainerVideo` plays the scenes in order, each exactly as long as its
  audio, and adds the voice, the captions and the fades between scenes. The
  keys in `scenes={{ ... }}` match the keys in `voiceover.json`.
- The stage is 1920 x 900 pixels; the band below it is for the captions.

## 4. Register it

Create `videos/hello-world/index.tsx`, so the preview and the renderer can
find it (`src/Root.tsx` lists every `videos/<id>/index.tsx`):

```tsx
export { HelloWorld as default } from "./HelloWorld";
```

## 5. Check it and watch it

```bash
npm run typecheck                          # typos, missing scenes
npm run check -- hello-world               # layout problems, in plain text
npm run studio                             # opens the preview in your browser
```

`check` should end with `OK - no layout problems found`. In the studio, pick
`hello-world`, press **Space** to play with sound, and drag the scrub bar.

## 6. Render

```bash
npm run publish -- hello-world
```

You get `dist/hello-world.mp4` and a poster image `dist/hello-world.jpg`.
A 10-second video renders in about 15 seconds.

That's the whole loop: **words -> voice -> scenes -> check -> render**.
Every other video is the same loop with more scenes and more things on
screen.

## Or: the same loop in the dashboard

```bash
npm start          # opens http://localhost:5173/app
```

The dashboard is a page served from your own computer (nothing is hosted
anywhere; it refuses connections from other machines). It runs the same
commands as above when you press a button, and shows their output as they
run.

- **Home** lists every video with its poster, length and the next thing
  to do. **+ New video** starts one from its name and words; below the list
  are example requests for Claude Code to start one (the script and its
  voice).
- **A video's page** has three steps:
  1. *Voice*: edit, add, reorder or delete scenes and play each scene's
     audio. **Save & voice** (Ctrl+S) saves and voices the scenes that
     changed. Unsaved edits survive switching tabs and reloading. A scene's
     key is renamed with *Rename*; renaming a scene that has a picture says
     how to keep it. The voice and speed, and samples of every voice, are
     folded away under *Voice*. Example requests for Claude Code are there too.
  2. *Video*: example requests to copy into Claude Code for the pictures -
     every scene at once, a scene showing a website, a scene showing a
     terminal, a change to a scene - a live **Preview** (the studio, inside
     the page: the whole video or one scene, no render needed), and which
     scenes have a picture yet (a scene without one shows its words).
     **Render** makes the MP4, with its progress on the same card: it voices
     and captures whatever is out of date, checks the layout and renders. If
     the check finds text off the screen or overlapping, it says so, with
     the request that fixes it. If a step fails, the card shows the end of
     its output and a request for Claude Code to fix it.
     *Or change it yourself* (folded) explains editing the scene code by
     hand, with the studio playing each change as you save.
  3. *Watch*: the MP4, to watch and download.

  Above the steps, *Stats* lists each Claude Code request that worked on
  the video (from Claude Code's local logs) with its tokens, time and price
  at Claude's API rates and at GPT-6.2 Astra's, plus the totals. Prices are
  in `scripts/lib/work.mjs`.
- The **output panel** at the bottom shows the running command, its
  progress and everything it printed. Commands run one at a time; Stop
  cancels one.

A step turns amber when something it depends on changed after it ran: edit
a scene and its voice is out of date; change a scene and the video is out
of date.

The dashboard writes the same files you would (`voiceover.json`,
`captures.json`), so you can switch between it, the command line and an
editor at any time.

---

# Part 2 - Every feature

1. [Writing the narration](#1-writing-the-narration)
2. [The voice](#2-the-voice)
3. [Timing: making things happen on the words](#3-timing-making-things-happen-on-the-words)
4. [Building blocks and icons](#4-building-blocks-and-icons)
5. [How scenes join together](#5-how-scenes-join-together)
6. [Long videos with chapters](#6-long-videos-with-chapters)
7. [Showing a website](#7-showing-a-website)
8. [Drawn screens: code, terminal, chat](#8-drawn-screens-code-terminal-chat)
9. [Checking and previewing](#9-checking-and-previewing)
10. [Rendering and images](#10-rendering-and-images)
11. [Look and branding](#11-look-and-branding)
12. [Keeping videos up to date](#12-keeping-videos-up-to-date)
13. [Working with Claude Code](#13-working-with-claude-code)
14. [Command reference](#14-command-reference)

The examples to copy from:

| id | Shows |
|---|---|
| `how-a-cache-works` | an idea, animated with icons, labels and shapes |
| `site-tour` | a tour of a website from real screenshots, with cursor, callouts and zoom |
| `reading-an-error` | a chaptered tutorial with a drawn terminal and code editor |
| `getting-started` | a longer chaptered video with a step row on top, and a drawn app (the dashboard) with cursor clicks |

## 1. Writing the narration

The script is the video: every animation hangs off its sentences. Write it
completely before writing code. The full rules are in
[writing-scripts.md](writing-scripts.md); the short version:

- **One idea per scene.** Short sentences, plain words, "you", present tense.
- **Every sentence names something you can draw or point at.** "The answer
  comes straight back" can be animated; "this improves performance" can't.
- **For software, narrate the actions:** "click New task", "type in the
  search box", "the card appears". Each becomes a click, a callout or a
  change on screen.
- **Put a unique phrase in each sentence you'll animate on**, so
  `phraseAt` can find it.
- About **150 words a minute**. Short videos: 4-8 scenes. Long ones: 3-7
  chapters.
- The first sentence says what the video is about; the last scene is a
  closing card.

### voiceover.json options

```json
{ "key": "sql", "text": "Ask the sequel database.", "caption": "Ask the SQL database." }
{ "key": "pause", "text": "Wait. Now look again.", "starts": [0, 2.4] }
```

- `caption` - what the subtitles show instead of `text`. Use it when you
  spell a word the way it sounds for the voice. Keep the same number of
  sentences.
- `starts` - each sentence's real start in the WAV, in seconds. Timing
  normally comes from counting characters; use this for a scene with long
  pauses where that estimate drifts.

Keep a Markdown version of the script next to the code (e.g.
`videos/<id>/script.md`) with what each scene shows - see the format in
[writing-scripts.md](writing-scripts.md).

## 2. The voice

The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an
open-weight model that runs on your CPU. No account, no cost per minute,
offline after the first download.

```bash
npm run voice -- <id>                        # every scene
npm run voice -- <id> --only hook            # one scene; keeps the others
npm run voice -- <id> --only hook,closing    # several
npm run voice -- <id> --voice am_michael     # another voice
npm run voice -- <id> --speed 0.95           # slower (don't go past ~1.05 faster)
npm run voice-samples                        # one clip per voice in out/voice-samples/
```

Voice names start with `a` (American) or `b` (British), then `f` or `m`
(e.g. `af_heart`, the default; `bm_george`). Use the same voice and speed
for every scene of a video, so if you change it, re-voice the whole video.

- **A word is mispronounced:** spell it the way it sounds in `text` and put
  the real spelling in `caption`.
- **The end of a long scene is cut off:** Kokoro drops text past ~510
  tokens. The script already splits long scenes; if you still hear a cut,
  shorten the scene.

## 3. Timing: making things happen on the words

Every scene component receives three props (`SceneProps`):

| Prop | Meaning |
|---|---|
| `text` | the scene's narration |
| `voFrames` | how many frames the narration lasts |
| `frames` | the scene's full length: a short lead-in (6 frames) + narration + a tail (14 frames) |

And these helpers turn words into frames (from `src/shared/theme.ts`):

| Helper | Returns |
|---|---|
| `beats(text, voFrames)` | the start frame of each sentence: `const [a, b, c] = beats(...)` |
| `phraseAt(text, "phrase", voFrames)` | the frame a phrase is spoken (throws if the phrase isn't in the text) |
| `pop(f, start)` | 0 -> 1 with a soft spring from `start` - for entrances |
| `ramp(f, start, dur = 12)` | 0 -> 1 eased over `dur` frames - for fades, moves, colour changes |
| `lerp(a, b, t)` | a value between `a` and `b` - e.g. a position: `lerp(100, 900, ramp(f, go))` |

Patterns:

```tsx
const f = useCurrentFrame();
const P = (p: string) => phraseAt(text, p, voFrames);

opacity: pop(f, P("the server"))                       // appears on "the server"
left: lerp(300, 1400, ramp(f, P("travels"), 30))       // moves across on "travels"
opacity: 1 - ramp(f, P("goes away"), 10)               // fades out on "goes away"
opacity: pop(f, -30)                                   // already there when the scene starts
```

Rules: never hard-code a frame for something tied to speech; nothing
appears before the narrator mentions it; stagger related items by 4-6
frames.

## 4. Building blocks and icons

Import from `src/shared/`. All sizes and positions are stage pixels.

**Layout and text** (`ui.tsx`)

| Block | Use |
|---|---|
| `<Stage>` | the 1920 x 900 area of a scene; wrap every scene in it |
| `<Text x y size anchor="center" color opacity>` | a label at a position |
| `<TaskBanner frame at label="The idea">` | the "<label> - title" pill at the top of the first scene |
| `<Chip bg fg>` | a rounded tag, e.g. `bg={C.goodSoft} fg={C.good}` |

**Panels and diagrams** (`blocks.tsx`)

| Block | Use |
|---|---|
| `<Card style>` | white rounded panel with a soft shadow |
| `<BugCard frame at label>` | a card with a red bug - for a problem or complaint |
| `<Checklist frame appearAt items={[{ label, at }]}>` | a list whose boxes tick green at each `at` |
| `<MovingDot frame start dur from to>` | a dot travelling between two points - for data moving, a request, a message |

**Steps and sound** (`steps.tsx`)

| Block | Use |
|---|---|
| `<StepRow steps={[...]} current={1}>` | a row of steps across the top, current one highlighted - a map for long videos |
| `<StepChip label on>` / `<ChevronGap size>` | the pieces of a step row, to animate yourself |
| `<Wave f width play gaps>` | sound-wave bars - for speech or audio |

**Openings and endings**

| Block | Use |
|---|---|
| `<ChapterCard n total title>` | "Part 2 of 3" title card for a chapter |
| `<ClosingCard title subtitle icon>` | the last scene; use the same one across a series |

**Icons** (`icons.tsx`, `Vehicles.tsx`) - flat, single-colour, all take
`size` and `color`:

Envelope, ChatBubble, Phone, Bell, ListIcon, GridIcon, Thermometer, Person,
People, Door, Padlock, Key, Doc, Folder, Cloud, Server, Database, Globe,
Laptop, CodeIcon, TerminalIcon, Search, Gear, Lightbulb, Clock, Calendar,
Warning, CheckCircle, CrossCircle, BarChart, Star, Coin, Arrow, BusIcon,
Car, Motorcycle, Truck.

Some animate through a prop: `Gear turn`, `Clock hours`, `BarChart values`,
`Door open`/`locked`, `Lightbulb on`, `Padlock weight`, `Arrow angle`,
`Calendar day`, `BusIcon label`, and `wheelSpin` on the vehicles. See them
all at once:

```bash
npm run still -- icon-gallery out/icons.png
```

Need something new? Draw it in the same style (flat, thick strokes, colours
from `C`) and add it to `icons.tsx` with a `data-icon="Name"` attribute on
its `<svg>`, so `check` can name it.

**One layout, many scenes.** If the same objects appear in several scenes,
make one component for the picture with props for its state (e.g. a
`Diagram` with `stored`, `stale`, `glow`), and draw it in every scene with
different values. Objects stay in place and the fades feel like one
continuous picture. `how-a-cache-works` is built this way.

## 5. How scenes join together

`<ExplainerVideo>` options:

| Prop | Effect |
|---|---|
| `joined={["answer"]}` | no fade into the listed scenes - for a picture that continues from the scene before (the same screen, the same diagram) |
| `fade={false}` | cut between every scene instead of fading |
| `captions={false}` | no subtitles |
| `muted` | no voice (e.g. a video shown inside another one) |

## 6. Long videos with chapters

- Plan 3-7 chapters of 2-8 scenes. The hook names the chapters.
- Each chapter starts with a scene that only names it - narration "Part
  two: where it happened." and
  `chapter2: () => <ChapterCard n={2} total={3} title="Where it happened" />`.
- Keep the map on screen: `<StepRow steps={["Voice", "Video", "Watch"]} current={1} />`
  at the top of each scene (see `getting-started`).
- End with a recap scene, then the closing card.
- In the studio, **PageUp / PageDown** jump between scenes.

## 7. Showing a website

For "how to use our site" videos: real screenshots, with callouts, a cursor
and zoom that land exactly on the real buttons. Full reference:
[screens.md](screens.md).

**1. See what's on the page.** A quick capture of any URL (production,
staging, `http://localhost:3000`, or a local file):

```bash
npm run capture -- --url https://your-site.example --id my-tour --name probe
```

Besides the screenshot, this writes `out/screens/my-tour/probe.elements.txt`,
a list of every visible heading, link, button, field and page area with a
ready-made selector:

```
# role     name                               selector                                     x,y,w,h
searchbox  "Search tasks"                     role=searchbox[name="Search tasks"]          1099,10,320,44
button     "+ New task"                       #new                                         1447,10,121,44
region     "To do 3"                          #todo                                        32,96,496,600
```

**2. Describe each screen state** in `videos/<id>/captures.json` - one entry
per state you'll show:

```json
[
  {
    "name": "board",
    "url": "https://your-site.example/board",
    "width": 1600, "height": 860,
    "hide": [".cookie-banner"],
    "marks": { "search": "role=searchbox[name=\"Search tasks\"]", "newButton": "#new" }
  },
  {
    "name": "searched",
    "url": "https://your-site.example/board",
    "actions": [{ "fill": ["role=searchbox", "docs"] }, { "wait": 300 }],
    "marks": { "results": "#todo" }
  }
]
```

- `marks` - the things the narration points at. Their positions are recorded.
- `actions` - `click`, `fill`, `press`, `hover`, `drag`, `waitFor`,
  `scroll`, `goto`, `wait` - to reach the state.
- `hide` - cookie banners, chat widgets, anything personal.
- Also: `fullPage`, `colorScheme: "dark"`, `scale` (default 2, keeps zoom
  sharp), `css`.
- **Logins:** `{ "fill": ["#password", "${DEMO_PASSWORD}"] }` reads an
  environment variable. Never put a password in the file. Use a demo account
  with demo data.

**3. Capture:**

```bash
npm run capture -- <id>                  # all states
npm run capture -- <id> --only searched  # one
```

Screenshots go to `videos/<id>/screens/` (gitignored with the rest of
`videos/`; look through them for real names or emails before you share them).

**4. Use them in a scene:**

```tsx
import { Callout, CaptureMeta, Camera, contentRect, Cursor, placeCapture, Screenshot, Window } from "../../src/shared/screen";
import boardMeta from "./screens/board.json";

const WIN = { x: 240, y: 40, w: 1440, h: 822 };   // the browser window on stage
const AREA = contentRect(WIN);                     // the page area inside it
const board = placeCapture(boardMeta as CaptureMeta, AREA);

<Camera f={f} shots={[{ at: P("search box"), rect: board.mark("search"), margin: 200 }, { at: P("New task") }]}>
  <Window rect={WIN} url="your-site.example/board" theme="light">
    <Screenshot src="screens/my-tour/board.png" rect={{ x: 0, y: 0, w: AREA.w, h: AREA.h }} />
  </Window>
  <Callout f={f} at={P("search box")} until={P("New task")} rect={board.mark("search")} label="Search" />
  <Cursor f={f} path={[{ at: 0, x: 900, y: 600 }, { at: click - 15, ...board.markCenter("newButton") }]} clicks={[click]} />
</Camera>
```

- `placeCapture(...).mark("name")` gives the stage rect of a mark;
  `markCenter` its centre. **Never guess coordinates on a screenshot.**
- `Callout` - a yellow ring and/or label between `at` and `until`;
  `side="above" | "below" | "left" | "right"`; `ring={false}` for a label
  alone.
- `Cursor` - moves through frame-keyed points, with a ripple on each frame
  in `clicks`. Move it first, click on the spoken word. `down={[[a, b]]}`
  holds the button, for a drag.
- `Drag` - drags an element from one capture to another; dropdowns,
  dragging and scrolling are in `docs/screens.md`.
- `Camera` - zooms onto a rect; a shot without `rect` zooms back out. Put
  the window **and** its overlays inside, so they move together.
- **A click that changes the page:** capture both states and fade the second
  screenshot in just after the click (`Browser` in
  `src/site-tour/SiteTour.tsx`).
- **Desktop apps:** take the screenshot yourself, put it in
  `videos/<id>/screens/` and write `<name>.json` by hand with the image size
  and the marks.

## 8. Drawn screens: code, terminal, chat

When the screen has to change - typing, new output, a chat reply - draw it
instead of capturing it. Each component is a function of the frame.

```tsx
<Window rect={WIN} title="stats.py">                 {/* dark by default; theme="light" */}
  <CodeView area={inner} frame={f} lines={lines}
    marks={[{ line: 3, tone: "bad", at: P("that line") }]} caret={{ line: 3 }} />
</Window>

<Window rect={TERM_WIN} title="Terminal">
  <Terminal area={inner} lines={[{ text: "$ npm test" }, { text: "3 passed", tone: "good" }]} caret />
</Window>

<Chat area={inner} frame={f} typing={f < reply}
  messages={[{ who: "you", text: "Why is it slow?", at: ask }, { who: "them", text: "...", at: reply }]} />
```

- **Typing:** `typedLines(lines, f, start, end)` returns the lines typed so
  far; `typingFrames(text)` gives a natural duration.
- **Pointing at code:** `codeLineRect(area, line, fromCol, toCol)` and
  `termLineRect(area, line)` give a rect for a `Callout`.
- Line tones: code marks `bad` / `good` / `info`; terminal lines `bad`,
  `good`, `muted`, `strong`, `info`.
- `Callout`, `Cursor` and `Camera` work the same as on screenshots. Use a
  first Camera shot at a negative frame to zoom a narrow window up to fill
  the stage (see `reading-an-error`).

## 9. Checking and previewing

**Type check** - a missing scene, a wrong import:

```bash
npm run typecheck
```

**Layout check** - renders the video without encoding it and reports in
plain text:

```bash
npm run check -- <id>                          # problems only
npm run check -- <id> --scene search           # one scene
npm run check -- <id> --describe               # also what's on screen at each sentence
npm run check -- <id> --every 15               # also sample every 15 frames
npm run check -- <id> --min-font 28            # stricter text size (default 24)
```

It looks a moment after each sentence starts and at the end of each scene,
and reports:

- text past the edge of the frame, into the caption band, or cut off by its box
- labels overlapping each other, or covering an icon
- a callout label covering what its ring points at
- text that's too small
- errors while rendering

`--describe` prints a text version of each moment:

```
  @ 6.6 s (frame 199)  saying: "It has one idea, and the picture follows the wo..."
      "The simplest video"                         833,66 443x59  48px
      icon Lightbulb                               890,300 105x140
      "One idea"                                   857,500 206x59  48px
```

If a scene breaks a rule on purpose (e.g. shows tiny text to make a point),
wrap that part in `<div data-check="ignore">`. `check` can't judge colours,
what's inside a screenshot, or the sound - that's what the preview is for.

**Preview** - `npm run studio` opens the studio in your browser:

| Key | Does |
|---|---|
| Space | play / pause, with sound |
| Left / Right | one frame |
| Shift + Left / Right | one second |
| PageUp / PageDown | previous / next scene |
| Home / End | start / end |

Watch for: every animation landing on the word that names it, nothing
appearing early, text readable when the window is small.

## 10. Rendering and images

```bash
npm run publish -- <id>                   # dist/<id>.mp4 + dist/<id>.jpg poster
npm run publish -- <id> --hardware        # GPU encoder: ~2x faster, for drafts
npm run publish -- <id> --concurrency 3   # more browser pages capturing frames
```

Rendering takes about 2-3x the video's length (less for short ones). The
poster is the frame at 2.5 s (`POSTER_FRAME` in `scripts/publish.mjs`). If
the browser can't encode H.264 (some Chromium builds) you get a `.webm`
instead; Chrome or Edge give an MP4.

**Single images:**

```bash
npm run still -- <id> out/frame.png --frame 120 --scale 0.5
```

**Images for written docs**, always matching the video: list moments in
`videos/<id>/shots.json`, each found by a phrase, so they move when the video
is re-timed:

```json
[{ "name": "03-search", "scene": "search", "phrase": "Only the matching", "after": 30 }]
```

```bash
npm run shots -- <id>              # dist/<id>/shots/*.jpg, stage only
npm run shots -- <id> --captions   # with captions
```

## 11. Look and branding

- **Colours** come only from `C` (defined in `src/shared/colors.ts`, imported from `theme.ts`): `bg`, `ink`,
  `muted`, `line`, `card`, `accent`/`accentSoft` (the thing to look at),
  `good`/`goodSoft`, `bad`/`badSoft`. Red and green mean only bad and good.
  Change the values there to re-brand every video at once.
- **Screens** have their own palettes (`SCREEN.dark`, `SCREEN.light`) and a
  yellow `CALLOUT` colour, in `src/shared/screen/palette.ts`.
- **Font:** Inter, bundled (no network needed). Code uses JetBrains Mono.
- **Frame:** 1920 x 1080 at 30 fps; the top 900 px are the stage.
- **Text:** ~28 px or more, at most ~6 words per label. The narrator carries
  the detail; the screen shows headlines.
- **Motion:** soft entrances (`pop`), 10-15 frame eases, one thing moving at
  a time.

Details: [style-guide.md](style-guide.md).

## 12. Keeping videos up to date

| What changed | Do this |
|---|---|
| The wording | edit `voiceover.json` -> `npm run voice -- <id>` -> `npm run check -- <id>` -> `publish`. If you removed a phrase used by `phraseAt`, the check tells you; update the call. |
| One scene's wording | the same, with `npm run voice -- <id> --only <key>` |
| The website | `npm run capture -- <id>` -> `check` -> `publish`. If a mark's selector no longer matches, capture stops and says which. |
| The voice | `npm run voice -- <id> --voice <name>` -> `publish` |
| The brand colours | edit `C` in `src/shared/colors.ts` -> re-publish every video |

None of these need any AI or online service, and each is a button in the
dashboard (`npm start`), which marks what's out of date for you. `public/vo/`, `out/` and
`dist/` are generated and not committed, and neither is `videos/` (your own
videos); `src/` and `public/screens/` (the examples) are.

## 13. Working with Claude Code

Claude Code is optional. If you use it, it does only the **text work** - the
script, `captures.json`, the scene code and fixes - while the voice,
screenshots and rendering run on your machine. It reads text, not images:
the element lists from `capture` and the output of `check --describe`.
Images cost far more than text.

Four skills ship in `.claude/skills/`:

- `/setup-genscene` - installs GenScene and proves it works: checks Node and
  your browser, installs, voices and renders one example, optionally sets up
  the Hebrew voice. Run it again to fix a broken setup. From an empty
  folder you can skip cloning: "Clone https://github.com/shiloDrot/genscene
  and set it up."
- `/write-explainer-script` - turns a topic into a script and `voiceover.json`.
- `/capture-screens` - captures your website and picks what to point at.
- `/make-explainer-video` - builds the scenes, voices and checks the video.

Ask in plain words, for example:

- "A 45-second explainer on how DNS works, for beginners."
- "A two-minute tour of http://localhost:3000 for new users: sign in,
  create a project, invite a teammate."
- "The Settings page moved - re-capture site-tour and fix the callouts."
- "The voice won't start" - Claude checks the setup.

You watch the result in the dashboard's Watch step (or `npm run studio`),
say what to change, and render it yourself. On a video's page, **Ask Claude
Code** has the usual requests ready to copy.

## 14. Command reference

| Command | What it does |
|---|---|
| `npm start` | the dashboard: every video, its progress, and buttons for the commands below |
| `npm run voice -- <id> [--voice v] [--speed s] [--only key,key]` | narrate `voiceover.json` -> WAVs + `durations.json` |
| `npm run voice-samples` | one clip per voice, to choose |
| `npm run capture -- <id> [--only name]` | screenshots + mark positions + element lists from `captures.json` |
| `npm run capture -- --url <url> --name <name> [--id <id>]` | one quick capture, no config |
| `npm run typecheck` | typos and missing scenes |
| `npm run check -- <id> [--describe] [--scene key] [--every N] [--min-font px]` | layout check as text |
| `npm run studio` | preview in the browser |
| `npm run publish -- <id> [--hardware] [--concurrency N]` | render `dist/<id>.mp4` + poster |
| `npm run still -- <id> <out.png> [--frame N] [--scale S]` | one frame as an image |
| `npm run shots -- <id> [--captions]` | stills at spoken moments for written docs |
| `npm run work [-- <id>]` | time, tokens and price (Claude and GPT-6.2 Astra) of Claude Code work in this repo |

Something not working? See **Troubleshooting** in the [README](../README.md#troubleshooting).
