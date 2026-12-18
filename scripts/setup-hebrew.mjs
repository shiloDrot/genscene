// One-time setup of a Hebrew voice, in tools/ (gitignored):
//
//   npm run setup-hebrew              # Piper "Noa" (~180 MB), the default voice
//   npm run setup-hebrew -- --blue    # BlueTTS, 15 more voices (~1.5 GB)
//
// Piper Noa:
// 1. a Python environment, tools/.venv-piper, with piper-tts (the engine,
//    GPL-3.0 - run as a separate program, GenScene stays MIT) and
//    renikud-onnx (Hebrew -> IPA, CC BY 4.0) - ~100 MB, no torch;
// 2. the voice, Piper "Noa" (thewh1teagle/piper-he-noa, CC BY 4.0, ~77 MB),
//    and renikud's model, into tools/piper-voices/.
//
// BlueTTS (--blue):
// 1. a Python 3.12+ environment, tools/.venv-blue, with blue-onnx (MIT) and
//    its Hebrew front end (renikud-plus, MIT; hebrew-num2words, Apache-2.0) -
//    its own environment, as renikud-plus and renikud-onnx share a module name;
// 2. the BlueV3 model (notmax123/BlueV3-onnx, pinned) into tools/blue/: the
//    graphs it runs on a CPU (MIT, but the audio decoder is OpenRAIL-M - use
//    restrictions, see docs/hebrew.md), the RenikudPlus Hebrew model
//    (Apache-2.0, ~1.2 GB), the English rules for English words, and 15
//    voices (CC BY 4.0).
//
// Nothing is gated: no account or token. Safe to run again - it skips what
// is already there. See docs/hebrew.md.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tools = path.join(root, "tools");
const blue = process.argv.includes("--blue");

const run = (cmd, args, opts = {}) => {
  console.log(`> ${[cmd, ...args].join(" ")}`);
  const r = spawnSync(cmd, args, { stdio: "inherit", ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    console.error(`failed (exit ${r.status})`);
    process.exit(r.status ?? 1);
  }
};
const venvPython = (venv) => [path.join(venv, "Scripts", "python.exe"), path.join(venv, "bin", "python")].find((p) => fs.existsSync(p));
const versionOk = (cmd, min) => spawnSync(cmd, ["-c", `import sys; sys.exit(sys.version_info < ${min})`], { stdio: "ignore" }).status === 0;

/** The environment's Python, making `venv` first (with a system Python of at least `min`, e.g. "(3, 12)"). */
const ensureVenv = (venv, min, need) => {
  let python = venvPython(venv);
  if (!python) {
    const system = ["python3", "python", "py"].find((c) => versionOk(c, min));
    if (!system) {
      console.error(`Python ${need}+ is needed for this Hebrew voice: https://www.python.org/downloads/`);
      process.exit(1);
    }
    run(system, ["-m", "venv", venv]);
    python = venvPython(venv);
  }
  return python;
};
const has = (python, mod) => spawnSync(python, ["-c", `import ${mod}`], { stdio: "ignore" }).status === 0;

if (blue) setupBlue();
else setupPiper();

function setupPiper() {
  const venv = path.join(tools, ".venv-piper");
  const voices = path.join(tools, "piper-voices");
  const PACKAGES = ["piper-tts==1.9.0", "renikud-onnx==0.1.1", "huggingface_hub"];
  // [Hugging Face repo, file in it, saved as]
  const FILES = [
    ["thewh1teagle/piper-he-noa", "he_IL-noa-medium.onnx", "he_IL-noa-medium.onnx"],
    ["thewh1teagle/piper-he-noa", "he_IL-noa-medium.onnx.json", "he_IL-noa-medium.onnx.json"],
    ["renikud/renikud", "model.onnx", "renikud.onnx"],
  ];
  fs.mkdirSync(voices, { recursive: true });

  // 1. Python environment.
  const python = ensureVenv(venv, "(3, 10)", "3.10");
  if (!["piper_tts", "renikud_onnx", "huggingface_hub"].every((m) => has(python, m))) run(python, ["-m", "pip", "install", ...PACKAGES]);

  // 2. Models.
  const missing = FILES.filter(([, , as]) => !fs.existsSync(path.join(voices, as)));
  if (missing.length) {
    const code = [
      "import os, shutil, sys",
      'os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")',
      "from huggingface_hub import hf_hub_download",
      "for repo, name, dest in zip(sys.argv[1::3], sys.argv[2::3], sys.argv[3::3]):",
      "    shutil.copy(hf_hub_download(repo, name), dest)",
      "    print(dest)",
    ].join("\n");
    run(python, ["-c", code, ...missing.flatMap(([repo, name, as]) => [repo, name, path.join(voices, as)])]);
  } else console.log("tools/piper-voices: already there");

  run(python, ["-I", "-X", "utf8", path.join(root, "scripts", "tts-hebrew.py"), "--voice", path.join(voices, "he_IL-noa-medium.onnx"), "--g2p", path.join(voices, "renikud.onnx"), "--check"]);
  console.log('\nHebrew voice ready. Make a video with "lang": "he" in its voiceover.json, then npm run voice -- <id>.');
}

function setupBlue() {
  const venv = path.join(tools, ".venv-blue");
  const bundle = path.join(tools, "blue");
  // blue-onnx pins onnxruntime to the range its release was checked with.
  const PACKAGES = ["blue-onnx[hebrew]==3.1.0", "renikud-plus==0.6.0", "soundfile", "huggingface_hub"];
  const REPO = "notmax123/BlueV3-onnx";
  const REVISION = "e9fbcd90b01e0f265c176ce00533bb14fc329944";
  // What runs on a CPU: the int8 step model (no float32 copy), no voice-cloning
  // encoder, and German / Italian rules without their CC BY-SA lexicons.
  const PATTERNS = [
    "LICENSE*",
    "onnx/text_encoder.onnx",
    "onnx/duration_predictor_style.onnx",
    "onnx/vector_estimator.int8.onnx",
    "onnx/vocoder.onnx",
    "onnx/*.json",
    "onnx/*.npz",
    "frontend/renikud/*",
    "frontend/polyg2p_data_nolex/*",
    "voices/*.json",
  ];

  // 1. Python environment.
  const python = ensureVenv(venv, "(3, 12)", "3.12");
  if (!["blue_onnx", "renikud_onnx", "soundfile", "huggingface_hub"].every((m) => has(python, m))) run(python, ["-m", "pip", "install", ...PACKAGES]);

  // 2. Model (snapshot_download skips files already there).
  const code = [
    "import os, sys",
    'os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")',
    "from huggingface_hub import snapshot_download",
    "snapshot_download(sys.argv[1], revision=sys.argv[2], local_dir=sys.argv[3], allow_patterns=sys.argv[4:])",
  ].join("\n");
  run(python, ["-c", code, REPO, REVISION, bundle, ...PATTERNS]);

  run(python, ["-I", "-X", "utf8", path.join(root, "scripts", "tts-hebrew-blue.py"), "--bundle", bundle, "--voice", "maya", "--check"]);
  console.log('\nBlueTTS ready. Pick a "he_blue_..." voice for a Hebrew video in the dashboard, or npm run voice -- <id> --voice he_blue_maya.');
  console.log("Its audio decoder is OpenRAIL-M: say in the video's description that the voice is AI-generated (docs/hebrew.md).");
}
