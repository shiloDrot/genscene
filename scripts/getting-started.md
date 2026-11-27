# Getting started: make a video

**Summary:** After watching, you know what this project can make and how to make a video in the dashboard: ask Claude Code for the script, then Voice, Video, Watch.
**Viewer:** someone who has just cloned the repo; no React needed.
**Length:** long, ~3 min 7 s (513 words). Intro (what it makes, local, the dashboard), then chapters: the voice, the video, watch it. Each of the first two chapters shows both ways to make a change: in the dashboard / with Claude Code, and by hand in a code editor.

The dashboard is drawn (Window + shapes), not captured, so the video does not go out of date with every UI tweak and shows no real data.

## Scenes

### 1. hook
VO: This video shows how to make a narrated explainer video with this project. You describe the video to Claude Code, and it writes the words and builds the pictures. Everything else runs on your own computer. There are three steps: voice it, make the video, and watch it.
Visual: TaskBanner "Your task - Make an explainer video". On "describe the video to Claude Code" a Chat bubble; on "writes the words and builds the pictures" a Doc and a small stage; on "runs on your own computer" a Laptop. Then three step chips pop in on "voice it", "make the video", "watch it", with arrows between. The chips stay as a small row at the top of later scenes, current step in accent.

### 2. kinds
VO: First, what it can make. It can show a real website, with a cursor that clicks and arrows that point at buttons. It can explain an idea with icons, labels, and shapes. And it can draw a terminal, some code, or a chat.
Visual: Three panels appear left to right on their sentences: a captured web page with a cursor clicking and a callout on a button; icons, labels and an arrow; a drawn terminal with a code window behind it.

### 3. local
VO: The voice comes from a model on your computer, so there is no account to sign up for. Every tool it uses is open source. Your videos stay on your machine.
Visual: Laptop in the middle. On "a model on your computer" a sound wave comes out of it; on "no account to sign up for" a Cloud icon crossed out in muted; on "open source" an open-box chip; on "stay on your machine" a dashed boundary closes around the laptop.

### 4. start
VO: To begin, run npm start in the terminal. The dashboard opens in your browser. It lists your videos, and next to each one, what to do next.
Visual: Drawn terminal types npm start. On "The dashboard opens" a browser window slides up with a drawn dashboard home: a list of video rows. On "what to do next" the Next: column highlights.

### 5. ask
VO: To start a new video, copy an example request from the home page into Claude Code. Change the words in brackets to your own topic. Claude Code writes the script and voices it.
Visual: Dashboard home, Start a new video card. Cursor clicks Copy on the first example; on "into Claude Code" a Chat window slides in and the request appears in it; on "words in brackets" the [bracketed] words highlight; on "writes the script and voices it" a Doc and a sound wave pop out.

### 6. ch1
VO: Step one: the voice.
Visual: ChapterCard 1/3 "The voice".

### 7. voice
VO: Each scene of the script is a card with its words. Change a sentence, and press Save. Only the scenes you changed are voiced again.
Visual: Drawn Voice step: scene cards with text. On "Change a sentence" a sentence on one card retypes; the card gets a changed badge; on "press Save" the cursor clicks Save; on "Only the scenes you changed" just that card shows a wave.

### 8. listen
VO: Press play on a scene to hear it. Listen now, while the words are still easy to change. You can also pick a different voice and speed.
Visual: Cursor clicks a play button on a card, a wave plays across it. On "still easy to change" the card text gets an edit caret. On "a different voice and speed" a small voice picker and speed slider open.

### 9. voicefile
VO: You can also change the words in a code editor. Open the voiceover file of your video. Each scene has a key and its text. Change the text, and run npm run voice. It voices only the scenes that changed.
Visual: StepRow (Voice). "In a code editor" chip, then a code editor with src/my-video/voiceover.json. On "Each scene has a key" the hook line highlights; on "Change the text" words type into the copy line; on "run npm run voice" a terminal below types the command; on "It voices only" it prints copy: voiced again, hook, closing: unchanged.

### 10. ch2
VO: Step two: the video.
Visual: ChapterCard 2/3 "The video".

### 11. pictures
VO: A new scene only shows its words. To give it a picture, copy an example request into Claude Code. There is one for every scene at once, one for a website, and one for a terminal.
Visual: Drawn Video step: scene list with "words only" badges and an example request card. On "copy an example request" the cursor copies one into a Chat window; on "every scene at once", "a website", "a terminal" three request chips light in turn, and the badges flip to "picture".

### 12. website
VO: For a website, give Claude Code the address. It takes screenshots and writes down where every button is. Then the cursor and the arrows land in the right place.
Visual: A Chat bubble with an address. On "takes screenshots" a captured page lands; on "where every button is" dashed boxes outline its buttons; on "land in the right place" a cursor and callout snap onto one box.

### 13. byhand
VO: You can also change the pictures yourself, without Claude Code. Open the video's file in your code editor. Each scene is a small React component, named after its key. Run npm run studio, and it plays each change when you save.
Visual: StepRow (Video). "Without Claude Code" chip, then a code editor (left) with a small scene component. On "a small React component" its first line highlights; on "named after its key" the scenes={{ steps: Steps }} line. On "Run npm run studio" the studio window (right) slides in, showing the scene's label and, under it, the sentence with the phrase the label appears on highlighted. On "when you save" a Saved badge and the stage flashes.

### 14. tweaks
VO: To move a label, change its position numbers. To change what it says, edit its text. To change when it appears, pick a different phrase from that scene's words. Colors come from one shared list, so every video keeps the same look.
Visual: Same editor and studio. On "change its position numbers" left={120} becomes 340 and the label slides; on "edit its text" the label text changes in the code and on stage; on "pick a different phrase" the phraseAt phrase changes and the highlight moves to it; on "Colors come from one shared list" a row of colour swatches appears on the stage.

### 15. render
VO: When every scene has a picture, press Render. It voices what changed, checks the layout, and draws every frame. If text runs off the screen, it tells you, with a request that fixes it.
Visual: Video step, Render card. Cursor clicks Render; on "voices what changed", "checks the layout", "draws every frame" three progress rows tick. On "runs off the screen" a caption box pokes past a frame edge in bad; on "a request that fixes it" a copyable request appears.

### 16. ch3
VO: Step three: watch it.
Visual: ChapterCard 3/3 "Watch it".

### 17. show
VO: The finished video plays on the Watch page. Download it, and share it anywhere. If you change a scene later, render it again.
Visual: Drawn Watch step: a video player plays. On "Download it" the cursor clicks Download and an mp4 card pops; on "share it anywhere" it fans out to three small screens; on "render it again" a Render again button.

### 18. closing
VO: Voice, video, watch. That's how to make a video here. The docs folder has the details.
Visual: The three step chips light up on "Voice, video, watch", then ClosingCard "How to make a video" / "Details: the docs folder".

## Full transcript

This video shows how to make a narrated explainer video with this project. You describe the video to Claude Code, and it writes the words and builds the pictures. Everything else runs on your own computer. There are three steps: voice it, make the video, and watch it.

First, what it can make. It can show a real website, with a cursor that clicks and arrows that point at buttons. It can explain an idea with icons, labels, and shapes. And it can draw a terminal, some code, or a chat.

The voice comes from a model on your computer, so there is no account to sign up for. Every tool it uses is open source. Your videos stay on your machine.

To begin, run npm start in the terminal. The dashboard opens in your browser. It lists your videos, and next to each one, what to do next.

To start a new video, copy an example request from the home page into Claude Code. Change the words in brackets to your own topic. Claude Code writes the script and voices it.

Step one: the voice.

Each scene of the script is a card with its words. Change a sentence, and press Save. Only the scenes you changed are voiced again.

Press play on a scene to hear it. Listen now, while the words are still easy to change. You can also pick a different voice and speed.

You can also change the words in a code editor. Open the voiceover file of your video. Each scene has a key and its text. Change the text, and run npm run voice. It voices only the scenes that changed.

Step two: the video.

A new scene only shows its words. To give it a picture, copy an example request into Claude Code. There is one for every scene at once, one for a website, and one for a terminal.

For a website, give Claude Code the address. It takes screenshots and writes down where every button is. Then the cursor and the arrows land in the right place.

You can also change the pictures yourself, without Claude Code. Open the video's file in your code editor. Each scene is a small React component, named after its key. Run npm run studio, and it plays each change when you save.

To move a label, change its position numbers. To change what it says, edit its text. To change when it appears, pick a different phrase from that scene's words. Colors come from one shared list, so every video keeps the same look.

When every scene has a picture, press Render. It voices what changed, checks the layout, and draws every frame. If text runs off the screen, it tells you, with a request that fixes it.

Step three: watch it.

The finished video plays on the Watch page. Download it, and share it anywhere. If you change a scene later, render it again.

Voice, video, watch. That's how to make a video here. The docs folder has the details.

## Don't show

- Real file paths from this computer, user names, emails or tokens.
- Exact render times or version numbers (they date the video).
- The studio or other videos - the viewer only needs the dashboard.
