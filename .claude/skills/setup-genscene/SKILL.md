---
name: setup-genscene
description: Install GenScene on this computer and prove it works - check Node and a Chromium-based browser, npm install, voice and render one example video, optionally set up the Hebrew voices, then open the dashboard. Use when the user has just cloned the repo, asks to install or set it up, or something basic fails (npm install, "No Chrome, Edge or Chromium found", the voice or a render won't start). Safe to run again: every step checks first and skips what is already done.
---

# Set up GenScene

Goal: the user ends with a working dashboard and one rendered example video,
knowing everything works. Run the commands yourself, one step at a time; say
in one short line what each step does before it runs, especially the slow
ones (downloads, the first render). Explain failures in plain words, fix what
you can, and ask before installing anything outside the repo (a browser, Node,
Python) - give the user the link or command instead of running a system
installer yourself.

Don't open images or the rendered video; the command output says whether it
worked. Don't commit anything.

## 1. Check the machine

- **Node 20 or newer**: `node --version`. Older or missing -> point to
  https://nodejs.org (the LTS installer) and stop until it's installed; a new
  terminal (and Claude Code session) may be needed for `node` to be found.
- **A Chromium-based browser** (renders the videos and captures websites):
  Google Chrome, Microsoft Edge or Chromium, found by
  `scripts/lib/browser.mjs` (or `CHROME_PATH`). Check with
  `node -e "import('./scripts/lib/browser.mjs').then(m => console.log(m.findChrome()))"`.
  None found -> offer `npx playwright-core install chromium` (no admin
  rights, ~150 MB). Note: open-source Chromium usually can't encode H.264, so
  its videos come out as `.webm`; Chrome or Edge give `.mp4`.
- **Disk**: about 1 GB free for `node_modules` and the voice model (plus
  ~200 MB for the Hebrew voice, ~1.5 GB for the extra BlueTTS voices).

## 2. Install

```bash
npm install
```

Skip it if `node_modules/` exists and `npm ls --depth=0` reports no missing
packages. On errors: a proxy or offline machine (`ETIMEDOUT`, `ENOTFOUND`),
a too-old Node (`EBADENGINE`), or file locks on Windows (close other
terminals or editors running in this folder, then retry). `npm audit`
warnings are not failures, and neither are npm 11's `allow-scripts`
warnings (esbuild, onnxruntime-node, sharp, protobufjs): none of those
install scripts is needed - leave them unapproved.

## 3. Check the code

```bash
npm run typecheck
```

It should print nothing. Errors in a fresh clone mean a broken install, not
the user's code - re-run step 2.

## 4. Test the voice

```bash
npm run voice -- how-a-cache-works
```

The first run downloads the English voice model (~330 MB) - say so before
it starts. Success: a line per scene with its length, and
`public/vo/how-a-cache-works/*.wav`. Already voiced (the WAVs exist) -> skip.

## 5. Test a render

```bash
npm run publish -- how-a-cache-works
```

About a minute the first time (Vite bundles the page once). Success:
`dist/how-a-cache-works.mp4` (or `.webm`, see step 1) and a `.jpg` poster,
and a timing line. A browser error here usually means the browser found in
step 1 can't start - try another one with `CHROME_PATH`.

## 6. Hebrew voices (only if the user wants Hebrew videos)

Ask first; skip otherwise. Details in `docs/hebrew.md`.

- **Noa** (the default Hebrew voice): Python 3.10+ (`python --version`, or
  `py --version` on Windows; none -> https://www.python.org/downloads/).
  `npm run setup-hebrew`, ~180 MB, into `tools/` (gitignored).
- **BlueTTS** (15 more voices, reads numbers and English words): Python
  3.12+, `npm run setup-hebrew -- --blue`, ~1.5 GB. Its audio decoder's
  license (OpenRAIL-M) has use restrictions, and a published video's
  description must say the voice is AI-generated - tell the user both.
  On Windows, Smart App Control may block BlueTTS's English reader (an
  unsigned DLL); the voice warns and reads English with Kokoro's reader
  instead, which is fine.
- Test: `npm run voice -- hebrew-hello` (Noa) or
  `npm run voice -- hebrew-hello --voice he_blue_tamar --speed 1.15`
  (the voice the example was made with). Another voice or speed rewrites
  the committed `src/hebrew-hello/durations.json`; restore it afterwards
  with `git checkout src/hebrew-hello/durations.json`.

## 7. Open the dashboard and hand off

Start it in the background so the session stays usable:

```bash
npm start
```

It opens http://localhost:5173/app (only this computer can reach it). Tell
the user:

- the example they just rendered is in `dist/how-a-cache-works.mp4`, and in
  the dashboard under **Watch**;
- their own videos go in `videos/` (gitignored, so they stay theirs);
  **+ New video** in the dashboard starts one;
- with Claude Code: `/write-explainer-script` for a new script, then
  `/make-explainer-video` to build it, `/capture-screens` to show a website.

End with a short summary: what was installed, what was skipped (already
there), and anything left for the user to do.
