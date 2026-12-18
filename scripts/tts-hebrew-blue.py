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

        return BlueTTS(onnx_dir=str(Path(bundle, "onnx")), style_json=str(style), precision="int8")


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

    np.random.seed(SEED)
    with contextlib.redirect_stdout(sys.stderr):
        audio, rate = tts.synthesize(f"<he>{ipa}</he>", lang="he", speed=speed, text_is_phonemes=True)
    return audio, rate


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
