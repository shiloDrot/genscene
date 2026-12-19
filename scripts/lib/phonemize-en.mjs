// English words -> IPA with Kokoro's own reader (the `phonemizer` package,
// espeak-ng compiled to WebAssembly, Apache-2.0), for tts-hebrew-blue.py when
// BlueTTS's own English reader (polyg2p, a native DLL) can't load - for
// example when Windows Smart App Control blocks it. Both give espeak-style IPA.
//
// One JSON string per stdin line -> one JSON string (its IPA) per stdout line.
import readline from "node:readline";
import { phonemize } from "phonemizer";

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of rl) {
  if (!line.trim()) continue;
  const text = JSON.parse(line);
  const ipa = (await phonemize(text, "en-us")).join(" ");
  process.stdout.write(JSON.stringify(ipa) + "\n");
}
