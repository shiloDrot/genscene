// Entry point of encoder.html: turns the frames the renderer captures, plus
// the voiceover, into a video file - inside the browser, with WebCodecs and
// Mediabunny. No ffmpeg needed.
//
// H.264 + AAC in an MP4 when the browser can encode them (Chrome, Edge);
// otherwise VP9 + Opus in a WebM (e.g. open-source Chromium builds).
//
// The renderer encodes a video in chunks (one per scene, without audio) and
// keeps them, so a later render re-encodes only the scenes that changed;
// join() then copies the chunks' encoded frames into one file - no
// re-encoding - and mixes in the voiceover.
import {
  ALL_FORMATS,
  AudioBufferSource,
  BufferSource,
  BufferTarget,
  canEncodeVideo,
  CanvasSource,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  VideoSource,
  WebMOutputFormat,
} from "mediabunny";

type StartOptions = { width: number; height: number; fps: number; audio: boolean; container?: "mp4" | "webm"; hardware?: boolean };

let output: Output | null = null;
let video: VideoSource | null = null;
let canvasSource: CanvasSource | null = null;
let audio: AudioBufferSource | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;
let fps = 30;
let result: string | null = null;
let hardwareAcceleration: "prefer-software" | "no-preference" = "no-preference";

const SAMPLE_RATE = 48000;

/** The container and codecs this browser can use, without starting anything. */
async function probe(o: StartOptions) {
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
  return { container: container as "mp4" | "webm", videoCodec, audioCodec, hardwareAcceleration };
}

const newOutput = (container: "mp4" | "webm") =>
  new Output({
    format: container === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target: new BufferTarget(),
  });

/** Starts a file that addFrame() fills; audio, if any, comes from addAudio(). */
async function start(o: StartOptions) {
  fps = o.fps;
  const { container, videoCodec, audioCodec } = await probe(o);
  const canvas = new OffscreenCanvas(o.width, o.height);
  ctx = canvas.getContext("2d")!;
  output = newOutput(container);
  const source = new CanvasSource(canvas, {
    codec: videoCodec,
    quality: QUALITY_HIGH,
    keyFrameInterval: 2,
    hardwareAcceleration: videoCodec === "avc" ? hardwareAcceleration : "no-preference",
  });
  video = canvasSource = source;
  output.addVideoTrack(source, { frameRate: fps });
  audio = null;
  if (audioCodec) {
    audio = new AudioBufferSource({ codec: audioCodec, quality: QUALITY_HIGH });
    output.addAudioTrack(audio);
  }
  await output.start();
  return { container, videoCodec, audioCodec, hardwareAcceleration };
}

/** Adds one picture, shown from frame `index` for `frames` frames (a run of identical frames is encoded once). */
async function addFrame(base64: string, index: number, frames = 1, type = "image/jpeg") {
  const blob = await (await fetch(`data:${type};base64,${base64}`)).blob();
  const bitmap = await createImageBitmap(blob);
  ctx!.drawImage(bitmap, 0, 0);
  bitmap.close();
  await canvasSource!.add(index / fps, frames / fps);
}

/** Thrown by join() when the chunks can't be joined without re-encoding. */
const MISMATCH = "chunks encoded differently";

const sameBytes = (a?: AllowSharedBufferSource, b?: AllowSharedBufferSource) => {
  if (!a || !b) return a === b;
  const x = ArrayBuffer.isView(a) ? new Uint8Array(a.buffer, a.byteOffset, a.byteLength) : new Uint8Array(a);
  const y = ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

/**
 * Starts a file whose video is copied from chunk files (made by start() /
 * addFrame() / finish() without audio), each placed at its start time in
 * seconds. Audio, if any, comes from addAudio(); then finish().
 */
async function join(o: StartOptions & { chunks: { url: string; start: number }[] }) {
  fps = o.fps;
  const { container, audioCodec } = await probe(o);
  const inputs = [];
  for (const c of o.chunks) {
    const res = await fetch(c.url);
    if (!res.ok) throw new Error(`chunk not found: ${c.url}`);
    const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(await res.arrayBuffer()) });
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error(`no video in chunk ${c.url}`);
    inputs.push({ track, start: c.start, config: await track.getDecoderConfig() });
  }
  const first = inputs[0];
  if (!first.config || !first.track.codec) throw new Error(`${MISMATCH}: no decoder config`);
  for (const i of inputs) {
    if (i.track.codec !== first.track.codec || i.config?.codec !== first.config.codec || !sameBytes(i.config?.description, first.config.description)) {
      throw new Error(`${MISMATCH}: ${i.config?.codec} vs ${first.config.codec}`);
    }
  }
  output = newOutput(container);
  const source = new EncodedVideoPacketSource(first.track.codec);
  video = source;
  canvasSource = null;
  output.addVideoTrack(source, { frameRate: fps });
  audio = null;
  if (audioCodec) {
    audio = new AudioBufferSource({ codec: audioCodec, quality: QUALITY_HIGH });
    output.addAudioTrack(audio);
  }
  await output.start();
  let meta: EncodedVideoChunkMetadata | undefined = { decoderConfig: first.config };
  for (const i of inputs) {
    for await (const packet of new EncodedPacketSink(i.track).packets()) {
      await source.add(packet.clone({ timestamp: packet.timestamp + i.start }), meta);
      meta = undefined;
    }
  }
  return { container };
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

Object.assign(window, { __encoder: { probe, start, join, addFrame, addAudio, finish, read, resultLength, MISMATCH, ready: true } });
