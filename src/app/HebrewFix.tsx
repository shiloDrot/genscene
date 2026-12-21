// Fixing how the Hebrew voice says a word, from the Voice step (docs/hebrew.md):
//
// - Under each voiced scene, how the voice read it, in Hebrew letters with
//   niqqud (they spell sounds: כ is "ch", כּ "k"). Click a word to fix it.
// - A fix goes either into the video's word list ("sounds" in voiceover.json,
//   read wherever the word appears, and it survives text edits) or into this
//   scene only (its "say": the text with that word's sounds).
// - The word list card in the side column edits "sounds" directly.
//
// A word's sounds are edited as Hebrew letters, each with a vowel, and a
// stressed letter (scripts/lib/niqqud.mjs); the files keep them as IPA, the
// alphabet the voices read, but the page never shows it.
import React, { useContext, useEffect, useRef, useState } from "react";
import { api, Reading, ReadWord, VideoDetail } from "./api";
import { ipaToHebrew } from "../../scripts/lib/ipa-hebrew.mjs";
import { DOTTED, sounds, Tile, tilesFromHebrew, tilesFromIpa, tilesToHebrew, tilesToIpa, Vowel, vowelTiles } from "../../scripts/lib/niqqud.mjs";
import { AppContext } from "./VideoPage";
import { Button, UI } from "./ui";

const LETTER = "\u05D0-\u05EA";
const NIQQUD = /[\u05B0-\u05BC\u05C1\u05C2]/;
const HEBREW_IPA = /^[aeiouʔbvwɡgdhzχxtjklmnspfʁrʃʒʧʤˈˌ]+$/;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The same whole-word match as scripts/lib/spoken.mjs: no Hebrew letter right before or after. */
export const wordRe = (word: string) => new RegExp(`(?<![${LETTER}])${escape(word)}(?![${LETTER}])`, "g");

/** `base` with every whole `word` read as `ipa`; null when the word isn't in it. */
export function respell(base: string, word: string, ipa: string): string | null {
  return wordRe(word).test(base) ? base.replace(wordRe(word), () => `[[${ipa}]]`) : null;
}

/** Sounds as Hebrew letters with niqqud, to show. */
export const shownSounds = (ipa: string) => (ipa ? ipaToHebrew(ipa) : "");

// ---------------------------------------------------------------- a scene's "say"

/** A scene's say as the page shows it: each [[sounds]] as Hebrew with niqqud. */
export const sayForEditing = (say: string) => say.replace(/\[\[(.+?)\]\]/g, (m, ipa: string) => (ipa.split(/\s+/).every((w) => HEBREW_IPA.test(w)) ? ipaToHebrew(ipa) : m));

/**
 * Back to the say kept in voiceover.json: a word with niqqud becomes its
 * sounds. One shown as it came (`before`'s [[...]]) keeps its exact sounds,
 * stress included; one typed with niqqud is stressed on its last vowel.
 */
export function sayFromEditing(shown: string, before: string): string {
  const kept = new Map<string, string>();
  for (const [, ipa] of before.matchAll(/\[\[(.+?)\]\]/g)) kept.set(ipaToHebrew(ipa), `[[${ipa}]]`);
  return shown.replace(/[^\s]+/g, (token) => {
    if (token.includes("[[")) return token;
    const [, pre, core, post] = token.match(/^([^\u05D0-\u05EA]*)(.*?)([^\u05D0-\u05EA\u05B0-\u05C2]*)$/)!;
    if (!NIQQUD.test(core)) return token;
    return pre + (kept.get(core) ?? `[[${tilesToIpa(tilesFromHebrew(core))}]]`) + post;
  });
}

/** The say box: Hebrew only, with fixed words shown with niqqud. */
export const SayInput: React.FC<{ id: string; say: string; onChange: (say: string) => void }> = ({ id, say, onChange }) => {
  const [text, setText] = useState(() => sayForEditing(say));
  const focused = useRef(false);
  // Follows the scene's say, except while it is typed in (what's typed stays as typed).
  useEffect(() => {
    if (!focused.current) setText(sayForEditing(say));
  }, [say]);
  return (
    <input
      id={id}
      dir="rtl"
      lang="he"
      value={text}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        setText(sayForEditing(say));
      }}
      onChange={(e) => {
        setText(e.target.value);
        onChange(sayFromEditing(e.target.value, say));
      }}
      style={{ flex: 1, fontSize: 16 }}
      placeholder="The text, with niqqud on a word to say it differently"
    />
  );
};

// ---------------------------------------------------------------- the word editor

const VOWELS: Vowel[] = ["", "a", "e", "i", "o", "u"];

/**
 * A word's sounds as letters: type the letters, pick each one's vowel, click
 * the stressed one. The letters spell sounds, so a silent letter can go and
 * a sound the voice skipped can be added.
 */
export const SoundEditor: React.FC<{ ipa: string; seed?: string; onChange: (ipa: string) => void }> = ({ ipa, seed = "", onChange }) => {
  const [state, setState] = useState(() =>
    ipa && HEBREW_IPA.test(ipa) ? tilesFromIpa(ipa, ipaToHebrew(ipa)) : { tiles: tilesFromHebrew(seed), stress: null as number | null },
  );
  const { tiles, stress } = state;
  const vowels = vowelTiles(tiles);
  const stressed = stress !== null && vowels.includes(stress) ? stress : vowels.at(-1) ?? null;
  const set = (next: Tile[], nextStress: number | null) => {
    setState({ tiles: next, stress: nextStress });
    onChange(tilesToIpa(next, nextStress));
  };
  const patch = (i: number, p: Partial<Tile>) => set(tiles.map((t, j) => (j === i ? { ...t, ...p } : t)), stress);
  const letters = tiles.map((t) => t.letter).join("");
  const said = sounds(tiles);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
        <span className="muted">Letters</span>
        <input
          dir="rtl"
          lang="he"
          value={letters}
          aria-label="The letters of the sounds"
          onChange={(e) => {
            // Letters typed: the ones still in place keep their vowels; niqqud typed or pasted comes along.
            const typed = tilesFromHebrew(e.target.value);
            set(
              typed.map((t, i) => (tiles[i]?.letter === t.letter && !t.vowel ? { ...tiles[i] } : t)),
              stress !== null && stress < typed.length ? stress : null,
            );
          }}
          style={{ width: 160, fontSize: 16 }}
        />
      </label>
      {tiles.length > 0 && (
        <div dir="rtl" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {tiles.map((t, i) => {
            const dotted = DOTTED[t.letter];
            const silent = !said[i][0] && !said[i][1];
            return (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 46 }}>
                <button
                  type="button"
                  lang="he"
                  disabled={!vowels.includes(i)}
                  onClick={() => set(tiles, i)}
                  title={vowels.includes(i) ? (i === stressed ? "The stressed letter" : "Stress this letter") : silent ? "Silent here" : "No vowel"}
                  aria-label={`Letter ${i + 1}${i === stressed ? ", stressed" : ""}`}
                  aria-pressed={i === stressed}
                  style={{
                    font: "inherit",
                    fontSize: 26,
                    lineHeight: 1.5,
                    width: 46,
                    border: `1px solid ${i === stressed ? UI.accent : UI.line}`,
                    borderRadius: 6,
                    background: i === stressed ? UI.accentSoft : "white",
                    color: silent ? UI.muted : UI.ink,
                    cursor: vowels.includes(i) ? "pointer" : "default",
                  }}
                >
                  {tilesToHebrew([t])}
                </button>
                <select
                  value={t.vowel}
                  onChange={(e) => patch(i, { vowel: e.target.value as Vowel })}
                  aria-label={`Vowel of letter ${i + 1}`}
                  style={{ width: 46, padding: "1px 2px", fontSize: 13 }}
                >
                  {VOWELS.map((v) => (
                    <option key={v} value={v}>
                      {v || "-"}
                    </option>
                  ))}
                </select>
                {dotted && (
                  <button type="button" className="linkbtn" style={{ fontSize: 15 }} onClick={() => patch(i, { dagesh: !t.dagesh })} title={`Make it ${t.dagesh ? dotted[0] : dotted[1]}`}>
                    {tilesToHebrew([{ ...t, vowel: "", dagesh: !t.dagesh }])}
                  </button>
                )}
                {t.letter === "ש" && (
                  <button type="button" className="linkbtn" style={{ fontSize: 15 }} onClick={() => patch(i, { sin: !t.sin })} title={t.sin ? "Make it sh" : "Make it s"}>
                    {tilesToHebrew([{ ...t, vowel: "", sin: !t.sin }])}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      <span className="muted" style={{ fontSize: 12 }}>
        Pick each letter's vowel and click the stressed letter (blue). The letters spell sounds: כּ k, כ ch, בּ b, ב v, פּ p, פ f, שׂ s. A ו or י after its vowel, and א ע or a final ה with
        no vowel, are silent.
      </span>
    </div>
  );
};

// ---------------------------------------------------------------- under a scene

/** How the voice read a scene, each word a button that opens its fix. */
export const ReadingLine: React.FC<{ reading: Reading; stale: boolean; picked: number | null; onPick: (i: number) => void }> = ({ reading, stale, picked, onPick }) => (
  <div style={{ marginTop: 6, background: UI.bg, borderRadius: 8, padding: "6px 10px", fontSize: 13 }}>
    <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
      <span className="muted" style={{ flexShrink: 0 }} title="How the voice read this scene: the niqqud spells the sounds (כ is ch, כּ is k). Click a word it got wrong.">
        Read as{stale ? " (last voicing)" : ""}
      </span>
      <span dir="rtl" lang="he" style={{ flex: 1, fontSize: 17, lineHeight: 1.9, minWidth: 0 }}>
        {reading.words.map((w, i) => (
          <React.Fragment key={i}>
            <button
              type="button"
              onClick={() => onPick(i)}
              title={`${w.word ? `"${w.word}" - ` : ""}${w.fixed ? "fixed sounds - " : ""}click to fix`}
              aria-label={`Fix the word read as ${w.shown}`}
              style={{
                font: "inherit",
                border: "none",
                cursor: "pointer",
                padding: "0 2px",
                borderRadius: 4,
                color: UI.ink,
                background: picked === i ? UI.accentSoft : "transparent",
                textDecoration: w.fixed ? `underline dotted ${UI.good}` : "none",
                textUnderlineOffset: 5,
              }}
            >
              {w.shown}
            </button>{" "}
          </React.Fragment>
        ))}
      </span>
    </div>
    {reading.unread && (
      <div style={{ color: UI.warn, marginTop: 4 }}>
        Noa can't read {reading.unread} - write numbers and English words in Hebrew letters, or pick a BlueTTS voice.
      </div>
    )}
  </div>
);

/**
 * Fixing one word: the word as written, its new sounds, and where the fix
 * goes. `base` is what the scene's voice reads now (its say, else its text).
 */
export const WordFix: React.FC<{
  read: ReadWord;
  base: string;
  inVideo: boolean;
  onVideo: (word: string, ipa: string) => void;
  onScene: (say: string) => void;
  onClose: () => void;
}> = ({ read, base, inVideo, onVideo, onScene, onClose }) => {
  const ctx = useContext(AppContext);
  const [word, setWord] = useState(read.word ?? "");
  const [ipa, setIpa] = useState(read.ipa);
  const w = word.trim();
  const english = !HEBREW_IPA.test(read.ipa);
  const scene = () => {
    const next = respell(base, w, ipa);
    if (next === null) return ctx.notify(`"${w}" isn't a whole word of this scene - check the spelling (with its prefix: ה, ב, ו...).`, true);
    onScene(next);
  };
  return (
    <div style={{ marginTop: 6, border: `1px solid ${UI.accent}`, borderRadius: 8, padding: 10, display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span className="muted">Word</span>
          <input dir="rtl" lang="he" value={word} onChange={(e) => setWord(e.target.value)} placeholder="as written" style={{ width: 140, fontSize: 15 }} />
        </label>
        <span className="muted">
          was read <b dir="rtl" lang="he" style={{ color: UI.ink, fontSize: 17 }}>{read.shown}</b>
        </span>
        <span className="muted">
          → will be <b dir="rtl" lang="he" style={{ color: UI.accent, fontSize: 17 }}>{shownSounds(ipa) || "?"}</b>
        </span>
      </div>
      {english ? (
        <span className="muted">An English word: write it in Hebrew letters in the text (or the scene's "Voice reads"), or ask Claude Code to fix it.</span>
      ) : (
        <SoundEditor key={read.ipa} ipa={read.ipa} onChange={setIpa} />
      )}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <Button small kind="primary" disabled={english || !w || !ipa} onClick={() => onVideo(w, ipa)} title="Every scene of this video reads this word this way, and it stays when you edit the text. Whole word: a prefixed form (ה, ב, ו...) is its own entry.">
          {inVideo ? "Change it in the word list" : "Fix it in every scene"}
        </Button>
        <Button small disabled={english || !w || !ipa} onClick={scene} title="Only this scene. For a word whose reading depends on the sentence.">
          Only in this scene
        </Button>
        <Button small kind="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
      {!read.word && !english && (
        <span className="muted" style={{ fontSize: 12 }}>
          Type the word as it is written in the text - the reading didn't line up word for word with it.
        </span>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- the word list

/**
 * The video's own word list ("sounds" in voiceover.json). Saved with a
 * button; the scenes with a changed word turn "out of date" until voiced again.
 */
export const SoundsCard: React.FC<{ v: VideoDetail; onSaved: (fresh: VideoDetail) => void }> = ({ v, onSaved }) => {
  const ctx = useContext(AppContext);
  const own = v.sounds ?? {};
  const shared = v.sharedSounds ?? {};
  const [rows, setRows] = useState<[string, string][]>(Object.entries(own));
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState("");
  useEffect(() => setRows(Object.entries(v.sounds ?? {})), [v.sounds]);
  const save = async (next: [string, string][]) => {
    try {
      await api.setSounds(v.id, Object.fromEntries(next));
      setOpen(null);
      onSaved(await api.video(v.id));
    } catch (e) {
      ctx.notify((e as Error).message, true);
    }
  };
  const changed = JSON.stringify(rows) !== JSON.stringify(Object.entries(own));
  const off = Object.entries(own).filter(([, s]) => s === "").map(([k]) => k);
  return (
    <details className="card" style={{ padding: 14, fontSize: 13 }} open={Object.keys(own).length > 0}>
      <summary style={{ fontWeight: 600, fontSize: 15 }}>Word sounds ({Object.values(own).filter(Boolean).length})</summary>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
        <span className="muted">
          Words this video always says this way, in every scene. Click a word under a voiced scene to add one. Whole words: list each prefixed form (ה, ב, ו...).
        </span>
        {rows.map(([word, ipa], i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: i ? `1px solid ${UI.quiet}` : "none", paddingTop: i ? 6 : 0 }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span dir="rtl" lang="he" style={{ width: 80, fontSize: 15 }}>
                {word}
              </span>
              <b dir="rtl" lang="he" style={{ flex: 1, fontSize: 17, color: ipa ? UI.ink : UI.muted, fontWeight: 500 }}>
                {ipa ? shownSounds(ipa) : shared[word] ? "off here" : "-"}
              </b>
              {ipa !== "" && (
                <button type="button" className="linkbtn" style={{ fontSize: 12 }} onClick={() => setOpen(open === i ? null : i)}>
                  {open === i ? "done" : "edit"}
                </button>
              )}
              <Button small kind="ghost" label={`Remove ${word}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                ✕
              </Button>
            </div>
            {open === i && <SoundEditor ipa={ipa} seed={word} onChange={(x) => setRows(rows.map((r, j) => (j === i ? [r[0], x] : r)))} />}
          </div>
        ))}
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input dir="rtl" lang="he" aria-label="New word" placeholder="a word" value={adding} onChange={(e) => setAdding(e.target.value)} style={{ flex: 1, minWidth: 0, padding: "3px 6px" }} />
          <Button
            small
            disabled={!adding.trim() || rows.some(([w]) => w === adding.trim())}
            onClick={() => {
              const word = adding.trim().replace(/[\u05B0-\u05C7]/g, "");
              // Starts from the word's letters; pick the vowels below.
              setRows([...rows, [word, tilesToIpa(tilesFromHebrew(adding))]]);
              setOpen(rows.length);
              setAdding("");
            }}
          >
            Add
          </Button>
        </div>
        {changed && (
          <div style={{ display: "flex", gap: 6 }}>
            <Button small kind="primary" onClick={() => save(rows.map(([w, s]) => [w.trim(), s]))}>
              Save the word list
            </Button>
            <Button
              small
              kind="ghost"
              onClick={() => {
                setRows(Object.entries(own));
                setOpen(null);
              }}
            >
              Undo
            </Button>
          </div>
        )}
        <details>
          <summary className="muted">
            Shared by every Hebrew video: {Object.keys(shared).length} words{off.length ? `, ${off.length} off here` : ""}
          </summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 4, maxHeight: 220, overflowY: "auto" }}>
            {Object.entries(shared).map(([word, ipa]) => {
              const isOff = own[word] === "";
              const overridden = !!own[word];
              return (
                <div key={word} style={{ display: "flex", gap: 6, alignItems: "center", opacity: isOff || overridden ? 0.55 : 1 }}>
                  <span dir="rtl" lang="he" style={{ width: 80, fontSize: 14 }}>
                    {word}
                  </span>
                  <span dir="rtl" lang="he" style={{ flex: 1, fontSize: 15 }}>
                    {shownSounds(ipa)}
                  </span>
                  {!overridden && (
                    <button
                      type="button"
                      className="linkbtn"
                      style={{ fontSize: 12 }}
                      title={isOff ? "Say it this way again" : "This video says the word as the voice would on its own"}
                      onClick={() => save(isOff ? Object.entries(own).filter(([w]) => w !== word) : [...Object.entries(own), [word, ""]])}
                    >
                      {isOff ? "turn on" : "turn off"}
                    </button>
                  )}
                </div>
              );
            })}
            <span className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              The shared list is <code>scripts/lib/he-sounds.json</code>; a word in this video's list wins over it.
            </span>
          </div>
        </details>
      </div>
    </details>
  );
};
