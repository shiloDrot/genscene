// A Hebrew word as the dashboard edits its sounds: a row of letters, each
// with a vowel (a e i o u, or none), and one stressed letter. Turned into the
// sounds (IPA) the voices read, and back, so nobody has to type IPA.
//
// The letters spell sounds, the way the voice's "read as" line does
// (ipa-hebrew.mjs): בּ b / ב v, כּ k / כ ח ch, פּ p / פ f, שׁ sh / שׂ ס s,
// א ע a glottal stop, ר the Hebrew r. Like plain Hebrew spelling:
//   - ו with o or u is just that vowel (holam, shuruk); a ו or י with no
//     vowel after o/u or i is a vowel letter and silent;
//   - א ע with no vowel are silent (but a glottal stop before וֹ / וּ);
//   - a final ה with no vowel is silent.
// Stress: one letter's vowel; when none is picked, the last vowel.

const VOWEL_MARKS = {
  "\u05B7": "a", // patah
  "\u05B8": "a", // kamatz
  "\u05B2": "a", // hataf patah
  "\u05B6": "e", // segol
  "\u05B5": "e", // tsere
  "\u05B1": "e", // hataf segol
  "\u05B4": "i", // hiriq
  "\u05B9": "o", // holam
  "\u05BA": "o", // holam haser for vav
  "\u05B3": "o", // hataf kamatz
  "\u05BB": "u", // kubutz
};
const MARK_OF = { a: "\u05B7", e: "\u05B6", i: "\u05B4", o: "\u05B9", u: "\u05BB" };
const DAGESH = "\u05BC";
const SHIN_DOT = "\u05C1";
const SIN_DOT = "\u05C2";
const GERESH = /[\u05F3'’`]/;
const IS_LETTER = /[\u05D0-\u05EA]/;

/** Letters with two sounds, by a dot: [without, with]. */
export const DOTTED = { ב: ["v", "b"], כ: ["χ", "k"], ך: ["χ", "k"], פ: ["f", "p"], ף: ["f", "p"] };
const SOUND = { א: "ʔ", ג: "ɡ", ד: "d", ה: "h", ו: "v", ז: "z", ח: "χ", ט: "t", י: "j", ל: "l", מ: "m", ם: "m", נ: "n", ן: "n", ס: "s", ע: "ʔ", צ: "ts", ץ: "ts", ק: "k", ר: "ʁ", ת: "t" };
const WITH_GERESH = { "צ׳": "tʃ", "ץ׳": "tʃ", "ג׳": "dʒ", "ז׳": "ʒ" };

/**
 * @typedef {{ letter: string, vowel: "" | "a" | "e" | "i" | "o" | "u", dagesh?: boolean, sin?: boolean }} Tile
 */

/** Hebrew letters (niqqud or not) -> tiles. Anything else is skipped. */
export function tilesFromHebrew(text) {
  /** @type {Tile[]} */
  const tiles = [];
  for (const ch of String(text).normalize("NFD")) {
    const t = tiles.at(-1);
    if (IS_LETTER.test(ch)) tiles.push({ letter: ch, vowel: "" });
    else if (!t) continue;
    else if (GERESH.test(ch) && "צץגז".includes(t.letter)) t.letter += "׳";
    else if (ch === DAGESH) {
      if (t.letter === "ו" && !t.vowel) t.vowel = "u"; // shuruk
      else if (DOTTED[t.letter]) t.dagesh = true;
    } else if (ch === SIN_DOT && t.letter === "ש") t.sin = true;
    else if (ch === SHIN_DOT) continue;
    else if (VOWEL_MARKS[ch]) t.vowel = VOWEL_MARKS[ch];
  }
  return tiles;
}

/** What each tile says: [consonant, vowel] ("" for none: both empty is a silent letter). */
export function sounds(tiles) {
  return tiles.map((t, i) => {
    const prev = tiles[i - 1];
    const next = tiles[i + 1];
    const v = t.vowel;
    if (t.letter === "ו") {
      if (v === "o" || v === "u") return ["", v];
      if (!v && (prev?.vowel === "o" || prev?.vowel === "u")) return ["", ""];
      return ["v", v];
    }
    if (t.letter === "י" && !v && prev?.vowel === "i") return ["", ""];
    if ((t.letter === "א" || t.letter === "ע") && !v) return [next?.letter === "ו" && (next.vowel === "o" || next.vowel === "u") ? "ʔ" : "", ""];
    if (t.letter === "ה" && !v && i === tiles.length - 1) return ["", ""];
    const c = WITH_GERESH[t.letter] ?? (DOTTED[t.letter] ? DOTTED[t.letter][t.dagesh ? 1 : 0] : t.letter === "ש" ? (t.sin ? "s" : "ʃ") : SOUND[t.letter] ?? "");
    return [c, v];
  });
}

/** The tiles that carry a vowel, by index - where stress can go. */
export function vowelTiles(tiles) {
  return sounds(tiles).flatMap(([, v], i) => (v ? [i] : []));
}

/** Tiles -> IPA. `stress`: the index of the stressed tile (else the last vowel). */
export function tilesToIpa(tiles, stress = null) {
  const s = sounds(tiles);
  const vowels = vowelTiles(tiles);
  const at = stress !== null && vowels.includes(stress) ? stress : vowels.at(-1);
  return s.map(([c, v], i) => c + (v && i === at ? "ˈ" : "") + v).join("");
}

/** Tiles -> Hebrew letters with niqqud, to show. */
export function tilesToHebrew(tiles) {
  return tiles
    .map((t) => {
      let out = t.letter.replace("׳", "");
      if (t.dagesh && DOTTED[t.letter]) out += DAGESH;
      if (t.letter === "ש") out += t.sin ? SIN_DOT : SHIN_DOT;
      if (t.letter === "ו" && t.vowel === "u") out += DAGESH;
      else if (t.vowel) out += MARK_OF[t.vowel];
      return out + (t.letter.endsWith("׳") ? "׳" : "");
    })
    .join("");
}

/**
 * One word's IPA -> tiles and stressed tile, through its "read as" spelling
 * (`hebrew`, from ipaToHebrew). The stress is the IPA's own when the vowels
 * line up, else null (the last vowel).
 */
export function tilesFromIpa(ipa, hebrew) {
  const tiles = tilesFromHebrew(hebrew);
  const vowels = vowelTiles(tiles);
  const core = ipa.replace(/ˌ/g, "");
  const count = (core.match(/[aeiou]/g) ?? []).length;
  const mark = core.indexOf("ˈ");
  const before = mark < 0 ? -1 : (core.slice(0, mark).match(/[aeiou]/g) ?? []).length;
  const stress = mark >= 0 && count === vowels.length ? vowels[before] ?? null : null;
  return { tiles, stress };
}
