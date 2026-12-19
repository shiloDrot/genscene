# GenScene

Make tutorial and explainer videos from text and code, on your own machine.
Free and open source (MIT). [Contributions welcome](CONTRIBUTING.md).

It makes two kinds of video:

- **How to use a website or software** - a tour or step-by-step tutorial on
  real screenshots of the pages, with callouts, a moving cursor and zoom.
  Code editors, terminals and chat windows can be drawn too.
- **General, educational explanations** - an idea animated with icons,
  labels and simple shapes.

It can also explain a project's **README**: `capture` draws the Markdown
the way GitHub shows it, so a video can scroll through it section by
section and point at its headings, code blocks and tables
([README files](docs/screens.md#readme-files)).

Videos run from 30 seconds to about 15 minutes; long ones can have chapters.
They can be in English or [Hebrew](docs/hebrew.md) (right to left, Hebrew
voice).

## How it works

1. **Write the words.** Write what each scene says in `voiceover.json`.
2. **Voice them.** `npm run voice` reads the text aloud with
   [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), a free
   text-to-speech model that runs on your computer. Each scene lasts as long
   as its words take to say.
3. **Build the pictures.** Each scene is a React component: icons, labels
   and shapes, or real screenshots of your website with callouts, a cursor
   and zoom. Every animation starts on the word it belongs to.
4. **Render.** `npm run publish` turns it into an MP4.

To change a video later, edit the words and run `voice` and `publish` again.
The whole video re-times itself.

No cloud service, account or API key. An AI assistant such as Claude Code
can write the script and scene code for you, but it's optional - see
[With Claude Code](#with-claude-code).

![How a cache works](docs/images/how-a-cache-works.jpg)

| | |
|---|---|
| ![Site tour](docs/images/site-tour.jpg) | ![Reading an error](docs/images/reading-an-error.jpg) |
| `site-tour` - captured website, cursor, callouts, zoom (25 s) | `reading-an-error` - chapters, drawn terminal and editor, typing (57 s) |

## Quick start

New here? Follow [the complete guide](docs/guide.md) - it starts with the simplest possible video.

**Let Claude Code install it.** In [Claude Code](https://claude.com/claude-code),
in an empty folder, paste:

> Clone https://github.com/shiloDrot/genscene and set it up.

It clones the repo and runs `/setup-genscene`: checks Node and your browser,
installs, voices and renders one example video to prove everything works,
sets up the Hebrew voice if you want it, and opens the dashboard. Already
cloned? Open the folder in Claude Code and type `/setup-genscene`.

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
| `hebrew-hello` | a Hebrew video: right to left, the Hebrew voice, a cache in three scenes (see `docs/hebrew.md`) | 18 s |
| `getting-started` | what this repo makes, and how to make a video in the dashboard: voice, video, watch (script in `scripts/getting-started.md`) | ~3 min |

Voice them all with `npm run voice -- <id>` before previewing. `site-tour`
also needs `npm run capture -- site-tour` first; it screenshots the bundled
demo site in `examples/demo-site/`. `hebrew-hello` needs the Hebrew voice
(`npm run setup-hebrew` once).

## Commands

| Command | What it does |
|---|---|
| `npm start` | The dashboard (local only): every video in three steps - voice, video, watch - with the voice and render buttons |
| `npm run voice -- <id> [--voice am_michael] [--speed 0.95] [--only <scene>[,<scene>]]` | Narrate `videos/<id>/voiceover.json` -> WAVs + `durations.json` |
| `npm run voice-samples` | One clip per voice in `out/voice-samples/`, to pick a voice |
| `npm run setup-hebrew` | One-time setup of the Hebrew voice (Python, Piper Noa, ~180 MB); `-- --blue` adds 15 BlueTTS voices (~1.5 GB) - see [docs/hebrew.md](docs/hebrew.md) |
| `npm run capture -- --readme <file-or-url> --id <id> --name <name>` | Draw a README the way GitHub shows it and capture it (whole page), with an id on every heading, section and code block |
| `npm run capture -- <id>` | Screenshot the pages in `videos/<id>/captures.json` + record element positions, and list every button, field and area in `out/screens/<id>/<name>.elements.txt` |
| `npm run capture -- --url <url> --name <name>` | One quick screenshot, no config |
| `npm run studio` | Preview in the browser: pick a video, scrub, play with sound (Space, arrow keys, PageUp/PageDown jump between scenes) |
| `npm run publish -- <id> [--hardware]` | Render `dist/<id>.mp4` + poster `.jpg` (`--hardware`: GPU encoder, up to 2x faster, for drafts) |
| `npm run check -- <id> [--describe] [--scene <key>] [--every N]` | Layout check as text: text off-stage, overlapping labels, callouts covering their target, text too small; `--describe` lists what's on screen at each sentence |
| `npm run still -- <id> <out.png> [--frame N] [--scale 0.5]` | One frame as an image |
| `npm run shots -- <id>` | Stills at chosen spoken moments (`videos/<id>/shots.json`), for written docs |
| `npm run work [-- <id>] [--since 2026-11-01] [--md out/work-report.md] [--json]` | Time, tokens and API-equivalent price of the Claude Code work in this repo, per request and per video - at Claude's API price and, for comparison, GPT-6.2 Astra's (also on each video's **Stats** tab in the dashboard) |
| `npm run typecheck` | Catch typos and missing scenes |

## How it fits together

```
videos/<id>/voiceover.json  --(npm run voice)-->   public/vo/<id>/<scene>.wav
                                                videos/<id>/durations.json
videos/<id>/captures.json   --(npm run capture)--> videos/<id>/screens/<name>.png + .json
                                                         |
videos/<id>/<Video>.tsx  <-- reads all of these -----------+
        |  (videos/<id>/index.tsx exports it)
src/Root.tsx (COMPOSITIONS) --(npm run publish)--> dist/<id>.mp4 / .jpg
```

- `videos/` holds your own videos and is gitignored: code, narration,
  screenshots (`videos/<id>/screens/`) and the Markdown script
  (`videos/<id>/script.md`) stay on your computer. The example videos are in
  `src/<id>/` with their screenshots in `public/screens/<id>/`.

- `src/shared/ExplainerVideo.tsx` plays the scenes in order, each for its
  audio's length plus a short lead-in and tail, with fades, the audio and
  burned-in captions (`"captions": false` in `voiceover.json` turns them off).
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
  The MP4 is encoded in the browser with WebCodecs and
  [Mediabunny](https://mediabunny.dev/) - no ffmpeg.

## Make your own

- **[docs/guide.md](docs/guide.md) - the complete guide: your first video in six steps, then every feature.**
- [docs/writing-scripts.md](docs/writing-scripts.md) - writing the narration, short or long.
- [docs/making-a-video.md](docs/making-a-video.md) - step by step, from script to MP4.
- [docs/screens.md](docs/screens.md) - your website (captured) or code/terminals (drawn), callouts, cursor, zoom.
- [docs/style-guide.md](docs/style-guide.md) - colours, type, motion.

### With Claude Code

Four [Claude Code skills](https://docs.claude.com/en/docs/claude-code/skills)
ship in `.claude/skills/`:

- `/setup-genscene` installs GenScene and checks that voice and rendering work.
- `/write-explainer-script` turns a topic into a script.
- `/capture-screens` screenshots your website or web app for a video, with
  the elements to point at.
- `/make-explainer-video` builds, voices, checks and renders the video.

Claude only does the text work. Every tool it uses answers in text -
`capture` lists a page's buttons and fields, `check` reports layout problems
and describes what's on screen - so it never needs to look at images, which
cost far more than text.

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
- **Rendering is slow.** Capturing frames from Chrome is the limit (about
  50 ms a frame; still moments are captured once, and a re-render encodes
  only the scenes that changed). Each render ends with a line saying where
  the time went. For a draft, `--hardware` uses the GPU encoder, which is
  faster but on some machines leaves a 1-pixel line on the bottom edge.
- **A re-render shows an old version of a scene.** The renderer reuses a
  scene when every frame's HTML and files match the last render. If a
  scene's look depends on something else (a `<canvas>`, a `<video>`), add
  `--fresh` to encode everything again.
- **Captions out of step with the voice.** For a scene with long pauses, add
  `"starts": [0, 2.4, 5.1]` (each sentence's start in seconds, measured from
  the WAV) to that scene in `voiceover.json`.
- **A word is mispronounced.** Spell it the way it sounds in `text` and put
  the real spelling in `caption`: `{ "text": "...sequel...", "caption": "...SQL..." }`.

## Contributing

GenScene is open source and changes from anyone are welcome: a new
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
- **marked** (Markdown for README captures): MIT.
- **Playwright** (`playwright-core`), **kokoro-js**, **Transformers.js**,
  **TypeScript**: Apache 2.0.
- **Kokoro-82M** model weights: Apache 2.0.
- **Inter**, **Heebo** (Hebrew) and **JetBrains Mono** fonts (via
  `@fontsource`): SIL Open Font License.
- **Hebrew voice** (optional, [docs/hebrew.md](docs/hebrew.md)), installed
  into `tools/` by `npm run setup-hebrew`, never committed:
  [Piper Noa](https://huggingface.co/thewh1teagle/piper-he-noa) voice and
  [renikud](https://github.com/renikud/renikud) (Hebrew -> phonemes): CC BY 4.0
  (credit them); [piper-tts](https://github.com/OHF-Voice/piper1-gpl): GPL-3.0,
  run as a separate program, so GenScene stays MIT.
- **More Hebrew voices** (optional, `npm run setup-hebrew -- --blue`):
  [BlueTTS](https://github.com/maxmelichov/BlueTTS) code MIT; the BlueV3
  model MIT except its audio decoder, which is BigScience OpenRAIL-M (use
  restrictions, including saying that content is machine-generated - see
  [docs/hebrew.md](docs/hebrew.md)); voices CC BY 4.0. Not open source in
  the OSI sense, so never shipped and never the default.
- The browser that renders: Chromium is BSD-licensed; Chrome and Edge are
  free to use but not open source - use Chromium for a fully open toolchain.

The rest of the dependency tree is MIT, ISC, BSD, Apache 2.0 or similar
permissive licenses (`sharp`'s bundled libvips is LGPL-3.0, used as an
unmodified library).
