# Writing the script

The script is the video. Get it right before touching any code. Every
animation is timed off the words, so changing the script later means
re-voicing and re-checking the picture.

## What an explainer is for

An explainer gives the viewer **one clear mental model** of something: an
idea, how a system works, how to use a tool, how to do a task. It is the
picture, not the reference manual. It leaves out edge cases and every
option, and points to the details at the end.

## Pick a length

The approach is the same at any length: one idea per scene, the picture
follows the words, calm pacing. Only the structure changes.

| | Short | Long |
|---|---|---|
| Length | 30-90 seconds | 2-15 minutes |
| Scenes | 4-8 | 10-60, grouped into 3-7 chapters |
| Words | ~75-220 | ~300-2200 |
| Structure | hook -> scenes -> closing | hook -> chapter card -> scenes -> ... -> recap -> closing |
| Example | `how-a-cache-works`, `site-tour` | `reading-an-error` (a short "long" one) |

Kokoro reads about **150 words a minute** at speed 1. Count words to estimate
length before you voice anything.

When to go long: a walkthrough of a product, a tutorial with several steps,
a concept with parts that build on each other. If it could be two short
videos, make two short videos.

### Long videos: chapters

- Each chapter is a mini-explainer: it opens with a `ChapterCard` scene (a
  short line that only names the chapter, e.g. "Part two: where it
  happened."), has 2-8 scenes, and ends on its point.
- Give the viewer the map up front: the hook says what the parts are ("you
  only need three parts of it").
- End with a one-scene recap of the chapters, then the closing card (or let
  the closing scene be the recap, as `reading-an-error` does).
- Keep scenes under ~20 seconds. A long scene is a sign it holds two ideas.

## Length and pacing, at any length

- Say what the video is about in the first sentence, and show it on screen
  at the same moment (the `TaskBanner`).
- **One idea per scene.** Nothing on screen that the narrator isn't talking
  about right now.
- Short sentences. Each sentence becomes one caption and usually one
  animation beat.

## Voice

- Plain English, second person ("you"), present tense.
- No hype words ("amazing", "powerful", "exciting"), no jokes, no rhetorical
  questions.
- End on a calm handoff ("Read the docs for the details"), not a call to
  action.
- Write for the ear: numbers as words when they're read aloud ("ninety and
  above"), no abbreviations the voice will spell out wrongly, no symbols.

## Write sentences that are easy to animate

Each sentence should name something you can draw or point at:

| Hard to animate | Easy to animate |
|---|---|
| "Caching improves performance significantly." | "The answer comes straight back, with no trip to the server." |
| "There are several considerations." | "Copies can go out of date." |
| "The interface is intuitive." | "To add one, click New task." |

Put a concrete, unique phrase in each sentence you want to trigger something
on. `phraseAt(text, "click New task", ...)` needs that exact phrase to appear
once in the scene.

For a product tour, write the narration around the actions: "click X",
"type in Y", "the Z appears". Each one becomes a cursor move, a click, or a
callout.

## Script format

Write the script as Markdown first (keep it next to the code, e.g.
`scripts/<id>.md`), then copy the narration into `src/<id>/voiceover.json`.

```markdown
# <Title>

**Summary:** one sentence - what the viewer must know after watching.
**Length:** short / long (chapters: ...)

## Scenes

### 1. hook (~6 s)
VO: This is how a cache works. A cache keeps a copy of slow answers close by...
Visual: "The idea - How a cache works" banner. You, cache, server appear left to right.

### 2. miss (~8 s)
VO: ...
Visual: ...

## Full transcript
<all VO in one block, to read aloud and time>

## Don't show
Anything that would mislead, give away an answer, date the video, or expose real data.
```

The scene name (`hook`, `miss`) becomes the `key` in `voiceover.json`, the
WAV's file name, and the key in the `scenes` map of the video component.

## voiceover.json

```json
{
  "id": "how-a-cache-works",
  "scenes": [
    { "key": "hook", "text": "This is how a cache works. ..." },
    { "key": "closing", "text": "That's a cache in under a minute. Read the docs for the details." }
  ]
}
```

Optional at the top: `"title"` - the video's name as people read it ("How a
cache works"). The dashboard shows it; the `id` stays the folder name.

Optional per scene:

- `"caption"` - what the subtitles show instead of `text`. For a word spelled
  out for the voice: text `"sequel"`, caption `"SQL"`. Keep the same number of
  sentences in both.
- `"starts"` - each sentence's measured start in the audio, in seconds, for a
  scene where long pauses throw off the character-count estimate.

## Before you voice it - checklist

- [ ] Read the full transcript aloud. Is the length what you planned?
- [ ] The first sentence says what the video is about.
- [ ] Every sentence names something drawable.
- [ ] No hype words, no jokes, no questions.
- [ ] Long video: chapters announced in the hook, a chapter card for each,
      a recap at the end.
- [ ] The last scene is the closing card.
