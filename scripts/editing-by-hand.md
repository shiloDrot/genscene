# Changing a video by hand

**Summary:** After watching, you can change a video's words, pictures, timing and colours in a code editor, re-voice it, check it and render it - without Claude Code.
**Viewer:** someone who has made a video with the dashboard (see getting-started) and knows a little React.
**Length:** long, ~2 min 41 s (402 words). Hook + what is in a video folder, then chapters: the words, the pictures, check and render.

Everything on screen is drawn (CodeView, Terminal, Window + shapes), not captured, so it does not go out of date with UI tweaks. File names on screen use a made-up video, my-video.

## Scenes

### 1. hook
VO: This video shows how to change a video by hand, in a code editor. You don't need Claude Code for it. There are three parts: change the words, change the pictures, then check it and render.
Visual: TaskBanner "Your task - Change a video by hand". On "in a code editor" a drawn code editor window. On "don't need Claude Code" a muted Chat icon, crossed out. On "change the words", "change the pictures", "check it and render" three step chips pop in with arrows; they stay as a small row at the top of later scenes, current step in accent.

### 2. folder
VO: Each video has its own folder in the source folder. The voiceover file holds the words. The video file holds the pictures, one small React component per scene. The durations file is written for you, so you never edit it.
Visual: Drawn file tree: src/my-video/ with three files. Each file row highlights on its sentence: voiceover.json ("holds the words"), MyVideo.tsx ("holds the pictures"), durations.json ("written for you") gets a muted lock badge.

### 3. ch1
VO: Part one: the words.
Visual: ChapterCard 1/3 "The words".

### 4. words
VO: Open the voiceover file. Each scene has a key and its text. Change a sentence, and save the file.
Visual: CodeView of voiceover.json. On "Each scene has a key" the key of one line highlights; on "Change a sentence" new words type into its text; on "save the file" a Saved badge.

### 5. revoice
VO: Then run npm run voice in the terminal. It voices only the scenes that changed, and writes their new lengths. The whole video re-times itself to the new audio.
Visual: Terminal slides in under the editor and types npm run voice -- my-video. On "only the scenes that changed" it prints one scene voiced, the rest unchanged. On "re-times itself" a timeline bar below stretches to the new length.

### 6. phrase
VO: One thing to watch for. A scene can wait for a phrase from its words before it shows something. If you change that phrase, change it in the video file too, or the studio shows an error.
Visual: CodeView of the scene: the phraseAt line highlights on "wait for a phrase". On "change that phrase" the phrase in voiceover.json is edited; on "the studio shows an error" a bad-coloured error card pops up naming the missing phrase.

### 7. ch2
VO: Part two: the pictures.
Visual: ChapterCard 2/3 "The pictures".

### 8. studio
VO: Run npm run studio, and pick your video. Open the video file next to it. Each time you save, the studio shows the change.
Visual: Terminal types npm run studio; on "pick your video" a studio window opens on the right. On "Open the video file" the code editor sits on the left. On "Each time you save" a Saved badge and the stage in the studio flashes.

### 9. scene
VO: Each scene is a small component, named after its key. At the bottom of the file, a list joins each key to its component. A scene missing from the list only shows its words.
Visual: Editor (left) with a small scene component; its first line highlights on "named after its key". On "a list joins each key" the scenes={{ ... }} line highlights. On "missing from the list" the studio stage shows just the scene words as a draft.

### 10. move
VO: To move a label, change its position numbers. To change what it says, edit its text. The stage is nineteen twenty pixels wide and nine hundred tall.
Visual: Editor + studio. On "change its position numbers" left={300} becomes 900 and the label slides on stage; on "edit its text" the label text changes in code and on stage; on "nineteen twenty pixels wide" a dimension frame outlines the stage with 1920 and 900 labels.

### 11. timing
VO: To change when a label appears, use phrase at. Give it a phrase from that scene's words, and the label pops in when the narrator says it. Never type a frame number for a spoken moment.
Visual: Editor shows phraseAt(text, "one idea", voFrames); the scene words appear under the studio with that phrase underlined. On "the label pops in" the label pops in on stage. On "Never type a frame number" a hard-coded number in code gets a bad strike.

### 12. colors
VO: Colors come from one shared list. Use its names, like accent or good, not colors of your own. To change the look of every video, edit that list.
Visual: A row of swatches (bg, ink, accent, good, bad) appears with their names. On "like accent or good" those two lift. On "edit that list" every swatch shifts tone at once and three small video thumbnails change with them.

### 13. ch3
VO: Part three: check it and render.
Visual: ChapterCard 3/3 "Check and render".

### 14. check
VO: Run npm run check with your video's name. It reports text off the screen, labels on top of each other, and text that is too small. Add describe, and it lists what is on screen at each sentence.
Visual: Terminal types npm run check -- my-video. On "text off the screen", "on top of each other", "too small" three report lines print and a matching small diagram flashes. On "Add describe" it prints a describe listing: time, sentence, labels.

### 15. render
VO: When it looks right, run npm run publish. It draws every frame and saves the video in the dist folder.
Visual: Terminal types npm run publish -- my-video; a progress bar fills on "draws every frame". On "the dist folder" an MP4 card lands in a dist folder.

### 16. closing
VO: Words, pictures, check. That's how to change a video by hand. The guide in the docs folder has every detail.
Visual: The three step chips light up on "Words, pictures, check", then ClosingCard "Change a video by hand" / "Details: docs/guide.md".

## Full transcript

This video shows how to change a video by hand, in a code editor. You don't need Claude Code for it. There are three parts: change the words, change the pictures, then check it and render.

Each video has its own folder in the source folder. The voiceover file holds the words. The video file holds the pictures, one small React component per scene. The durations file is written for you, so you never edit it.

Part one: the words.

Open the voiceover file. Each scene has a key and its text. Change a sentence, and save the file.

Then run npm run voice in the terminal. It voices only the scenes that changed, and writes their new lengths. The whole video re-times itself to the new audio.

One thing to watch for. A scene can wait for a phrase from its words before it shows something. If you change that phrase, change it in the video file too, or the studio shows an error.

Part two: the pictures.

Run npm run studio, and pick your video. Open the video file next to it. Each time you save, the studio shows the change.

Each scene is a small component, named after its key. At the bottom of the file, a list joins each key to its component. A scene missing from the list only shows its words.

To move a label, change its position numbers. To change what it says, edit its text. The stage is nineteen twenty pixels wide and nine hundred tall.

To change when a label appears, use phrase at. Give it a phrase from that scene's words, and the label pops in when the narrator says it. Never type a frame number for a spoken moment.

Colors come from one shared list. Use its names, like accent or good, not colors of your own. To change the look of every video, edit that list.

Part three: check it and render.

Run npm run check with your video's name. It reports text off the screen, labels on top of each other, and text that is too small. Add describe, and it lists what is on screen at each sentence.

When it looks right, run npm run publish. It draws every frame and saves the video in the dist folder.

Words, pictures, check. That's how to change a video by hand. The guide in the docs folder has every detail.

## Don't show

- Real file paths from this computer, user names, emails or tokens.
- Exact render times or version numbers (they date the video).
- Code from a real video verbatim beyond a few lines - keep the snippets short and readable at 640 px.
