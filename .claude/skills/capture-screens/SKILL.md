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
   (`videos/<video-id>/screens/probe.*`).

   **A README instead of a site:** probe it with
   `npm run capture -- --readme <path-or-raw-url> --id <video-id> --name probe`.
   Its list gives each heading (`#<slug>`), section (`#section-<slug>`),
   code block (`#code-N`), table and list - mark those. In captures.json use
   `"readme"` in place of `"url"`; it is full page by default, and scenes
   scroll it with `pageScroll` + `ScrollingScreenshot` ("README files" in
   `docs/screens.md`).

3. **Write `videos/<id>/captures.json`.** For each state, give `name`, `url`,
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

   Your own videos' screenshots (`videos/<id>/screens/`) are gitignored, but
   they end up in the video. Ask the user to open the PNGs once and confirm
   there is no personal data in them - the list can't see what is inside
   images or canvases. (An example video's `public/screens/<id>/` is
   committed.)

6. **Hand off.** Tell the user what was captured, then continue with the
   `make-explainer-video` skill, using `placeCapture(meta, area)` in the
   scenes (pattern: `src/site-tour/SiteTour.tsx`).

## Not a website?

On Windows, `capture.mjs` also drives desktop apps (WinDbg, Notepad, any app
with UI Automation): entries with `"app"` instead of `"url"`, steps that
click tabs and buttons and type commands, marks by control name, automation
id or visible text - see "Desktop apps and other tools" in docs/screens.md.
Warn the user first: the app takes over the screen until the capture ends.
Elsewhere, ask the user for screenshots (put them in `videos/<id>/screens/`)
and write the `<name>.json` with the image size and measured marks. For
terminals and code, drawing the screen (`CodeView`, `Terminal`, `Chat`) is
usually better, since they change on screen.
