# Hebrew videos

A video can be in Hebrew: Hebrew narration and voice, Hebrew captions and
labels, laid out right to left.

## The voices and their licences

Two engines, both run on your computer:

| | Piper Noa (`he_noa`, the default) | BlueTTS (`he_blue_<name>`) |
|---|---|---|
| Voices | 1, female | 15: maya, noa, lily, tamar, shira, yael, emma, sara (female); adam, daniel, david, jonathan, ethan, michael, ariel (male) |
| Numbers, English words | no - spell them in Hebrew letters | yes - read as written |
| Setup | `npm run setup-hebrew`, ~180 MB | `npm run setup-hebrew -- --blue`, ~1.5 GB, Python 3.12+ |
| Sound | clear, flat | richer model, 44.1 kHz - compare by ear |
| Speed | very fast | ~2x faster than real time on a CPU |
| Licence | CC BY 4.0 (credit) | MIT, but its audio decoder is OpenRAIL-M (rules, below) |

Hear them all before you pick: `npm run voice-samples -- --lang he` writes
one clip per voice that is set up to `out/voice-samples/he/`.

### Piper Noa

[Piper "Noa"](https://huggingface.co/thewh1teagle/piper-he-noa)
(by thewh1teagle). Plain Hebrew is
turned into sounds by [renikud](https://github.com/renikud/renikud), the
phoneme convention Noa was trained on.

- **Noa** and **renikud**: CC BY 4.0 - free, commercial use included, as
  long as you credit them where you publish, e.g. in the video description:

  > Hebrew voice: Piper "Noa" by thewh1teagle (CC BY 4.0); Hebrew phonemes:
  > renikud by Melichov, Kolani and Alper (CC BY 4.0).

- **piper-tts**, the engine: GPL-3.0. GenScene runs it as a separate program
  and doesn't include its code, so GenScene stays MIT.
- Noa was trained on Hebrew speech generated with Chatterbox (MIT) from
  Knesset sentences; the card states no licence for that data beyond the
  voice's own CC BY 4.0.

It is a simple, fast voice: clear, but flatter than the English one.

### BlueTTS

[BlueTTS](https://bluetts.com/) by Max Melichov
([code](https://github.com/maxmelichov/BlueTTS), the
[BlueV3 model](https://huggingface.co/notmax123/BlueV3-onnx)), a
Hebrew-first model. Plain Hebrew becomes sounds through RenikudPlus; numbers,
dates, prices, acronyms and English words are read too.

- **Code** (`blue-onnx`, `renikud-plus`): MIT. **Model graphs**: MIT.
  **RenikudPlus model**: Apache-2.0. **Voices**: CC BY 4.0 (LibriTTS-R
  speakers) - credit them.
- **The audio decoder** (`tools/blue/onnx/vocoder.onnx`, fine-tuned from
  Supertone's Supertonic-3) is under the **BigScience OpenRAIL-M** licence
  (`tools/blue/LICENSE.OpenRAIL-M`). Free, commercial use included, but not
  for certain uses: unlawful use, harming minors, harmful disinformation,
  defamation or harassment, impersonating people without their consent,
  medical advice, and more (Attachment A of the licence). One rule touches
  every video: **content must say clearly that it is machine-generated**.
  Put it in the description, e.g.:

  > Narration: AI-generated voice (BlueTTS, BlueV3 by Max Melichov; voice
  > "maya" from LibriTTS-R, CC BY 4.0).

  Because of these rules it is not an open-source licence, so BlueTTS is
  optional: GenScene never ships it, and Noa stays the default.
- `espeak-ng` (GPL-3.0) comes with `blue-onnx`; like Piper it runs only in
  that separate Python program.
- The Hebrew voices score lower than the English ones in the model card's
  own tests (naturalness 3.56 vs 4.43 out of 5). Compare by ear.

## Setup (once)

No account or token. Everything goes in `tools/` (gitignored). Run it again
any time; it skips what is there. (Hugging Face may print "unauthenticated
requests" - harmless, ignore it.)

```bash
npm run setup-hebrew              # Piper Noa: Python 3.10+, ~180 MB
npm run setup-hebrew -- --blue    # BlueTTS: Python 3.12+, ~1.5 GB
```

- Noa: a Python environment `tools/.venv-piper` with `piper-tts` and
  `renikud-onnx`, and the Noa and renikud models in `tools/piper-voices/`.
- BlueTTS: a Python environment `tools/.venv-blue` with `blue-onnx`, and the
  BlueV3 model (a fixed revision, only what a CPU needs) in `tools/blue/`.

## Making one

Add `"lang": "he"` to `voiceover.json` (or pick **Hebrew** under **+ New
video** in the dashboard). Everything else is the same as an English video:

```json
{
  "id": "hebrew-hello",
  "lang": "he",
  "scenes": [
    { "key": "hook", "text": "ככה עובד מטמון. הוא שומר עותק של תשובות איטיות קרוב אליך." }
  ]
}
```

`src/hebrew-hello/` is a complete example.

- Folder and scene keys stay in English letters (`hebrew-hello`, `hook`).
- `npm run voice -- <id>` uses Noa (`he_noa`) unless you pick another
  voice: `--voice he_blue_maya`, or **Voice** in the dashboard. The voice
  sticks for later runs from the dashboard. `--speed` works.
- Write `text` in plain Hebrew - it's what the captions show. No niqqud
  needed.
- **With Noa, numbers and English words in Hebrew letters** ("עשרים",
  "איי-פי-איי"): Noa never learned to say digits or Latin letters and
  garbles them. `npm run voice` warns when a scene has any. BlueTTS reads
  "20", "API" and "iPhone" as written.
- The voice prints how it read each scene, in Hebrew letters with niqqud
  (they spell sounds: כ is always "ch", כּ "k"; English words as written),
  and the same in IPA, the sounds a `say` fix is written in:

  ```
  hook: 7.54s
    read as: כַּכַה אוֹבֶד מַטְמוֹן. ...
    ipa:     kˈaχa ʔovˈed matmˈon. ...
  ```

  If a word comes out wrong, give the scene a `"say"`: the voice reads it
  instead of `text`, while captions and timing still use `text`. Respell
  the word, or write its exact sounds in `[[...]]` (both engines):

  ```json
  { "key": "hook", "text": "שלום לכולם.", "say": "[[ʃalˈom]] לכולם." }
  ```

  Editing only `text` in the dashboard drops a `say` that no longer matches
  it; edit the `say` along with it and it stays.

  A word that comes out wrong wherever it appears goes in the shared list
  `scripts/lib/he-sounds.json` (every Hebrew video), or in one video's
  `"sounds"` (next to `"lang"`; it wins over the shared list, `""` turns a
  shared word off). Every scene without a `say` reads those words with those
  sounds, and they survive text edits. Whole words only, so list each
  prefixed form you use; a word whose reading depends on the sentence
  (לשרת, ביום) gets a `say` instead:

  ```json
  "sounds": { "רינדור": "ʁindˈuʁ", "ורינדור": "veʁindˈuʁ", "בפריים": "befʁˈejm" }
  ```

- **From the dashboard** (step 1, Voice), with no IPA: under each voiced
  scene, **Read as** shows how the voice read it, in Hebrew letters with
  niqqud. Click a word it got wrong; the word's sounds open as letters, each
  with a vowel (a e i o u) - change a vowel, a letter (כּ k / כ ch, בּ b / ב
  v, פּ p / פ f, שׂ s), click the stressed letter - and pick **Fix it in
  every scene** (the video's `"sounds"`) or **Only in this scene** (its
  `"say"`, shown as **Voice reads** on the card; a word given niqqud there
  is read that way, stressed on its last vowel). **Word sounds** in the side
  column lists the video's own words and the shared list, where a shared
  word can be turned off for the video. Then **Voice the changes**. The page
  keeps the sounds as IPA in `voiceover.json`
  (`scripts/lib/niqqud.mjs` converts). The reading is saved in
  `public/vo/<id>/voiced.json` by `npm run voice`, so a scene voiced before
  this shows it once voiced again.
- English words inside Hebrew (BlueTTS), as seen in practice:
  - after ב or ה (`ב-database`, `ה-API`) they read well;
  - after ל (`ל-API`, `לAPI`) the voice says "el": rephrase the sentence;
  - `וב-` with a hyphen comes out as "ve-ve": write the sounds in `say`
    (`[[vebˈa]] object storage`);
  - a hyphenated Hebrew loanword can lose a vowel (`טרה-בייט` -> "trabyte"):
    `say` with `[[tˈeʁa]] בייט`.
  - `מה-` before an English word is read "ma": `[[mehˈa]] cache`;
  - `בקשת` before an English word is read "bakeshet": `[[bakaʃˈat]] web`;
  - hyphenated `מילי-שנייה` / `ננו-שנייה` lose or change a vowel:
    `[[miliʃnijˈa]]`, `[[miliʃnijˈot]]`, `[[nanoʃnijˈa]]` (with a prefix,
    `[[bemiliʃnijˈot]]`);
  - words read as the wrong form of the same letters: `שרת` (server) as
    "sharet", `ומספר` as "vemesaper", `עגלו` as "iglu", `הלאה` as "hal",
    `שימו` as "simu" - check every "read as" line.
  - Write numbers as Hebrew words when their gender matters ("חמש דקות").
  - a long stretch with no comma followed by a comma list is rushed, then
    dragged: "כל קופסה שאתם מציירים בראיון היא מחשב אמיתי, עם מעבד,
    זיכרון, ודיסק." ran twice as fast up to "מחשב" (and swallowed "היא")
    as on the list. A comma where you would breathe ("...בראיון, היא...")
    evens it out; splitting the sentence in two did not.
  - The voice can stutter on a repeated sound even when "read as" is right:
    "המכונות שהשרתים" (ʃehaʃaʁatˈim) came out "שהשעשרתים" in 2 of 3 seeds.
    A comma before it ("המכונות, שהשרתים") was clean in 3 of 3. Moving the
    word ("שעליהן רצים השרתים") also works. Update a `P("...")` anchor
    that quotes the phrase.
- BlueTTS splits a long scene into pieces of about 300 sounds and times each
  piece on its own; left alone, a long piece reads much faster than a short
  one, so the last sentence of a long scene dragged. `tts-hebrew-blue.py`
  gives every piece one fixed pace (`PACE`, the short pieces' natural pace);
  `--speed` still scales it. The model only gets a piece's total length, so a
  long piece held to that pace stretched unevenly (the speed drifted halfway
  and a word was said twice); the script now voices pieces of whole sentences
  up to 150 sounds (`PIECE`), where the natural pace and the fixed one agree.
- If the voice warns "BlueTTS's English reader can't load", Windows Smart App
  Control blocked BlueTTS's English reader (`polyg2p`, an unsigned DLL). The
  voice then reads English words with Kokoro's English reader
  (`scripts/lib/phonemize-en.mjs`); both give the same kind of IPA, so the
  English terms sound the same.

## How the picture changes

`ExplainerVideo` sets `dir="rtl"` and `lang="he"` on the whole video:

- Text aligns right, and mixed Hebrew/English lines order correctly.
- Flex rows run right to left, so a row of steps or icons starts on the
  right. Arrows don't flip by themselves: draw "forward" pointing left
  (`<Arrow angle={180} />`).
- Positions set with `left:` / `x` don't move. Use `insetInlineStart` /
  `insetInlineEnd` (or mirror `x` as `WIDTH - x - w`) for things that should
  sit on the reading side, and `<Text anchor="right">` for a label that hangs
  from `x`.
- Hebrew letters use Heebo (OFL), Latin letters stay Inter.
- Code views, terminals and the window bar stay left to right.
- Captured websites are screenshots - capture the Hebrew version of the site.
