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

Create `videos/<id>/captures.json`:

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
  second), `waitFor`, `scroll` (pixels), `scrollTo` (a selector: scroll it
  to the top), `goto`, `wait`. One capture per state you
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

This writes `videos/<id>/screens/<name>.png` and `<name>.json` (the size and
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
import { Callout, CaptureMeta, contentRect, Cursor, placeCapture, Screenshot, Window } from "../../src/shared/screen";
import boardMeta from "../../videos/<id>/screens/board.json";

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

### README files

To explain a project's README, capture the README itself: `capture` draws
the Markdown the way GitHub shows it (headings, lists, code blocks, tables,
badges and images) and screenshots it like any page. Give `readme` instead
of `url` - a path relative to the repo, an absolute path, or an `http(s)`
URL of the raw file:

```json
[
  {
    "name": "readme",
    "readme": "../my-project/README.md",
    "marks": {
      "title": "#my-project",
      "install": "#section-installation",
      "installCode": "#code-1",
      "usage": "#section-usage",
      "options": "#table-1"
    }
  }
]
```

Every part gets an id to mark:

| Id | What |
|---|---|
| `#<slug>` | a heading, with GitHub's anchor (`## Quick start` -> `#quick-start`) |
| `#section-<slug>` | the heading and everything under it, up to the next heading of the same or a higher level |
| `#code-1`, `#code-2` ... | code blocks, in order |
| `#table-N`, `#list-N`, `#quote-N` | tables, top-level lists, quotes |
| `#readme` | the whole README |

A README capture defaults to `"width": 1200`, `"height": 645` (so 16 px text
is still readable in the browser frame) and `"fullPage": true`, and
`"colorScheme": "dark"` gives GitHub's dark look. `"title"` sets the file
name in its header bar. Relative images and links resolve against the
README's folder. Quick look, without a captures.json:

```bash
npm run capture -- --readme ../my-project/README.md --id <id> --name probe
```

Then read `out/screens/<id>/probe.elements.txt`: every heading, section,
code block, table and list, with its id and position.

In a scene, scroll the tall picture from section to section with
`pageScroll`, and give the same scroll to `placeCapture` so callouts move
with the page:

```tsx
import { Callout, CaptureMeta, contentRect, pageScroll, placeCapture, ScrollingScreenshot, Window } from "../../src/shared/screen";
import readmeMeta from "../../videos/<id>/screens/readme.json";

const WIN = { x: 240, y: 40, w: 1440, h: 822 };
const AREA = contentRect(WIN);
const META = readmeMeta as CaptureMeta;

const Install: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  const y = pageScroll(META, AREA, f, [{ at: P("To install"), to: "install" }]);
  const page = placeCapture(META, AREA, y);
  return (
    <Stage>
      <Window rect={WIN} url="github.com/you/my-project" theme="light">
        <ScrollingScreenshot src="screens/<id>/readme.png" meta={META} rect={{ x: 0, y: 0, w: AREA.w, h: AREA.h }} scrollY={y} />
      </Window>
      <Callout f={f} at={P("one command")} rect={page.mark("installCode")} label="Install" />
    </Stage>
  );
};
```

The `jotpad` example (`src/jotpad/`) explains a project from its README
this way, mixed with animated scenes and a drawn terminal.

Each stop eases the page (36 frames by default, `dur` to change) until its
mark is just below the top. Point a callout only once the scroll has
landed, or it slides with the page. To zoom into a code block, use the
`Camera` on `page.mark(...)` as with any capture. For code the narration
walks through line by line, draw it with `CodeView` instead (below), so
lines can be highlighted and typed.

### Desktop apps and other tools

On Windows, `npm run capture` can drive a desktop app too (it uses Windows UI
Automation through `scripts/capture-desktop.ps1`; nothing to install). Give
the entry an `"app"` key instead of `"url"`. The first entry starts the app;
the entries after it with `"app": { "session": "<any name>" }` continue in the
same running app, in order, so each shot builds on the steps before it:

```json
[
  { "name": "wd-open",
    "app": { "launch": "windbg", "args": ["out/windbg/readfile.exe"], "width": 1280, "height": 688, "settle": 8000 },
    "marks": { "fileTab": "TabItem:File" } },
  { "name": "wd-main", "app": { "session": "windbg" },
    "steps": [ { "type": "bp readfile!main", "wait": 1500 }, { "type": "g", "wait": 9000 } ],
    "marks": { "hit": "text:Breakpoint 0 hit" } },
  { "name": "wd-stack", "app": { "session": "windbg" },
    "steps": [ { "click": "TabItem:View" }, { "click": "Button:Stack", "wait": 2500 } ],
    "marks": { "pane": "Pane:Stack", "nt": "Text:ntdll!NtReadFile" } }
]
```

- `launch`: an exe path, or `windbg`. `args` that are repo paths are made
  absolute. `owner` names the process that owns the window when the launcher
  is a different one (WinDbg: `DbgX.Shell`, set for you).
- Steps: `{ "click": sel }` (selects a tab, presses a button; add
  `"mouse": true` for a real click when a control ignores automation),
  `{ "type": "text", "into": sel }` (sets the text, presses Enter; `into`
  defaults to WinDbg's command box), `{ "keys": "{ESC}" }` (SendKeys),
  `{ "waitFor": sel }`, and `"wait": ms` on any step.
- Selectors: `"Name"`, `"Type:Name"` (Button, TabItem, Edit, Pane, Text,
  ListItem, ...), `"#AutomationId"`, chained with ` >> ` to search inside the
  previous match, ` >> nth=N` to pick one. Marks also take `"text:<words>"`
  (where those words are in a text pane, e.g. a debugger's output) and
  `"@x,y"` (the element at that window point - for a slide-out panel with no
  accessible name).
- `"keepCursor": true` on a shot leaves the mouse where its last step put it
  (slide-out panels close when the mouse leaves them).
- The element list (`out/screens/<id>/<name>.elements.txt`) has every named
  control with its selector parts and rect, and the last lines of every text
  pane - read it to check a command ran and to find selectors.
- `--only <name>` re-runs that shot's whole session (later shots need the
  earlier steps).

The app comes to the front while it runs: tell the user not to use the mouse
or keyboard until it finishes. It finds the app's window by the process it
started, never by title, and at the end closes only that process and the
processes it started. The screenshot is the window's visible frame.
Two limits: an app that raises itself to administrator (`mmc` consoles such
as Device Manager) can't be driven or closed from a normal terminal - it
warns, and the user closes the window; and the app shows the user's Windows
display language, so its control names (and the video) follow it. Check the
shots for personal data (user names in paths, recent files) before you share
them or the video.

For other platforms, take the screenshot yourself, put it in
`videos/<id>/screens/`, and write `<name>.json` by hand with the image's size
and the marks you want (measure them in any image editor).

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
List them in `videos/<id>/shots.json`:

```json
[{ "name": "03-search", "scene": "search", "phrase": "Only the matching", "after": 30 }]
```

Output: `dist/<id>/shots/<name>.jpg`, cropped to the stage (no captions;
`--captions` keeps them).
