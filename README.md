# Code to Video

Calm, narrated explainer videos, written as code, with a fully open-source
stack - an easy way to make and maintain videos that explain things.
MIT licensed and built to be changed: add icons, scenes, voices or whole
features, and send them back ([how to contribute](CONTRIBUTING.md)).

It makes two kinds of video:

- **How to use a website or software** - a tour or step-by-step tutorial on
  real screenshots of the pages, with callouts, a moving cursor and zoom.
- **General, educational explanations** - an idea animated with icons,
  labels and simple shapes.

Short (30-90 s) or long and chaptered (up to ~15 min); the approach is the
same at every length. Code editors, terminals and chat windows can be drawn
too, for the tutorials that need them.

## Who does what

Everything that makes the video runs on your own machine: the voice
(Kokoro), the screenshots (Playwright) and the render (headless Chrome). No
cloud service, account or API key - once the voice model is downloaded, it
works offline.

An AI assistant like [Claude Code](https://claude.com/claude-code) is
optional and only does the text work: writing the script, choosing what to
point at on a page, writing and fixing the scene code. Every tool it needs
answers in text - `capture` lists a page's buttons and fields,
`check` reports layout problems and describes what's on screen at each
sentence - so it never has to look at images, which cost far more than text.
You watch the preview and render the final video.

Keeping a video up to date needs no AI at all: edit the words in
`voiceover.json`, re-capture the site, and re-run `voice` and `publish`.
The whole video re-times itself.

![How a cache works](docs/images/how-a-cache-works.jpg)

- **Voice:** [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) through
  [kokoro-js](https://www.npmjs.com/package/kokoro-js), an 82M-parameter
  open-weight text-to-speech model that runs locally on your CPU. No API key,
  no cloud, no per-minute cost.
- **Picture:** every scene is a React component. A small engine in this
  repo (`src/engine/`, MIT) previews it in the browser and renders it frame
  by frame in headless Chrome, Edge or Chromium, encoding the MP4 in the
  browser itself with WebCodecs and [Mediabunny](https://mediabunny.dev/).
  No ffmpeg, no proprietary render license.
- **Sync:** each scene lasts exactly as long as its narration, and every
  animation is keyed to the moment its words are spoken. Change a word or the
  voice, re-run one command, and the whole video re-times itself.
- **Screens:** point it at your website and it captures real screenshots,
  including where each button is, so callouts, the mouse cursor and zoom
  land on the real thing. Or draw code editors, terminals and chats in code
  and animate typing.
- **Icons:** a set of flat, single-colour icons drawn to match the style.

![Icons](docs/images/icons.jpg)

| | |
|---|---|
| ![Site tour](docs/images/site-tour.jpg) | ![Reading an error](docs/images/reading-an-error.jpg) |
| `site-tour` - captured website, cursor, callouts, zoom (25 s) | `reading-an-error` - chapters, drawn terminal and editor, typing (57 s) |

## Quick start

New here? Follow [the complete guide](docs/guide.md) - it starts with the simplest possible video.

Prefer buttons? `npm start` opens **the dashboard** on your own computer.
**+ New video** starts one from its name and words (one paragraph per scene).
Each video has three steps: **Voice** (edit the narration; **Save & voice**
voices what changed), **Video** (example requests to copy into Claude Code for
the pictures, a live preview, and one Render button) and **Watch** (watch and
download the MP4), plus **Stats** (the tokens and API price of each Claude Code request that worked on the video, and the total). It only accepts connections from this machine;
each developer runs their own.

Needs Node 20+ and a Chromium-based browser: Chrome, Edge or Chromium (or
`npx playwright-core install chromium`).

```bash
npm install
npm start                                # the dashboard: http://localhost:5173/app
# or, on the command line:
npm run voice -- how-a-cache-works      # narrate (downloads the ~330 MB voice model on first run)
npm run studio                           # preview in the browser, scrub frame by frame
npm run publish -- how-a-cache-works    # -> dist/how-a-cache-works.mp4 + .jpg poster
```

The examples:

| id | Shows | Length |
|---|---|---|
| `how-a-cache-works` | a concept, animated with shapes and icons | 34 s |
| `site-tour` | a product tour of a (bundled demo) website, from real screenshots | 25 s |
| `reading-an-error` | a chaptered tutorial with a drawn terminal and code editor | 57 s |
| `editing-by-hand` | how to change a video by hand: the words, the scene code, timing, colours, check and render (script in `scripts/editing-by-hand.md`) | ~2.5 min |
| `building-a-scene` | how to build a scene's picture in code: the stage and positions, text, icons, cards, chips, arrows, colours, timing with `phraseAt` / `pop` / `ramp`, the scenes list, and moving, adding and removing pieces (script in `scripts/building-a-scene.md`) | ~3 min |
| `getting-started` | what this repo makes, and how to make a video in the dashboard: voice, video, watch (script in `scripts/getting-started.md`) | ~3 min |

Voice them all with `npm run voice -- <id>` before previewing. `site-tour`
also needs `npm run capture -- site-tour` first; it screenshots the bundled
demo site in `examples/demo-site/`.

## Commands

| Command | What it does |
|---|---|
| `npm start` | The dashboard (local only): every video in three steps - voice, video, watch - with the voice and render buttons |
| `npm run voice -- <id> [--voice am_michael] [--speed 0.95] [--only <scene>[,<scene>]]` | Narrate `src/<id>/voiceover.json` -> WAVs + `durations.json` |
| `npm run voice-samples` | One clip per voice in `out/voice-samples/`, to pick a voice |
| `npm run capture -- <id>` | Screenshot the pages in `src/<id>/captures.json` + record element positions, and list every button, field and area in `out/screens/<id>/<name>.elements.txt` |
| `npm run capture -- --url <url> --name <name>` | One quick screenshot, no config |
| `npm run studio` | Preview in the browser: pick a video, scrub, play with sound (Space, arrow keys, PageUp/PageDown jump between scenes) |
| `npm run publish -- <id> [--hardware]` | Render `dist/<id>.mp4` + poster `.jpg` (`--hardware`: GPU encoder, up to 2x faster, for drafts) |
| `npm run check -- <id> [--describe] [--scene <key>] [--every N]` | Layout check as text: text off-stage, overlapping labels, callouts covering their target, text too small; `--describe` lists what's on screen at each sentence |
| `npm run still -- <id> <out.png> [--frame N] [--scale 0.5]` | One frame as an image |
| `npm run shots -- <id>` | Stills at chosen spoken moments (`src/<id>/shots.json`), for written docs |
| `npm run work [-- <id>] [--since 2026-11-01] [--md out/work-report.md] [--json]` | Time, tokens and API-equivalent price of the Claude Code work in this repo, per request and per video - at Claude's API price and, for comparison, GPT-6.2 Astra's (also on each video's **Stats** tab in the dashboard) |
| `npm run typecheck` | Catch typos and missing scenes |

## How it fits together

```
src/<id>/voiceover.json  --(npm run voice)-->   public/vo/<id>/<scene>.wav
                                                src/<id>/durations.json
src/<id>/captures.json   --(npm run capture)--> public/screens/<id>/<name>.png + .json
                                                         |
src/<id>/<Video>.tsx  <-- reads all of these -----------+
        |
src/Root.tsx (COMPOSITIONS) --(npm run publish)--> dist/<id>.mp4 / .jpg
```

- `src/shared/ExplainerVideo.tsx` plays the scenes in order, each for its
  audio's length plus a short lead-in and tail, with fades, the audio and
  burned-in captions.
- `src/shared/theme.ts` holds the palette (`C`, defined in `colors.ts`), font and frame size, plus the timing helpers:
  - `beats(text, voFrames)`: the frame each sentence starts at.
  - `phraseAt(text, "phrase", voFrames)`: the frame a phrase is spoken.
  - `ramp` (eased 0 to 1) and `pop` (soft spring) for entrances.
- `src/shared/` also has building blocks: `Stage`, `Text`, `Chip`,
  `TaskBanner`, `Card`, `Checklist`, `MovingDot`, `ChapterCard`,
  `ClosingCard`, and the icons (`icons.tsx`, `Vehicles.tsx`). Browse the
  icons with `npm run still -- icon-gallery out/icons.png`.
- `src/shared/screen/` is the screens kit: `Window`, `Screenshot`,
  `CodeView`, `Terminal`, `Chat`, `Callout`, `Cursor`, `Camera`, typing
  helpers, and `placeCapture` for captured pages.
- `src/app/` is the dashboard page and `scripts/lib/dashboard.mjs` its
  server side, a Vite plugin: it reads the videos' files to work out each
  step's state, saves edits, and runs the scripts in `scripts/` one at a
  time.
- `src/engine/` is the engine: `useCurrentFrame`, `Sequence`, `Series`,
  `AbsoluteFill`, `Img`, `Audio`, `interpolate`, `spring`, `Easing`,
  `staticFile`, plus the studio and the in-browser encoder.
  `scripts/lib/engine.mjs` drives it: it serves the compositions with
  [Vite](https://vite.dev/), steps headless Chrome through every frame,
  screenshots it and hands it to the encoder, then mixes in the voiceover.

## Make your own

- **[docs/guide.md](docs/guide.md) - the complete guide: your first video in six steps, then every feature.**
- [docs/writing-scripts.md](docs/writing-scripts.md) - writing the narration, short or long.
- [docs/making-a-video.md](docs/making-a-video.md) - step by step, from script to MP4.
- [docs/screens.md](docs/screens.md) - your website (captured) or code/terminals (drawn), callouts, cursor, zoom.
- [docs/style-guide.md](docs/style-guide.md) - colours, type, motion.

### With Claude Code

Three [Claude Code skills](https://docs.claude.com/en/docs/claude-code/skills)
ship in `.claude/skills/`:

- `/write-explainer-script` turns a topic into a narrated script, short or
  chaptered.
- `/capture-screens` screenshots your website or web app for a video, with
  the elements to point at.
- `/make-explainer-video` builds, voices, checks and renders the video.

Open the repo in Claude Code and ask, for example, "a two-minute tour of
https://my-app.example for new users" or "a 40-second explainer on how DNS
works".

## Troubleshooting

- **Last words of a long scene missing.** Kokoro silently drops text past
  ~510 tokens. The voice script splits long scenes into short sentence
  groups; if you still hear a cut, shorten the scene.
- **Capture: "nothing visible matches".** The selector for a mark didn't
  match a visible element at capture time. Add a `waitFor` action, or check
  the selector in the browser's devtools.
- **"No Chrome, Edge or Chromium found".** Install one, run
  `npx playwright-core install chromium`, or point `CHROME_PATH` at a browser.
- **The video came out as `.webm`.** That browser can't encode H.264 (some
  Chromium builds). Render with Chrome or Edge for an MP4, or keep the WebM -
  it plays everywhere except older Apple software.
- **Rendering is slow.** The H.264 encoder is the limit (about 2-3x the
  video's length). For a draft, `--hardware` uses the GPU encoder, which is
  faster but on some machines leaves a 1-pixel line on the bottom edge.
- **Captions out of step with the voice.** For a scene with long pauses, add
  `"starts": [0, 2.4, 5.1]` (each sentence's start in seconds, measured from
  the WAV) to that scene in `voiceover.json`.
- **A word is mispronounced.** Spell it the way it sounds in `text` and put
  the real spelling in `caption`: `{ "text": "...sequel...", "caption": "...SQL..." }`.

## Contributing

Code to Video is open source and changes from anyone are welcome: a new
icon or building block, a new example video, a fix to the engine, better
docs, another voice option. Start with [CONTRIBUTING.md](CONTRIBUTING.md) -
it explains how the repo is laid out, the few rules that keep it working,
and how to send a change. Please follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Licenses

This project's code, including the video engine in `src/engine/`, is MIT
(see [LICENSE](LICENSE)). Everything it depends on is open source:

- **React**, **Vite**: MIT.
- **Mediabunny** (MP4/WebM muxing): MPL-2.0 - you can use it in anything;
  only changes to Mediabunny's own files must be shared.
- **Playwright** (`playwright-core`), **kokoro-js**, **Transformers.js**,
  **TypeScript**: Apache 2.0.
- **Kokoro-82M** model weights: Apache 2.0.
- **Inter** and **JetBrains Mono** fonts (via `@fontsource`): SIL Open Font
  License.
- The browser that renders: Chromium is BSD-licensed; Chrome and Edge are
  free to use but not open source - use Chromium for a fully open toolchain.

The rest of the dependency tree is MIT, ISC, BSD, Apache 2.0 or similar
permissive licenses (`sharp`'s bundled libvips is LGPL-3.0, used as an
unmodified library).
