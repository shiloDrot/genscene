# Showing screens: drawn or captured

Many explanations are about software: a website, an app, a terminal, some
code. There are two ways to put a screen in a video, and both use the same
overlays (callouts, cursor, zoom) on top.

| | Drawn screen | Captured screenshot |
|---|---|---|
| What it is | The UI rebuilt in React (`Window`, `CodeView`, `Terminal`, `Chat`) | A real screenshot of your site or tool |
| Best for | Code, terminals, chat, anything that **changes** on screen (typing, new output, test results) | Showing **your actual product** as people will see it |
| Effort | More code, total control | One config file, `npm run capture` |
| Example | `src/reading-an-error/` | `src/site-tour/` |

Mix them freely: a captured page in one scene, a drawn terminal in the next.

Everything lives in `src/shared/screen/` (import from `../shared/screen`).
Coordinates are **stage pixels**: 1920 wide, 900 tall (the band below is for
captions).

## Captured screenshots - your website or web app

### 1. Describe the screens

Create `src/<id>/captures.json`:

```json
[
  {
    "name": "board",
    "url": "https://your-site.example/board",
    "width": 1600,
    "height": 860,
    "hide": [".cookie-banner", "#chat-widget"],
    "marks": {
      "search": "input[type=search]",
      "newButton": "text=New task",
      "sidebar": "nav"
    }
  },
  {
    "name": "after-search",
    "url": "https://your-site.example/board",
    "actions": [
      { "fill": ["input[type=search]", "docs"] },
      { "wait": 300 }
    ],
    "marks": { "results": ".results" }
  }
]
```

- `url` - any URL: production, staging, `http://localhost:3000`, or a file
  path relative to the repo (the example uses `examples/demo-site/index.html`).
- `width` / `height` - the browser viewport. Keep the 16:9-ish shape of the
  window you'll show (1600x860 fits the example's browser frame).
- `actions` - get the page into the state you want: `click`, `fill`,
  `press`, `hover`, `drag` (`["#card", "#done"]`: drag the first onto the
  second), `waitFor`, `scroll`, `goto`, `wait`. One capture per state you
  want to show.
- `marks` - named elements you'll point at. The script records where each
  one is, so callouts and the cursor land on the real thing.
- `hide` - selectors to hide (cookie banners, chat widgets, personal data).
- Other options: `fullPage`, `colorScheme` (`"dark"`), `scale` (default 2, so
  zooming in stays sharp), `css` (extra styles, e.g. to hide a caret).

Selectors are [Playwright selectors](https://playwright.dev/docs/selectors):
CSS, `text=Sign in`, `role=button[name="Save"]`.

**Logging in:** put the login steps in `actions`, and keep passwords out of
the file with `${VAR}`, which reads an environment variable:

```json
{ "fill": ["#password", "${DEMO_PASSWORD}"] }
```

Use a demo account with demo data. Screenshots end up in the video and
usually in git: check them for real names, emails and keys.

### 2. Capture

```bash
npm run capture -- <id>               # all of them
npm run capture -- <id> --only board  # one
npm run capture -- --url https://example.com --name home   # quick one-off, no config
```

This writes `public/screens/<id>/<name>.png` and `<name>.json` (the size and
the marks), and `out/screens/<id>/<name>.elements.txt`: every visible
heading, link, button, field, image and page area with a selector that
matches it once and its position, for example:

```
# role     name                               selector                                     x,y,w,h
navigation -                                  #nav                                         164,12,259,40
searchbox  "Search tasks"                     role=searchbox[name="Search tasks"]          1099,10,320,44
button     "+ New task"                       #new                                         1447,10,121,44
region     "To do 3"                          #todo                                        32,96,496,600
```

Pick `marks` and `actions` from it - with a quick `--url` capture of a new
site first, to see what's there. It stays out of git (`out/`), since it
holds whatever text the page shows. It uses the same browser as rendering (Chrome, Edge or
Chromium - see `scripts/lib/browser.mjs`), so there's nothing else to install. Re-run it whenever the site
changes, and the video updates on the next render.

### 3. Use it in a scene

```tsx
import { Callout, CaptureMeta, contentRect, Cursor, placeCapture, Screenshot, Window } from "../shared/screen";
import boardMeta from "../../public/screens/<id>/board.json";

const WIN = { x: 240, y: 40, w: 1440, h: 822 };      // the browser frame on stage
const AREA = contentRect(WIN);                         // the page area inside it
const board = placeCapture(boardMeta as CaptureMeta, AREA);

<Window rect={WIN} url="your-site.example/board" theme="light">
  <Screenshot src="screens/<id>/board.png" rect={{ x: 0, y: 0, w: AREA.w, h: AREA.h }} />
</Window>
<Callout f={f} at={P("search box")} rect={board.mark("search")} label="Search" />
<Cursor f={f} path={[{ at: 10, x: 1200, y: 500 }, { at: click, ...board.markCenter("newButton") }]} clicks={[click]} />
```

`placeCapture` maps page pixels to stage pixels: `mark(name)` gives the
rect, `markCenter(name)` the centre point, `point(x, y)` any page point.

To show a click changing the page, capture both states and cross-fade the
second screenshot in just after the click (see `Browser` in
`src/site-tour/SiteTour.tsx`). Part three of `src/building-a-scene/` has one
scene for each of these:

- **A dropdown:** capture it closed, open (`{ "click": "#menu" }`) and with
  the option picked (a second `click`). Click the menu, fade in the open
  picture, move to the option, click, fade in the last one. A native
  `<select>` is drawn by the browser, so its open list never shows in a
  screenshot; menus built from HTML do.
- **Dragging:** capture before, and after with `{ "drag": [from, to] }`.
  `<Drag>` lifts the element out of the first picture, moves it, and drops
  it; give the `Cursor` the same path and `down={[[press, drop]]}` so the
  button shows as held:

  ```tsx
  <Browser f={f} img="board" next="moved" nextAt={drop} />
  <Drag f={f} area={AREA} before="screens/<id>/board.png" after="screens/<id>/moved.png"
    from={board.mark("card")} to={moved.mark("card")} at={press} until={drop} />
  <Cursor f={f} path={[{ at: 0, x: 900, y: 500 }, { at: press, ...board.markCenter("card") },
    { at: drop, ...moved.markCenter("card") }]} down={[[press, drop]]} />
  ```
- **Scrolling:** capture with `"fullPage": true`, draw the tall screenshot
  inside the window, and move its `y` up with `ramp`. Wrap it in a
  `<div>` the size of the page area with `overflow: hidden`, so it doesn't
  slide over the address bar.

### Desktop apps and other tools

The capture script only drives web pages. For anything else, take the
screenshot yourself, put it in `public/screens/<id>/`, and either:

- write `<name>.json` by hand with the image's size and the marks you want
  (measure them in any image editor) and use `placeCapture` as above, or
- skip the JSON and place callouts with stage coordinates directly.

## Drawn screens - code, terminals, chat

Build the screen from components. Each one is a pure function of the frame,
so a scene only describes what the screen looks like now.

```tsx
<Window rect={WIN} title="stats.py">                       {/* dark by default; theme="light" */}
  <CodeView area={{ x: 0, y: 0, w: WIN.w, h: WIN.h - 48 }} frame={f}
    lines={lines}
    marks={[{ line: 3, tone: "bad", at: P("at that line") }]}   // highlight a line
    caret={{ line: 3 }} />
</Window>

<Window rect={TERM_WIN} title="Terminal">
  <Terminal area={...} lines={[{ text: "$ npm test" }, { text: "3 passed", tone: "good" }]} caret />
</Window>

<Chat area={...} frame={f} messages={[{ who: "you", text: "Why is it slow?", at: 10 }, { who: "them", text: "...", at: 40 }]} typing={f < 40} />
```

- **Typing:** `typedLines(lines, f, start, end)` returns the lines as typed
  so far; `typingFrames(text)` gives a natural duration (18 characters a
  second).
- **Pointing at a line:** `codeLineRect(area, line, fromCol, toCol)` and
  `termLineRect(area, line)` give the stage rect for a Callout.
- **Syntax colours** are a light, language-agnostic highlighter (keywords,
  strings, numbers, comments, types, calls). Good enough to read as code;
  not a parser.

## Overlays - for both kinds

- `Callout` - a yellow ring and/or label pill around a rect, between frames
  `at` and `until`. `side` puts the label above/below/left/right.
- `Cursor` - a mouse pointer moving through frame-keyed points, with a
  ripple at each click frame; `down={[[from, to]]}` holds the button (drags).
- `Drag` - fakes dragging an element between two captures (see above).
- `Camera` - zooms onto a rect and back:
  `shots={[{ at: P("search box"), rect: box, margin: 200 }, { at: P("Only") }]}`
  (a shot with no rect zooms back out). Put the screen **and** its overlays
  inside the Camera so they move together. A first shot at a negative frame
  sets the scene's resting zoom - `src/reading-an-error/` uses that to fill
  the stage with a narrow window.

Rules of thumb:

- One callout at a time, appearing on the word that names it.
- Move the cursor before it clicks; click on the spoken word ("click **New
  task**").
- Zoom in when the thing is smaller than ~5% of the screen; zoom out again
  before the next idea.
- Keep the window in the same place across scenes, and use `joined` in
  `ExplainerVideo` so consecutive scenes cut instead of fading.

## Stills for written docs

`npm run shots -- <id>` renders still images from a finished video, each at
the moment a phrase is spoken, so a written guide always matches the video.
List them in `src/<id>/shots.json`:

```json
[{ "name": "03-search", "scene": "search", "phrase": "Only the matching", "after": 30 }]
```

Output: `dist/<id>/shots/<name>.jpg`, cropped to the stage (no captions;
`--captions` keeps them).
