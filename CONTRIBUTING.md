# Contributing to Code to Video

Thanks for helping. Code to Video is MIT licensed and meant to be changed:
new icons, building blocks, example videos, engine fixes, docs, translations
of the docs, other voices - all welcome. You don't need to ask before
starting; for anything big, open an issue first so we can agree on the
shape before you spend the time.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

You need Node 20+ and Chrome, Edge or Chromium (or
`npx playwright-core install chromium`).

```bash
git clone <your fork>
cd code-to-video
npm install
npm run voice -- how-a-cache-works   # first run downloads the ~330 MB voice model, once
npm run studio                       # preview in the browser
```

Everything runs on your machine. There are no accounts, API keys or cloud
services, and a change must not add any.

## Where things live

| Path | What it is | Typical change |
|---|---|---|
| `src/engine/` | The video engine: frames, sequences, studio, in-browser encoder | Bug fixes, performance, new primitives |
| `src/shared/` | Building blocks every video uses: `theme.ts`, `colors.ts`, `ui.tsx`, `blocks.tsx`, `icons.tsx`, `steps.tsx`, `ExplainerVideo.tsx` | A new icon or block |
| `src/shared/screen/` | Drawn and captured app screens: `Window`, `CodeView`, `Terminal`, `Chat`, `Callout`, `Cursor`, `Camera`, `placeCapture` | A new screen element |
| `src/<id>/` | One video: `voiceover.json`, the scene component, `durations.json` | A new example video |
| `src/app/` + `scripts/lib/dashboard.mjs` | The local dashboard (`npm start`) | UI improvements |
| `scripts/` | The command-line tools: voice, capture, check, publish, still, shots | New flags, fixes |
| `docs/` | The guides | Clearer explanations, new sections |
| `.claude/skills/` | Optional Claude Code skills | Better instructions |

Read [docs/guide.md](docs/guide.md) once - it walks through the whole loop
and every feature.

## The rules that keep it working

These are short, but breaking one breaks other people's videos:

1. **Same id everywhere.** A video's folder `src/<id>/`, the `"id"` in its
   `voiceover.json`, its entry in `VIDEOS` in `src/Root.tsx`, and
   `public/screens/<id>/` all use the same string.
2. **Never edit `durations.json` by hand.** `npm run voice` writes it.
3. **Time animations off the words.** Use `beats()` / `phraseAt()` from
   `src/shared/theme.ts`, never a hard-coded frame for a spoken moment.
4. **Callouts and the cursor on captured pages** come from
   `placeCapture(...).mark()`, not guessed coordinates.
5. **Colours only from `C`** (`src/shared/colors.ts`), plus `SCREEN` /
   `CALLOUT` inside drawn app screens. See [docs/style-guide.md](docs/style-guide.md).
6. **Keep `data-check` and `data-icon` attributes** on shared components -
   `npm run check` reads them. Give every new icon a `data-icon` with its
   name.
7. **Timing constants are duplicated.** `FPS`, `LEAD`, `TAIL`, `WIDTH`,
   `HEIGHT` and `STAGE_HEIGHT` live in both `src/shared/theme.ts` and
   `scripts/lib/timing.mjs` - change both together.
8. **Open-source dependencies only.** Check the license before adding one
   and list it under Licenses in the README. No new cloud services.
9. **The dashboard stays local-only** (loopback + localhost Host check,
   `X-Explainer` header on writes). If you add a command-line flag users
   should reach, add it to the dashboard's fixed list too.
10. **No secrets or personal data.** Passwords and tokens go in
    `captures.json` as `${ENV_VAR}`. `public/screens/` is committed - check
    screenshots for personal data before you add them.

## Common contributions

### A new icon

1. Add it to `src/shared/icons.tsx`, following the others: `React.FC<P>`,
   an `<svg data-icon="YourName">`, flat, one colour (`color` prop with a
   default from `C`), stroke width ~6 on a 100-unit viewBox.
2. `npm run still -- icon-gallery out/icons.png` - the gallery picks it up
   automatically. Check that it reads at small sizes.

### A new building block

Put it in `src/shared/` (or `src/shared/screen/` for app screens), export
it, and use it in at least one video or the docs so people can see it.
Keep it a pure function of the frame - no timers, no state.

### A new example video

1. Write the script first (`docs/writing-scripts.md`), as
   `scripts/<id>.md` and `src/<id>/voiceover.json`.
2. Build it (`docs/making-a-video.md`), register it in `src/Root.tsx`, and
   run `npm run voice -- <id>` so `durations.json` exists.
3. Add a row to the examples table in the README.

### A change to the engine or scripts

Keep the output the same for existing videos unless the change is the
point. Render one of the examples before and after (`npm run publish --
how-a-cache-works`) and say in the pull request what you compared.

## Before you open a pull request

```bash
npm run typecheck
npm run check -- how-a-cache-works   # and any video you changed
```

`check` should end with `OK - no layout problems found`. Then watch what
you changed in `npm run studio`.

In the pull request:

- Say what it changes and why, in a few lines.
- One topic per pull request - small ones get reviewed faster.
- Don't commit generated output: `public/vo/`, `out/`, `dist/` are
  gitignored. `durations.json` *is* committed (TypeScript imports it).
- New dependency? Name it and its license.

CI runs the type check on every pull request.

## Reporting bugs and ideas

Open an issue with the template. For a bug, include the command you ran,
what it printed, your OS, Node version and browser. For a security problem,
see [SECURITY.md](SECURITY.md) instead of opening a public issue.

## License

By contributing, you agree that your contribution is licensed under the
[MIT License](LICENSE), the same as the rest of the project.
