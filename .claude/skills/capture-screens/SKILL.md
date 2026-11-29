---
name: capture-screens
description: Screenshot a website or web app (the user's own site, staging, or localhost) for use in an explainer video, recording where the buttons and fields are so callouts, the cursor and zoom can point at them. Use when the user gives a URL or a tool to show in a video, wants a product tour, or wants to refresh a video's screenshots.
---

# Capture screens for a video

Read `docs/screens.md` first - it has the full captures.json reference.

## Steps

1. **Know what to show.** From the approved script (or the user's request),
   list each screen state the video needs: which page, after which clicks or
   typing, and which elements the narration points at. One capture per
   state. If there's no script yet, sketch the tour with the user first.

2. **Read the page before writing selectors.** Capture the start page with
   the quick form:

   ```bash
   npm run capture -- --url <url> --id <video-id> --name probe
   ```

   Read `out/screens/<video-id>/probe.elements.txt`, not the PNG: it lists
   every visible heading, link, button, field, image and page area (nav,
   sections, anything with an id), with a selector that matches it once and
   its position. Take marks and click/fill targets from it. Prefer ids,
   `role=...[name="..."]` and `[data-testid=...]`; avoid `>> nth=` and long
   CSS paths. To see the page after some clicks, add a capture with those
   `actions` and read its list. Delete probe files when done
   (`public/screens/<video-id>/probe.*`).

3. **Write `src/<id>/captures.json`.** For each state, give `name`, `url`,
   `width`/`height` (default 1600x860 fits the standard browser frame),
   `actions` to reach the state, `marks` for everything the narration names,
   and `hide` for cookie banners, chat widgets and anything personal.

4. **Logins and secrets.** Never write a password or token into the file.
   Use `"${ENV_VAR}"` in `fill` and ask the user to set the variable (tell
   them the exact command, e.g. `! DEMO_PASSWORD=... npm run capture -- <id>`).
   Ask for a demo account with demo data.

5. **Capture and check.**

   ```bash
   npm run capture -- <id>
   ```

   Read each `<name>.elements.txt` and check: the right state (the field
   you filled has its value, the dialog you opened is listed), nothing
   missing because it hadn't loaded (add a `waitFor`), no stray popups or
   cookie banners (add them to `hide`), no real people's names or emails.
   Each mark's rect in `<name>.json` should match its row in the list. Fix
   and re-run with `--only`.

   `public/screens/` is committed. Ask the user to open the PNGs once and
   confirm there is no personal data in them before they commit - the list
   can't see what is inside images or canvases.

6. **Hand off.** Tell the user what was captured, then continue with the
   `make-explainer-video` skill, using `placeCapture(meta, area)` in the
   scenes (pattern: `src/site-tour/SiteTour.tsx`).

## Not a website?

`capture.mjs` only drives web pages. For a desktop app or a CLI tool, ask
the user for screenshots (put them in `public/screens/<id>/`) and either
write the `<name>.json` with the image size and measured marks, or draw the
screen instead (`CodeView`, `Terminal`, `Chat` - see docs/screens.md). Drawn
is usually better for terminals and code, since they change on screen.
