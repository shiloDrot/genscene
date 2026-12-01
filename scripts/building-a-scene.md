# Build the pictures of a video

**Summary:** After watching, you can build a scene's picture yourself: put text, icons, cards, chips and arrows on the stage at a position, make each one appear when the narrator says it, hook the scene into the video, then move, resize, add and remove pieces while the studio shows each change.
**Viewer:** someone who has made a first video (see getting-started) and wants to build or change the pictures without help; knows a little code, not necessarily React.
**Length:** long, ~4 min 40 s as voiced (788 words). Hook, then chapters: the stage, the timing, a website, add it and change it; closing recap.

Everything is drawn: a CodeView (left) with a short, readable snippet that grows line by line, and a small stage (right) that shows what that code draws, so every line of code has its picture next to it. The pieces are a made-up "cache" example: a Person, a Server, a label, an arrow. Code snippets use the real names (`Stage`, `Text`, `Card`, `Chip`, `Arrow`, `C.accent`, `useCurrentFrame`, `phraseAt`, `pop`, `ramp`) and stay a few lines long.

## Scenes

### 1. hook
VO: This video shows how to build the pictures of a video yourself, one piece at a time. There are four parts: put pieces on the stage, make them appear on time, show a website, then add the scene to the video and change it.
Visual: TaskBanner "Your task - Build the pictures". On "one piece at a time" a Text, an icon and an arrow drop onto a small stage one after another. Four step chips pop in on "on the stage", "appear on time", "show a website", "change it"; they stay as a small row at the top of later scenes.

### 2. ch1
VO: Part one: the stage.
Visual: ChapterCard 1/4 "The stage".

### 3. scene
VO: Each scene is a small React component in the video file. It returns a Stage, an empty canvas nineteen twenty pixels wide and nine hundred tall. Every piece you add goes inside the Stage.
Visual: Editor (left) shows `const Hook = ...` on "small React component"; on "returns a Stage" `<Stage>` lines type in and an empty stage outline appears on the right; on "nineteen twenty" width and height labels 1920 / 900 on its edges; on "goes inside" the space between `<Stage>` and `</Stage>` highlights.

### 4. coords
VO: Every piece has a position. X counts pixels from the left edge, and y counts pixels from the top. Zero, zero is the top left corner, and the middle is nine sixty across.
Visual: The stage with a grid. On "from the left edge" an x arrow along the top; on "from the top" a y arrow down the side; on "Zero, zero" a dot and "0, 0" at the top-left; on "nine sixty across" a dashed centre line with 960.

### 5. text
VO: To add words, write a Text with an x, a y and a size. Anchor center puts the middle of the words on x. Keep the size at twenty eight or more, so it stays easy to read.
Visual: Editor types `<Text x={960} y={160} size={56}>Slow server</Text>`; the label lands on the stage at that point, with a small dot at x/y. On "Anchor center" `anchor="center"` is added and the label shifts so its middle sits on the dot. On "twenty eight or more" a 28 badge in good next to a tiny crossed-out label in bad.

### 6. icons
VO: To add a picture, use an icon, like Server, Person or Cloud. Put it in a box with a left and a top, and give it a size. The icon gallery in the studio shows every icon.
Visual: Server, Person, Cloud appear on their names. Editor types `<div style={{ position: "absolute", left: 1500, top: 380 }}><Server size={140} /></div>`; the Server lands there. On "icon gallery" a grid of all icons fans out.

### 7. shapes
VO: For a box, use a Card. For a short label in a pill, use a Chip. For an arrow, use Arrow, and turn it with its angle.
Visual: A Card, then a Chip "Saved copy", then an Arrow appear on the stage on their names, each with its one line of code. On "turn it with its angle" `angle={0}` becomes 90 and the arrow turns down.

### 8. colors
VO: Colors come from one shared list, called C. Accent is for the thing in focus, good is green, and bad is red. Never type a color of your own.
Visual: Swatches row (bg, ink, muted, accent, good, bad) with names. On "Accent", "good", "bad" each lifts. On "Never type a color" a `"#ff00aa"` line strikes out in bad and becomes `C.accent`.

### 9. ch2
VO: Part two: the timing.
Visual: ChapterCard 2/4 "The timing".

### 10. frames
VO: A video is thirty frames a second. Use current frame tells your scene which frame it is drawing. Every piece is drawn again on every frame.
Visual: A filmstrip of thirty small frames ticks past a 1 s marker. On "Use current frame" editor shows `const f = useCurrentFrame();` and a frame counter starts counting next to the stage. On "drawn again on every frame" the stage flickers through a few frames as the counter runs.

### 11. phrase
VO: To show a piece when the narrator says a word, ask phrase at for that moment. Give it words from the scene, exactly as they are in the script. If you change the words, the timing follows by itself.
Visual: The scene's words as a line of text under the stage, with a playhead moving across. Editor types `const at = phraseAt(text, "slow server", voFrames);`. On "exactly as they are" the phrase in the code and the same words in the line highlight together. On "the timing follows" a word earlier in the line is deleted and the highlight and its frame number slide left together.

### 12. pop
VO: Then set the piece's opacity with pop, the frame, and that moment. Pop fades it in with a small bounce. Ramp is a plain fade, from zero to one.
Visual: Editor adds `opacity={pop(f, at)}` to the Text. On "small bounce" the label pops in on the stage as the playhead reaches the phrase, with a small curve graph that overshoots. On "Ramp is a plain fade" a second graph rises straight 0 to 1 and a second label fades in plainly.

### 13. slide
VO: Ramp can also move a piece. Multiply it by a distance and add it to x. The piece slides across when its phrase is spoken.
Visual: Editor changes `x={960}` to `x={600 + 700 * ramp(f, at, 20)}`. On "slides across" the Person slides from left to right on the stage as the playhead crosses the phrase.

### 14. chsite
VO: Part three: a website.
Visual: ChapterCard 3/4 "A website".

### 15. capture
VO: To show a website, list its pages in captures.json, with the address and the buttons you will point at. Run npm run capture, and each page is saved as a picture.
Visual: Editor shows a short `captures.json` entry (`"name": "board"`, `"url"`, `"marks": { "newButton": "#new" }`). On "the address" the url line highlights; on "the buttons you will point at" the marks lines highlight. On "Run npm run capture" a small terminal types the command; on "saved as a picture" the demo board page drops in where the browser will be.

### 16. place
VO: Put the picture inside a Window on the stage. Then placeCapture tells you where each button landed, so the cursor and the labels hit the real thing.
Visual: In scenes 16 to 22 the same browser Window holds the demo board on the right, code on the left (joined). On "inside a Window" the Window frame draws around the picture with its `<Window><Screenshot /></Window>` lines. On "placeCapture" the line `board.mark("newButton")` types and a thin dashed box snaps onto the real + New task button.

### 17. click
VO: To move the mouse, give the Cursor a path of points, each with a moment and a place. Put the same moment in clicks, and a ripple shows the click. Then fade in a picture of the page after the click.
Visual: Editor shows `<Cursor path={[...]} clicks={[click]} />`. On "a path of points" the cursor glides from the middle of the page to + New task; on "a ripple shows the click" it clicks with a ripple; on "fade in a picture" the "added" capture cross-fades in and the new card shows.

### 18. dropdown
VO: To pick from a menu, capture the page closed and open. Click the menu, and fade in the open picture. Then click an option the same way.
Visual: Editor shows two captures.json entries, "board" and "menu" with `"actions": [{ "click": "#sort" }]`. On "Click the menu" the cursor clicks the Sort button on the board and the "menu" capture fades in with the list open; on "click an option" it clicks Due date and the "sorted" capture fades in.

### 19. drag
VO: To drag a card, capture the page before and after. Drag lifts the card from the first picture, moves it with the mouse, and drops it into the second.
Visual: Editor shows the "moved" capture with `{ "drag": ["#login", "#doing"] }`, then `<Drag ... />`. On "lifts the card" the cursor presses on Fix the login timeout and the card lifts with a shadow; on "moves it with the mouse" it travels to In progress; on "drops it into the second" the "moved" capture fades in.

### 20. zoom
VO: To zoom in, put the window inside a Camera. Give it a shot with a moment and the box of a button, and the view moves in. A shot with no box zooms back out.
Visual: Editor wraps the Window in `<Camera shots={[...]}>`. On "the view moves in" the stage zooms onto the search box; on "zooms back out" it eases back to the whole window.

### 21. scroll
VO: To scroll, capture the whole page instead of one screen. Then slide the picture up with ramp, and the page moves past inside the window.
Visual: Editor shows `"fullPage": true` in captures.json. On "the whole page" a tall strip of the page shows beside the window, taller than it. Editor shows `top={-600 * ramp(f, at, 40)}`; on "the page moves past" the picture slides up inside the window, which clips it, with a scrollbar thumb moving down.

### 22. callout
VO: To add words on the page, use a Callout. It draws a ring around a button, with a short label next to it. Show one at a time, on the word that names it. For words anywhere else, use a Text, as in part one.
Visual: Editor shows `<Callout rect={board.mark("search")} label="Search" />`. On "a ring around a button" the yellow ring appears on the search box; on "a short label" the pill "Search" appears. On "one at a time" it moves to + New task while the first one fades. On "use a Text" a title Text appears above the window.

### 23. ch3
VO: Part four: add it and change it.
Visual: ChapterCard 4/4 "Add it and change it".

### 24. map
VO: At the bottom of the video file, the scenes list joins each key from the script to its component. Add your component there. The scene shows your picture instead of its words.
Visual: Editor scrolls to `scenes={{ hook: Hook, steps: Steps }}`; on "joins each key" a line links the key `hook` in a small voiceover card to `Hook` in the code. On "Add your component there" `, closing: Closing` types in. On "instead of its words" the stage swaps from the draft (just words) to the picture.

### 25. change
VO: To move a piece, change its x and y. To make it bigger, raise its size. To remove it, delete its line. To add another, copy a line and change it.
Visual: Editor + stage. On "change its x and y" the numbers change and the label moves; on "raise its size" 140 becomes 200 and the Server grows; on "delete its line" the Arrow line strikes out and the arrow fades; on "copy a line" the Server line duplicates with a new left, and a second Server appears.

### 26. studio
VO: Keep the studio open next to your code editor. Each time you save, it shows the change. Page Up and Page Down jump between scenes, and the arrow keys step one frame.
Visual: Editor left, a studio window right with a slider and scene marks. On "Each time you save" a Saved badge and the studio stage flashes. On "Page Up and Page Down" PgUp / PgDn key caps light and the playhead jumps between marks; on "the arrow keys" ← → key caps and the playhead nudges.

### 27. check
VO: Then run npm run check. It finds text off the stage, pieces on top of each other, and text that is too small.
Visual: Terminal types `npm run check -- my-video`. On "text off the stage", "on top of each other", "too small" a report line prints with a matching small diagram (label past the edge, two labels overlapping, tiny text) in bad, then "OK" in good.

### 28. closing
VO: Stage, timing, screenshots, scenes list. That's how to build the pictures of a video. The guide in the docs folder lists every piece.
Visual: The four chips light on "Stage, timing, screenshots, scenes list", then ClosingCard "Build the pictures" / "Details: docs/guide.md".

## Full transcript

This video shows how to build the pictures of a video yourself, one piece at a time. There are four parts: put pieces on the stage, make them appear on time, show a website, then add the scene to the video and change it.

Part one: the stage.

Each scene is a small React component in the video file. It returns a Stage, an empty canvas nineteen twenty pixels wide and nine hundred tall. Every piece you add goes inside the Stage.

Every piece has a position. X counts pixels from the left edge, and y counts pixels from the top. Zero, zero is the top left corner, and the middle is nine sixty across.

To add words, write a Text with an x, a y and a size. Anchor center puts the middle of the words on x. Keep the size at twenty eight or more, so it stays easy to read.

To add a picture, use an icon, like Server, Person or Cloud. Put it in a box with a left and a top, and give it a size. The icon gallery in the studio shows every icon.

For a box, use a Card. For a short label in a pill, use a Chip. For an arrow, use Arrow, and turn it with its angle.

Colors come from one shared list, called C. Accent is for the thing in focus, good is green, and bad is red. Never type a color of your own.

Part two: the timing.

A video is thirty frames a second. useCurrentFrame tells your scene which frame it is drawing. Every piece is drawn again on every frame.

To show a piece when the narrator says a word, ask phraseAt for that moment. Give it words from the scene, exactly as they are in the script. If you change the words, the timing follows by itself.

Then set the piece's opacity with pop, the frame, and that moment. Pop fades it in with a small bounce. Ramp is a plain fade, from zero to one.

Ramp can also move a piece. Multiply it by a distance and add it to x. The piece slides across when its phrase is spoken.

Part three: a website.

To show a website, list its pages in captures.json, with the address and the buttons you will point at. Run npm run capture, and each page is saved as a picture.

Put the picture inside a Window on the stage. Then placeCapture tells you where each button landed, so the cursor and the labels hit the real thing.

To move the mouse, give the Cursor a path of points, each with a moment and a place. Put the same moment in clicks, and a ripple shows the click. Then fade in a picture of the page after the click.

To pick from a menu, capture the page closed and open. Click the menu, and fade in the open picture. Then click an option the same way.

To drag a card, capture the page before and after. Drag lifts the card from the first picture, moves it with the mouse, and drops it into the second.

To zoom in, put the window inside a Camera. Give it a shot with a moment and the box of a button, and the view moves in. A shot with no box zooms back out.

To scroll, capture the whole page instead of one screen. Then slide the picture up with ramp, and the page moves past inside the window.

To add words on the page, use a Callout. It draws a ring around a button, with a short label next to it. Show one at a time, on the word that names it. For words anywhere else, use a Text, as in part one.

Part four: add it and change it.

At the bottom of the video file, the scenes list joins each key from the script to its component. Add your component there. The scene shows your picture instead of its words.

To move a piece, change its x and y. To make it bigger, raise its size. To remove it, delete its line. To add another, copy a line and change it.

Keep the studio open next to your code editor. Each time you save, it shows the change. Page Up and Page Down jump between scenes, and the arrow keys step one frame.

Then run npm run check. It finds text off the stage, pieces on top of each other, and text that is too small.

Stage, timing, screenshots, scenes list. That's how to build the pictures of a video. The guide in the docs folder lists every piece.

## Don't show

- Real file paths from this computer, user names, emails or tokens.
- Version numbers or render times (they date the video).
- Hard-coded frame numbers for spoken moments, except as the struck-out wrong way.
- Colours outside `C`, except as the struck-out wrong way.
- Any real site other than the demo board in `examples/demo-site/`.
- A drag-and-drop editor: there isn't one.
