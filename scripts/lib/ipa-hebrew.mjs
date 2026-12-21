// How a Hebrew voice read a scene, in Hebrew letters with niqqud instead of
// IPA, so a Hebrew speaker can check it at a glance (בַּיוֹם vs בֶּיוֹם).
//
// It spells sounds, not words: כ is always "χ" and כּ "k", ב "v" and בּ "b",
// א stands for a glottal stop or a bare vowel, ת for t and ס for s. English
// words (IPA the Hebrew letters can't spell) are shown as they are written in
// the text, in order; if the count doesn't match, as IPA.

const VOWELS = { a: "\u05B7", e: "\u05B6", i: "\u05B4\u05D9" }; // patah, segol, hiriq + yod (full spelling)
const DAGESH = "\u05BC";
const SHVA = "\u05B0";
const SHIN = "\u05E9\u05C1";
// Longest first.
const CONSONANTS = [
  ["ts", "צ"],
  ["dʒ", "ג׳"],
  // No "tʃ" -> צ׳: in a Hebrew word it is ת + ש (תשובה, tʃuvˈa), far more common than צ׳.
  ["ʧ", "צ׳"],
  ["ʤ", "ג׳"],
  ["ʒ", "ז׳"],
  ["ʔ", "א"],
  ["b", "ב" + DAGESH],
  ["v", "ב"],
  ["w", "ו"],
  ["ɡ", "ג"],
  ["g", "ג"],
  ["d", "ד"],
  ["h", "ה"],
  ["z", "ז"],
  ["χ", "כ"],
  ["x", "כ"],
  ["t", "ת"],
  ["j", "י"],
  ["k", "כ" + DAGESH],
  ["l", "ל"],
  ["m", "מ"],
  ["n", "נ"],
  ["s", "ס"],
  ["p", "פ" + DAGESH],
  ["f", "פ"],
  ["ʁ", "ר"],
  ["r", "ר"],
  ["ʃ", SHIN],
];
const FINAL = { כ: "ך", מ: "ם", נ: "ן", פ: "ף", צ: "ץ" };
const HEBREW_IPA = /^[aeiouʔbvwɡgdhzχxtjklmnspfʁrʃʒʧʤˈ]+$/;
const PREFIXES = new Set(["ha", "ba", "be", "ve", "la", "le", "me", "ʃe", "ka", "ke"]);

/** One word of Hebrew IPA -> Hebrew letters with niqqud. */
function word(ipa, beforeEnglish = false) {
  const w = ipa.replace(/[ˈˌ]/g, "");
  const units = []; // { c: letters or null, v: vowel or null }
  for (let i = 0; i < w.length; ) {
    const ch = w[i];
    if ("aeiou".includes(ch)) {
      const last = units.at(-1);
      if (last && last.c !== null && last.v === null) last.v = ch;
      else units.push({ c: null, v: ch, after: last?.v });
      i++;
      continue;
    }
    const hit = CONSONANTS.find(([k]) => w.startsWith(k, i));
    if (!hit) return null;
    units.push({ c: hit[1], v: null, ipa: hit[0] });
    i += hit[0].length;
  }
  let out = "";
  units.forEach((u, n) => {
    const isLast = n === units.length - 1;
    let c = u.c;
    // A bare vowel at the start: א, except u - the prefix "and" (וּ); with a glottal stop it is אוּ.
    if (c === null) c = n === 0 && u.v === "u" ? "" : u.after === "i" ? "י" : u.after === "u" || u.after === "o" ? "ו" : "א";
    else if (u.ipa === "v" && n === 0 && u.v === "e") c = "ו"; // the prefix "and"
    if (u.v === null) {
      if (u.ipa === "j") out += "י";
      else if (isLast) out += FINAL[c[0]] ? FINAL[c[0]] + c.slice(1) : c;
      else out += c + SHVA;
    } else if (u.v === "o") out += c + "וֹ";
    else if (u.v === "u") out += c + "וּ";
    else out += c + VOWELS[u.v];
  });
  // A word ending in a or e is written with a final ה (זה, ככה), except a
  // prefix the voice reads apart before an English word (ב-database).
  if (/[ae]$/.test(w) && !PREFIXES.has(w) && !beforeEnglish) out += "ה";
  return out;
}

/**
 * The reading, word by word: each IPA word as `shown` (Hebrew letters with
 * niqqud, or the English word), with the punctuation around it, and its
 * sounds `ipa` (no punctuation). `text` is what the voice was given (a
 * scene's `say` or `text`): its Latin words stand in for the English parts.
 * A token that is only punctuation is `{ pre, shown: "", ipa: "", post }`.
 */
export function ipaWords(ipa, text = "") {
  const latin = text.replace(/\[\[.*?\]\]/g, " ").match(/[A-Za-z][A-Za-z0-9'’-]*/g) ?? [];
  const tokens = ipa.split(/\s+/).filter(Boolean);
  const parts = tokens.map((t) => {
    const [, pre, core, post] = t.match(/^([^\p{L}ˈˌ]*)(.*?)([^\p{L}ˈˌ]*)$/u);
    return { pre, core, post, english: core !== "" && !HEBREW_IPA.test(core) };
  });
  const english = parts.filter((p) => p.english);
  const useLatin = english.length === latin.length;
  let k = 0;
  return parts.map(({ pre, core, post, english: en }, n) => {
    if (core === "") return { pre, shown: "", ipa: "", post };
    const next = parts.slice(n + 1).find((p) => p.core !== "");
    const shown = en ? (useLatin ? latin[k++] : core) : word(core, !post && next?.english) ?? core;
    return { pre, shown, ipa: core, post };
  });
}

/** The whole reading, as one line (see ipaWords). */
export function ipaToHebrew(ipa, text = "") {
  return ipaWords(ipa, text)
    .map((w) => w.pre + w.shown + w.post)
    .join(" ")
    .replace(/ ([.,!?;:])/g, "$1");
}
