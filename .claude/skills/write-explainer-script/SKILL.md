---
name: write-explainer-script
description: Turn a topic, product or task into a narrated explainer video script - short (30-90 s) or long and chaptered (2-15 min) - as a scene-by-scene Markdown script plus the videos/<id>/voiceover.json the voice script reads. Use when the user wants a new explainer, tutorial or product-tour video, wants to change what an existing video says, or asks for a script/narration/voiceover.
---

# Write an explainer script

The script drives everything: the voice is generated from it and every
animation is timed off its sentences. Read `docs/writing-scripts.md` and
`docs/style-guide.md` before writing - they are the rules.

## Steps

1. **Pin down the one idea and the length.** Ask the user (only if it isn't
   already clear) who the viewer is, what they must know or be able to do
   after watching, and roughly how long. Write the one-sentence Summary.
   If they gave a website, capture a probe and read its element list (see
   the `capture-screens` skill) before writing, so the narration uses the
   real names of buttons, fields and pages.
   If the video explains a README, read the README itself and capture it
   (`npm run capture -- --readme <path> --id <id> --name probe`, see
   "README files" in `docs/screens.md`); the probe's element list names
   every section and code block a scene can scroll to and point at.

2. **Plan the structure.**
   - Short (30-90 s): 4-8 scenes, one idea each.
   - Long (2-15 min): 3-7 chapters of 2-8 scenes. The hook names the
     chapters; each chapter opens with a chapter-card scene whose narration
     only names it ("Part two: where it happened."); end with a recap.
   - The first scene states the topic in its first sentence (the
     `TaskBanner`). The last scene is the closing card.
   - Give each scene a short `key` (`hook`, `ch1`, `search`, `closing`).

   - Hebrew video: add `"lang": "he"`, write plain Hebrew (no niqqud needed),
     numbers as words, keys and id in English letters (`docs/hebrew.md`).
     - Full spelling (כתיב מלא): כיתבו, רישמו, בידקו - not כתבו. Add yod/vav
       only where the vowel really is i/u (עגלו stays עגלו).
     - Keep established tech terms in English (cache, database, server
       names, feed, latency, frame) and byte units (megabyte, gigabyte);
       Hebrew where Hebrew is what people say (זמינות, צוואר בקבוק, שרת).
     - Around English words: after ב or ה is fine; after ל the voice says
       "el" and after ו- it breaks - rephrase ("וגם cache", "ועל cache").
     - Prefer the form the voice can't misread: "לשנייה" (a rate) over
       "בשנייה" (be-/ba-), "ליום" over "ביום".
     - Words the voices misread are fixed in `scripts/lib/he-sounds.json`
       (shared, every prefixed form listed) or in a scene `"say"`; see the
       `make-explainer-video` skill. Don't add a `say` while writing - fix
       what the voice actually gets wrong.

3. **Write the narration.**
   - ~150 words per minute. Count as you go.
   - Short sentences, plain English, second person, present tense.
   - Every sentence names something that can be drawn or pointed at. If you
     can't say what the picture is for a sentence, rewrite it.
   - For tours and tutorials, narrate the actions: "click New task", "type
     in the search box", "the card appears".
   - No hype words, jokes, rhetorical questions, abbreviations the voice
     will misread, or symbols. Numbers that are read aloud as words.
   - Each sentence you'll trigger an animation on contains a phrase that
     appears only once in that scene (for `phraseAt`).
   - Scenes under ~20 seconds.

4. **Write the Visual line for each scene**: what's on screen (shapes and
   icons, a captured page, or a drawn editor/terminal), what moves or gets a
   callout, and on which words. Keep a stable layout across scenes.

5. **Write "Don't show"**: what would mislead, date the video, or expose
   real data.

6. **Count and check.** Word count -> estimated length. Run the checklist
   at the end of `docs/writing-scripts.md`.

7. **Save.**
   - The Markdown script at `videos/<id>/script.md` (or where the user asks).
   - `videos/<id>/voiceover.json`:
     `{ "id": "<id>", "scenes": [{ "key": "...", "text": "..." }, ...] }`.
     Add `"caption"` only for words spelled differently for the voice.
     A part of a series: add the series' `"folder"` (copy it from an
     earlier episode's voiceover.json) so it is listed with the others.

8. **Show the user the full transcript and the estimated length, and stop.**
   Don't build the video until they approve the wording - changing words
   after the animation exists means re-timing it. Then hand off to
   `capture-screens` (if it shows a website) and `make-explainer-video`.

## Changing an existing script

Edit `videos/<id>/voiceover.json`. Then search the video's `.tsx` and
`shots.json` for phrases (`phraseAt(` / `P(` calls) - if a phrase changed or
disappeared, update it (`phraseAt` throws otherwise). Re-voice with
`npm run voice -- <id>` (or `--only <key>` for one scene).
