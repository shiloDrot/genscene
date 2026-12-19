// Talks to the dashboard's server side (scripts/lib/dashboard.mjs).

export type Stage = "ok" | "todo" | "stale" | "failed" | "none";
export type StageName = "script" | "voice" | "screens" | "code" | "check" | "render";
export type Stages = Record<StageName, Stage>;

export type VideoSummary = {
  id: string;
  /** The name as typed when it was made ("How DNS works"), if any; the id is its slug. */
  title: string | null;
  /** The folder it is listed in ("folder" in voiceover.json; "/" nests), or null. */
  folder: string | null;
  /** The video's language ("en", or "he" for Hebrew: right to left, voiced by Piper Noa or BlueTTS). */
  lang: string;
  /** Whether the video shows subtitles ("captions": false in voiceover.json turns them off). */
  captions: boolean;
  /** The voices this video can use (they depend on its language). */
  voices: string[];
  sceneCount: number;
  seconds: number;
  estimated: boolean;
  stages: Stages;
  poster: string | null;
  registered: boolean;
  component: string | null;
  /** No scene has a picture yet: every scene shows its words. */
  draft: boolean;
  /** Scenes whose key the scene code has (the rest show their words). */
  builtCount: number;
};

export type Scene = {
  key: string;
  /** The scene code has a picture for this key. */
  built: boolean;
  text: string;
  caption?: string;
  starts?: number[];
  seconds: number | null;
  estimate: boolean;
  voice: "ok" | "missing" | "changed";
  /** The scene's own voice and speed (voiceover.json); unset ones use the video's default. */
  own: { voice?: string; speed?: number };
  /** What its WAV was made with, when known. */
  voicedWith: { voice: string; speed: number } | null;
  start: number;
  frames: number;
  wav: string | null;
};

export type Rect = { x: number; y: number; w: number; h: number };
export type Capture = {
  name: string;
  url: string;
  png: string | null;
  time: number | null;
  meta: { width: number; height: number; marks: Record<string, Rect> } | null;
};

export type RunResult = { ok: boolean; code: number; time: number; scene: string | null; output: string };

export type VideoDetail = VideoSummary & {
  scenes: Scene[];
  totalFrames: number;
  voice: { voice: string; speed: number } | null;
  captures: Capture[];
  check: RunResult | null;
  describe: RunResult | null;
  render: { file: string; poster: string | null; time: number; bytes: number } | null;
  shots: string[] | null;
};

export type JobStatus = "queued" | "running" | "cancelling" | "ok" | "failed" | "cancelled";
export type Usage = { input: number; write5m: number; write1h: number; read: number; output: number };
export type WorkTotal = { requests: number; wallMs: number; activeMs: number; apiCalls: number; usage: Usage; cost: number; astra: number };
export type WorkRequest = { start: string; end: string; wallMs: number; activeMs: number; prompt: string; videos: string[]; models: string[]; apiCalls: number; usage: Usage; cost: number; astra: number; priced: boolean };
/** From Claude Code's local logs: each request that worked on a video, priced at Claude's and at GPT Astra's API rates. */
export type WorkStats = { pricesAsOf: string; compare: { name: string; model: string }; missing?: string; requests: WorkRequest[]; total: WorkTotal; unknownModels: string[] };

export type Job = {
  n: number;
  cmd: string;
  id?: string;
  label: string;
  status: JobStatus;
  code?: number;
  progress: number | null;
  queued: number;
  started?: number;
  ended?: number;
};

export type JobOptions = {
  voice?: string;
  speed?: number;
  only?: string[] | string;
  describe?: boolean;
  scene?: string;
  hardware?: boolean;
  /** publish: encode every scene again instead of reusing unchanged ones. */
  fresh?: boolean;
};

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: method === "GET" ? {} : { "Content-Type": "application/json", "X-Explainer": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: res.statusText }));
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data as T;
}

export const api = {
  videos: () => call<{ videos: VideoSummary[]; voices: string[]; root: string }>("GET", "/api/videos"),
  create: (id: string, title: string, text: string, lang = "en") => call<{ id: string }>("POST", "/api/videos", { id, title, text, lang }),
  video: (id: string) => call<VideoDetail>("GET", `/api/videos/${id}`),
  saveVoiceover: (id: string, scenes: { key: string; text: string; caption?: string; voice?: string; speed?: number }[]) => call("PUT", `/api/videos/${id}/voiceover`, { scenes }),
  setFolder: (id: string, folder: string) => call("PUT", `/api/videos/${id}/folder`, { folder }),
  /** Lists these videos (everything in one folder) in this order: videos/order.json. */
  setOrder: (ids: string[]) => call("PUT", "/api/order", { ids }),
  setCaptions: (id: string, captions: boolean) => call("PUT", `/api/videos/${id}/captions`, { captions }),
  jobs: () => call<{ jobs: (Job & { log: string })[] }>("GET", "/api/jobs"),
  run: (cmd: string, id?: string, options?: JobOptions) => call<Job>("POST", "/api/jobs", { cmd, id, options }),
  cancel: (n: number) => call("POST", `/api/jobs/${n}/cancel`, {}),
  stats: (id: string) => call<WorkStats>("GET", `/api/videos/${id}/stats`),
  voiceSamples: () => call<{ samples: { voice: string; url: string }[] }>("GET", "/api/voice-samples"),
};

export const fmtTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
export const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};
