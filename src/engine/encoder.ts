// Entry point of encoder.html: turns the frames the renderer captures, plus
// the voiceover, into a video file - inside the browser, with WebCodecs and
// Mediabunny. No ffmpeg needed.
//
// H.264 + AAC in an MP4 when the browser can encode them (Chrome, Edge);
// otherwise VP9 + Opus in a WebM (e.g. open-source Chromium builds).
import {
  AudioBufferSource,
  BufferTarget,
  canEncodeVideo,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
} from "mediabunny";

type StartOptions = { width: number; height: number; fps: number; audio: boolean; container?: "mp4" | "webm"; hardware?: boolean };

let output: Output | null = null;
let video: CanvasSource | null = null;
let audio: AudioBufferSource | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;
let fps = 30;
let result: string | null = null;
let hardwareAcceleration: "prefer-software" | "no-preference" = "no-preference";

const SAMPLE_RATE = 48000;

async function start(o: StartOptions) {
  fps = o.fps;
  const size = { width: o.width, height: o.height };
  let container = o.container;
  // Software H.264 (OpenH264) unless `hardware`: hardware encoders (seen
  // with Media Foundation on Windows) are about twice as fast but can leave a
  // green line on the last row of a 1080-line frame, which they pad to 1088.
  hardwareAcceleration = !o.hardware && (await canEncodeVideo("avc", { ...size, quality: QUALITY_HIGH, hardwareAcceleration: "prefer-software" }))
    ? "prefer-software"
    : "no-preference";
  let videoCodec = container === "webm" ? null : await getFirstEncodableVideoCodec(["avc"], { ...size, quality: QUALITY_HIGH });
  if (videoCodec) container = "mp4";
  else {
    container = "webm";
    videoCodec = await getFirstEncodableVideoCodec(["vp9", "av1", "vp8"], { ...size, quality: QUALITY_HIGH });
  }
  if (!videoCodec) throw new Error("this browser can't encode video (no WebCodecs H.264/VP9/AV1/VP8 encoder)");
  const audioCodec = o.audio
    ? await getFirstEncodableAudioCodec(container === "mp4" ? ["aac", "opus"] : ["opus"], { numberOfChannels: 2, sampleRate: SAMPLE_RATE, quality: QUALITY_HIGH })
    : null;
  if (o.audio && !audioCodec) throw new Error("this browser can't encode audio (no WebCodecs AAC/Opus encoder)");

  const canvas = new OffscreenCanvas(o.width, o.height);
  ctx = canvas.getContext("2d")!;
  output = new Output({
    format: container === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target: new BufferTarget(),
  });
  video = new CanvasSource(canvas, {
    codec: videoCodec,
    quality: QUALITY_HIGH,
    keyFrameInterval: 2,
    hardwareAcceleration: videoCodec === "avc" ? hardwareAcceleration : "no-preference",
  });
  output.addVideoTrack(video, { frameRate: fps });
  if (audioCodec) {
    audio = new AudioBufferSource({ codec: audioCodec, quality: QUALITY_HIGH });
    output.addAudioTrack(audio);
  }
  await output.start();
  return { container, videoCodec, audioCodec, hardwareAcceleration };
}

async function addFrame(base64: string, index: number, type = "image/jpeg") {
  const blob = await (await fetch(`data:${type};base64,${base64}`)).blob();
  const bitmap = await createImageBitmap(blob);
  ctx!.drawImage(bitmap, 0, 0);
  bitmap.close();
  await video!.add(index / fps, 1 / fps);
}

/** Mixes each WAV at its start frame into one track as long as the video. */
async function addAudio(tracks: { src: string; startFrame: number }[], totalFrames: number) {
  if (!audio) return;
  const mix = new OfflineAudioContext(2, Math.ceil((totalFrames / fps) * SAMPLE_RATE), SAMPLE_RATE);
  for (const t of tracks) {
    const res = await fetch(t.src);
    if (!res.ok) throw new Error(`audio not found: ${t.src} - run \`npm run voice\` first`);
    const buffer = await mix.decodeAudioData(await res.arrayBuffer());
    const node = mix.createBufferSource();
    node.buffer = buffer;
    node.connect(mix.destination);
    node.start(t.startFrame / fps);
  }
  await audio.add(await mix.startRendering());
}

/** Finishes the file; returns its size. Read it with read(). */
async function finish() {
  video!.close();
  audio?.close();
  await output!.finalize();
  const buf = new Uint8Array((output!.target as BufferTarget).buffer!);
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  result = btoa(s);
  return buf.length;
}

/** The finished file as base64, in pieces (large videos don't fit one message). */
const read = (offset: number, length: number) => result!.slice(offset, offset + length);
const resultLength = () => result!.length;

Object.assign(window, { __encoder: { start, addFrame, addAudio, finish, read, resultLength, ready: true } });
