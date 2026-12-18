#!/usr/bin/env python3
"""
Hebrew voice for `npm run voice`, run by scripts/tts-kokoro.mjs for a video
with "lang": "he". Not meant to be run by hand.

Voice: Piper "Noa" (https://huggingface.co/thewh1teagle/piper-he-noa, CC BY 4.0)
on piper-tts (GPL-3.0, run here as a separate program). Hebrew -> IPA with
renikud (https://github.com/renikud/renikud, CC BY 4.0), the phoneme
convention Noa was trained on. All set up in tools/ by `npm run setup-hebrew`.
See docs/hebrew.md.

stdin:  {"items": [{"key": "hook", "text": "...", "out": ".../hook.wav"}, ...]}
        `text` may hold [[...]] - IPA passed to the voice as is, for a word
        renikud reads wrong.
stdout: one JSON line per item, when its WAV is written:
        {"key": "hook", "seconds": 4.81, "phonemes": "<IPA it read>", "unread": "20 API"}
        ("unread": digits and Latin words outside [[...]] - renikud passes them
        through unchanged, and Noa never learned to say them.)
Anything else goes to stderr.

    tts-hebrew.py --voice <he_IL-noa-medium.onnx> --g2p <renikud.onnx> [--speed 1]
    tts-hebrew.py --voice <he_IL-noa-medium.onnx> --g2p <renikud.onnx> --check   # setup test
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import wave
from pathlib import Path

# Windows without developer mode can't symlink in the HF cache; it still works.
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

# A short pause between sentences (Piper voices each sentence separately).
GAP_SECONDS = 0.25
SENTENCE_END = re.compile(r"(?<=[.!?])\s+")
RAW_IPA = re.compile(r"\[\[(.+?)\]\]")


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load(voice_path: str, g2p_path: str | None):
    import logging

    from piper_tts import PiperVoice
    from renikud_onnx import G2P

    # Piper logs each unknown symbol; this script reports them per scene instead.
    logging.getLogger("piper_tts").setLevel(logging.ERROR)
    logging.getLogger("piper").setLevel(logging.ERROR)
    voice = PiperVoice.load(voice_path)
    # voice.synthesize() is given IPA from renikud (the phonemes Noa was trained
    # on; Piper's own Hebrew front end uses Nakdimon), so its phonemize step only
    # splits sentences, one phoneme per character.
    voice.phonemize = lambda ipa: [list(s) for s in SENTENCE_END.split(ipa.strip()) if s.strip()]
    return voice, G2P(g2p_path)


def to_ipa(g2p, text: str) -> str:
    """Hebrew -> stressed IPA with renikud; [[...]] parts pass through as is."""
    out, at = [], 0
    for m in RAW_IPA.finditer(text):
        if text[at : m.start()].strip():
            out.append(g2p.phonemize(text[at : m.start()]))
        elif text[at : m.start()]:
            out.append(" ")
        out.append(m.group(1))
        at = m.end()
    if text[at:].strip():
        out.append(g2p.phonemize(text[at:]))
    return re.sub(r"\s+", " ", "".join(out)).strip()


def check(voice_path: str, g2p_path: str | None) -> None:
    for p in (voice_path, g2p_path):
        if p and not Path(p).exists():
            sys.exit(f"missing {p} (npm run setup-hebrew)")
    voice, g2p = load(voice_path, g2p_path)
    ipa = to_ipa(g2p, "ככה עובד מטמון.")
    unknown = sorted({c for c in ipa if c not in voice.config.phoneme_id_map})
    if unknown:
        sys.exit(f"renikud gave sounds the voice doesn't know: {unknown}")
    audio = b"".join(c.audio_int16_bytes for c in voice.synthesize(ipa))
    log(f"ok: {ipa}  ({len(audio) / 2 / voice.config.sample_rate:.1f}s of audio)")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True, help="he_IL-noa-medium.onnx (its .onnx.json next to it)")
    ap.add_argument("--g2p", help="renikud model.onnx (fetched from Hugging Face when left out)")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    if args.check:
        check(args.voice, args.g2p)
        return

    items = json.load(sys.stdin)["items"]
    from piper_tts import SynthesisConfig

    log("loading Piper Noa + renikud ...")
    voice, g2p = load(args.voice, args.g2p)
    rate = voice.config.sample_rate
    config = SynthesisConfig(length_scale=1 / args.speed)
    gap = b"\0\0" * int(GAP_SECONDS * rate)

    for item in items:
        ipa = to_ipa(g2p, item["text"].strip())
        unread = re.findall(r"[0-9]+|[A-Za-z]+", RAW_IPA.sub(" ", item["text"]))
        chunks = [c.audio_int16_bytes for c in voice.synthesize(ipa, syn_config=config)]
        if not chunks:
            sys.exit(f"{item['key']}: no audio - is the text Hebrew?")
        audio = gap.join(chunks)
        with wave.open(item["out"], "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(audio)
        result = {"key": item["key"], "seconds": len(audio) / 2 / rate, "phonemes": ipa}
        if unread:
            result["unread"] = " ".join(dict.fromkeys(unread))
        print(json.dumps(result, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
