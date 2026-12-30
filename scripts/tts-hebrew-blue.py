#!/usr/bin/env python3
"""
BlueTTS Hebrew voices for `npm run voice`, run by scripts/tts-kokoro.mjs for a
video with "lang": "he" and a `he_blue_<name>` voice. Not meant to be run by hand.

BlueTTS (https://github.com/maxmelichov/BlueTTS, code MIT) with the BlueV3
model (https://huggingface.co/notmax123/BlueV3-onnx): MIT, except its audio
decoder (BigScience OpenRAIL-M - use restrictions, see docs/hebrew.md); voices
CC BY 4.0 (LibriTTS-R); Hebrew -> IPA with RenikudPlus (Apache-2.0). It reads
numbers, dates and English words itself. All set up in tools/ by
`npm run setup-hebrew -- --blue`. See docs/hebrew.md.

Same contract as tts-hebrew.py:

stdin:  {"items": [{"key": "hook", "text": "...", "out": ".../hook.wav"}, ...]}
        `text` may hold [[...]] - IPA passed to the voice as is, for a word
        RenikudPlus reads wrong.
stdout: one JSON line per item, when its WAV is written:
        {"key": "hook", "seconds": 4.81, "phonemes": "<IPA it read>"}
Anything else goes to stderr.

    tts-hebrew-blue.py --bundle <tools/blue> --voice maya [--speed 1]
    tts-hebrew-blue.py --bundle <tools/blue> --voice maya --check   # setup test
"""
from __future__ import annotations

import argparse
import contextlib
import json
import os
import re
import sys
from pathlib import Path

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
# German / Italian rules only: the bundle's CC BY-SA lexicons are not downloaded.
os.environ["BLUE_G2P_NOLEX"] = "1"

RAW_IPA = re.compile(r"\[\[(.+?)\]\]")
LANG_TAG = re.compile(r"</?he>")
# Fixed noise per scene, so voicing the same text again gives the same audio.
SEED = 1234
# BlueTTS times each piece of a long scene (about 300 sounds) on its own, and a
# long piece comes out much faster than a short one (51 vs 66 ms a sound at
# speed 0.9), so the last sentence of a long scene dragged. One fixed pace (the
# short pieces' natural pace, seconds a sound before --speed) keeps it even.
# But the model only gets a piece's total length and spreads the words over it
# itself: a 284-sound piece that would take 13.9 s, held to the fixed pace's
# 17.9 s, drifted in speed halfway and said a word twice. So a scene is voiced
# in pieces of whole sentences up to this many sounds (a longer sentence is cut
# at a comma), where the natural pace and the fixed one agree (61-65 ms vs 63).
PIECE = 150
# A fixed time per sound was still uneven: every piece also has about 0.4 s of
# its own (breath and the pauses at its ends), whatever its length. Measured on
# maya over 209 pieces of five videos, the natural length is 0.40 s + 0.058 s a
# sound (to within 6%). Holding a piece to PACE a sound squeezed that 0.4 s into
# a short piece - chapter titles and short last sentences came out up to 24%
# faster - and stretched long ones by up to 10%. So a piece is held to
# OVERHEAD + PACE a sound instead: the same speech rate in every piece.
OVERHEAD = 0.40
PACE = 0.058


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load(bundle: str, voice: str):
    style = Path(bundle, "voices", f"{voice}.json")
    if not style.exists():
        names = sorted(p.stem for p in Path(bundle, "voices").glob("*.json"))
        sys.exit(f"no BlueTTS voice {voice!r} (have: {', '.join(names)})")
    # blue_onnx prints progress on stdout; stdout here is for results only.
    with contextlib.redirect_stdout(sys.stderr):
        from blue_onnx import BlueTTS

        tts = BlueTTS(onnx_dir=str(Path(bundle, "onnx")), style_json=str(style), precision="int8")
    try:
        import polyg2p  # noqa: F401  BlueTTS's English reader, loaded by BlueTTS on the first English word
    except ImportError as e:
        # A native DLL: Windows Smart App Control can refuse to load it. Read
        # English with Kokoro's reader instead (scripts/lib/phonemize-en.mjs).
        log(f"[WARN] BlueTTS's English reader can't load ({e}); reading English words with Kokoro's reader instead")
        tts.tts.g2p._poly = KokoroEnglish()
    return tts


class KokoroEnglish:
    """Stands in for polyg2p's Phonemizer (English only), through one Node process."""

    def __init__(self):
        import subprocess

        node = os.environ.get("NODE_BIN") or "node"
        helper = Path(__file__).with_name("lib") / "phonemize-en.mjs"
        self.proc = subprocess.Popen([node, str(helper)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")

    def phonemize(self, text: str, code: str) -> str:
        if code != "en":
            raise RuntimeError(f"no reader for {code!r} without polyg2p")
        self.proc.stdin.write(json.dumps(text) + "\n")
        self.proc.stdin.flush()
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("the English reader (scripts/lib/phonemize-en.mjs) stopped")
        return json.loads(line)


def to_ipa(tts, text: str) -> str:
    """Hebrew -> IPA as BlueTTS reads it (numbers and English words included);
    [[...]] parts pass through as is."""
    from blue_onnx import prepare_text_for_synthesis, tag_latin_runs

    def g2p(part: str) -> str:
        prepared = tag_latin_runs(prepare_text_for_synthesis(part, lang="he", mark_slow=False), "he")
        with contextlib.redirect_stdout(sys.stderr):
            return LANG_TAG.sub("", tts.tts.g2p.phonemize(prepared, "he")).strip()

    out, at = [], 0
    for m in RAW_IPA.finditer(text):
        if text[at : m.start()].strip():
            out.append(g2p(text[at : m.start()]))
        out.append(m.group(1))
        at = m.end()
    if text[at:].strip():
        out.append(g2p(text[at:]))
    return re.sub(r"\s+", " ", " ".join(out)).strip()


def speak(tts, ipa: str, speed: float):
    import numpy as np
    from blue_onnx import chunk_text

    np.random.seed(SEED)
    parts, rate = [], tts.sample_rate
    # The gap BlueTTS itself joins its pieces with.
    gap = np.zeros(int(float((tts.tts.release or {}).get("inference", {}).get("join_silence_s", 0.1)) * rate), dtype=np.float32)
    t = tts.tts
    for n, piece in enumerate(chunk_text(ipa, max_len=PIECE)):
        # The sounds the model counts in this piece (what pace_dpt_ref is per).
        _, mask = t.text_processor([f"<he>{piece}</he>"], ["he"], t.affricate_ligatures, t.lang_tags)
        sounds = max(float(mask.sum()), 1.0)
        with contextlib.redirect_stdout(sys.stderr):
            audio, rate = tts.synthesize(f"<he>{piece}</he>", lang="he", speed=speed, text_is_phonemes=True, pace_blend=1.0, pace_dpt_ref=(OVERHEAD + PACE * sounds) / sounds)
        parts += [gap, audio] if n else [audio]
    return np.concatenate(parts), rate


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--bundle", required=True, help="the BlueV3 bundle folder (onnx/, frontend/, voices/)")
    ap.add_argument("--voice", required=True, help="a voice in <bundle>/voices, e.g. maya")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    import soundfile as sf

    log(f"loading BlueTTS ({args.voice}) ...")
    tts = load(args.bundle, args.voice)
    if args.check:
        ipa = to_ipa(tts, "ככה עובד מטמון, עם 20 שרתים.")
        audio, rate = speak(tts, ipa, 1.0)
        log(f"ok: {ipa}  ({len(audio) / rate:.1f}s of audio)")
        return

    for item in json.load(sys.stdin)["items"]:
        ipa = to_ipa(tts, item["text"].strip())
        if not ipa:
            sys.exit(f"{item['key']}: no audio - is the text empty?")
        audio, rate = speak(tts, ipa, args.speed)
        sf.write(item["out"], audio, rate, subtype="PCM_16")
        print(json.dumps({"key": item["key"], "seconds": len(audio) / rate, "phonemes": ipa}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
