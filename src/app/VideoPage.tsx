import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { ago, api, Job, VideoDetail } from "./api";
import { folderPaths } from "../engine/folders";
import { StatsTab } from "./StatsTab";
import { ReadingLine, SayInput, SoundsCard, WordFix } from "./HebrewFix";
import { Badge, Button, DOING, doing, Mark, Progress, Prompt, Spinner, StepName, STEPS, stepDetail, stepStates, tail, UI, voiceLabel } from "./ui";

export type Ctx = {
  voices: string[];
  run: (cmd: string, id?: string, options?: Parameters<typeof api.run>[2]) => Promise<void>;
  busy: (cmd: string, id?: string) => boolean;
  /** The job running (or next in line) for this video, if any. */
  active: (id: string) => Job | null;
  notify: (text: string, bad?: boolean) => void;
  version: (id: string) => number;
  jobs: Job[];
  logs: Record<number, string>;
  /** Opens the output panel at this job. */
  showJob: (n: number) => void;
};
export const AppContext = React.createContext<Ctx>(null as unknown as Ctx);

// A video's page: three steps - voice it, make the video, watch it - and the
// Stats page (tokens and price of the Claude Code requests that made it).
type Tab = StepName | "stats";
/** Which step a running command belongs to, for the spinner on its tab. */
const STEP_OF_CMD: Record<string, Tab> = { voice: "voice", capture: "video", check: "video", publish: "video" };
/** The commands "Render" runs, in order. */
const MAKE_CMDS = ["voice", "capture", "check", "publish"];

// ---------------------------------------------------------------- drafts

/**
 * The narration as edited on this page. `uid` keeps a card's identity while
 * it moves or its key is renamed: `k:<key>` for a scene as saved, random for
 * a new one. Never sent to the server.
 */
/**
 * A scene card: `voice` / `speed` are the scene's own (unset: the video's
 * default). `say` (Hebrew): what the voice reads instead of the text.
 */
type Draft = { uid: string; key: string; text: string; caption?: string; say?: string; voice?: string; speed?: number };
const fromVideo = (v: VideoDetail): Draft[] =>
  v.scenes.map((s) => ({ uid: `k:${s.key}`, key: s.key, text: s.text, ...(s.caption ? { caption: s.caption } : {}), ...(s.say ? { say: s.say } : {}), ...s.own }));
const strip = (d: Draft[]) => d.map(({ uid: _uid, ...rest }) => rest);
const same = (a: Draft[], b: Draft[]) => JSON.stringify(strip(a)) === JSON.stringify(strip(b));
/** The key a card had when it was last saved, if it was. */
const savedKeyOf = (d: Draft) => (d.uid.startsWith("k:") ? d.uid.slice(2) : null);
const KEY = /^[A-Za-z][\w-]{0,40}$/;

/**
 * Unsaved edits outlive the Voice tab: they're kept here (not in the tab, which
 * unmounts when you switch) and in sessionStorage, so switching tabs, going
 * home or reloading doesn't lose them. Closing the browser tab asks first.
 */
function useDrafts(id: string, saved: Draft[]) {
  const store = `explainer:drafts:${id}`;
  const [edits, setEdits] = useState<Draft[] | null>(() => {
    try {
      const x = JSON.parse(sessionStorage.getItem(store) ?? "null");
      return Array.isArray(x) && x.every((d) => typeof d?.uid === "string" && typeof d?.key === "string" && typeof d?.text === "string") ? x : null;
    } catch {
      return null;
    }
  });
  const savedRef = useRef(saved);
  savedRef.current = saved;
  useEffect(() => {
    if (edits) sessionStorage.setItem(store, JSON.stringify(edits));
    else sessionStorage.removeItem(store);
  }, [edits, store]);
  const drafts = edits ?? saved;
  const dirty = edits !== null && !same(edits, saved);
  useEffect(() => {
    if (!dirty) return;
    const on = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", on);
    return () => window.removeEventListener("beforeunload", on);
  }, [dirty]);
  return {
    drafts,
    dirty,
    change: (f: (d: Draft[]) => Draft[]) => setEdits((prev) => f(prev ?? savedRef.current)),
    discard: () => setEdits(null),
  };
}

// ---------------------------------------------------------------- page

/**
 * The folder the video is listed in (the dashboard's home and the studio).
 * Type a new name or pick one in use; "/" nests. Saved on Enter or leaving
 * the box; empty takes it out of its folder.
 */
const FolderField: React.FC<{ v: VideoDetail }> = ({ v }) => {
  const ctx = useContext(AppContext);
  const [value, setValue] = useState(v.folder ?? "");
  const [known, setKnown] = useState<string[]>([]);
  useEffect(() => setValue(v.folder ?? ""), [v.folder]);
  const save = () => {
    if (value.trim() === (v.folder ?? "")) return;
    api.setFolder(v.id, value).catch((e) => ctx.notify((e as Error).message, true));
  };
  return (
    <label className="muted" style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6 }} title='Where this video is listed. "/" makes a folder inside a folder.'>
      Folder
      <input
        value={value}
        placeholder="none"
        list="genscene-folders"
        onFocus={() => api.videos().then((r) => setKnown(folderPaths(r.videos.map((x) => x.folder))), () => {})}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        style={{ font: "inherit", fontSize: 13, padding: "3px 8px", border: `1px solid ${UI.line}`, borderRadius: 6, width: 220 }}
      />
      <datalist id="genscene-folders">
        {known.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
    </label>
  );
};

export const VideoPage: React.FC<{ id: string; tab: string }> = ({ id, tab: tabParam }) => {
  const ctx = useContext(AppContext);
  const [v, setV] = useState<VideoDetail | null>(null);
  const [error, setError] = useState("");
  const tab: Tab = tabParam === "stats" || STEPS.some((t) => t.name === tabParam) ? (tabParam as Tab) : "voice";
  const setTab = (t: Tab) => (location.hash = `#/v/${id}/${t}`);
  const version = ctx.version(id);
  const saved = useMemo(() => (v ? fromVideo(v) : []), [v]);
  const drafts = useDrafts(id, saved);

  useEffect(() => {
    api.video(id).then(setV, (e) => setError(e.message));
  }, [id, version]);

  if (error) return <div style={{ padding: 32 }}>{error}</div>;
  if (!v) return <div style={{ padding: 32 }} className="muted">Loading...</div>;

  return (
    <div style={{ padding: "28px 28px 120px", maxWidth: 1400, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 20, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 280, display: "flex", flexDirection: "column", gap: 8 }}>
          <h1 dir="auto">{v.title ?? id}</h1>
          <div className="muted" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
            {v.title && <code>{id}</code>}
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {v.estimated ? "about " : ""}
              {Math.floor(v.seconds / 60)}:{String(Math.round(v.seconds % 60)).padStart(2, "0")} long, {v.scenes.length} scenes
            </span>
            <FolderField v={v} />
          </div>
        </div>
        <button className="btn ghost" onClick={() => setTab(tab === "stats" ? "voice" : "stats")} title="Tokens and price of the Claude Code requests that made this video">
          {tab === "stats" ? "Back to the steps" : "Tokens and price"}
        </button>
      </div>
      <StepTabs v={v} tab={tab} setTab={setTab} unsaved={drafts.dirty} />
      <div role="tabpanel" aria-labelledby={tab === "stats" ? undefined : `tab-${tab}`} aria-label={tab === "stats" ? "Stats" : undefined} style={{ paddingTop: 18 }}>
        {tab === "voice" && (
          <ScriptTab
            v={v}
            saved={saved}
            {...drafts}
            onSaved={(fresh) => {
              setV(fresh);
              drafts.discard();
            }}
            onFresh={setV}
          />
        )}
        {tab === "video" && <VideoTab v={v} />}
        {tab === "watch" && <WatchTab v={v} />}
        {tab === "stats" && <StatsTab v={v} />}
      </div>
    </div>
  );
};

/** The three steps, as big tabs with their state. */
const StepTabs: React.FC<{ v: VideoDetail; tab: Tab; setTab: (t: Tab) => void; unsaved: boolean }> = ({ v, tab, setTab, unsaved }) => {
  const ctx = useContext(AppContext);
  const states = stepStates(v);
  const job = ctx.active(v.id);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    const j = (i + by + STEPS.length) % STEPS.length;
    setTab(STEPS[j].name);
    refs.current[j]?.focus();
  };
  return (
    <div role="tablist" aria-label="Steps" className="stepper" style={{ marginTop: 22 }}>
      {STEPS.map((s, i) => {
        const on = s.name === tab;
        const running = job && STEP_OF_CMD[job.cmd] === s.name;
        const note = s.name === "voice" && unsaved;
        return (
          <button
            key={s.name}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`tab-${s.name}`}
            aria-selected={on}
            tabIndex={on || (tab === "stats" && i === 0) ? 0 : -1}
            onKeyDown={(e) => onKey(e, i)}
            className="step"
            onClick={() => setTab(s.name)}
          >
            <span className="step-n" aria-hidden>
              {s.n}
            </span>
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
              <span className="step-title">
                {s.title}
                {running ? <Spinner size={14} /> : <Mark stage={states[s.name]} size={15} />}
              </span>
              <span className="step-detail" style={note ? { color: on ? UI.amber : UI.warn, fontWeight: 600 } : undefined}>
                {running ? doing(job) : note ? "unsaved changes" : stepDetail(v, s.name)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

/** Ready-made requests to copy into Claude Code, each with a line saying what it's for. */
export const Examples: React.FC<{ title: string; items: { what: string; text: string }[] }> = ({ title, items }) => (
  <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
    <h2 style={{ fontSize: 17 }}>{title}</h2>
    {items.map((x) => (
      <div key={x.text} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          {x.what}
        </span>
        <Prompt text={x.text} />
      </div>
    ))}
    <span className="muted" style={{ fontSize: 12 }}>
      Paste one into Claude Code and change the words in [brackets]. Claude Code edits the files; this page updates by itself.
    </span>
  </div>
);

// ---------------------------------------------------------------- script

// The speed bar's range, as `npm run voice -- --speed` and the dashboard server accept it.
const SPEED_MIN = 0.5;
const SPEED_MAX = 2;
const SPEED_STEP = 0.05;

const ScriptTab: React.FC<{
  v: VideoDetail;
  saved: Draft[];
  drafts: Draft[];
  dirty: boolean;
  change: (f: (d: Draft[]) => Draft[]) => void;
  discard: () => void;
  onSaved: (fresh: VideoDetail) => void;
  /** New data from the server that leaves the unsaved edits alone (the Hebrew word list). */
  onFresh: (fresh: VideoDetail) => void;
}> = ({ v, saved, drafts, dirty, change, discard, onSaved, onFresh }) => {
  const ctx = useContext(AppContext);
  const hebrew = v.lang === "he";
  const voices = v.voices ?? ctx.voices;
  const [voice, setVoice] = useState(v.voice?.voice ?? voices[0]);
  const [speed, setSpeed] = useState(v.voice?.speed ?? 1);
  const [samples, setSamples] = useState<{ voice: string; url: string }[] | null>(null);
  const [renaming, setRenaming] = useState<{ uid: string; original: string } | null>(null);
  // Hebrew: the word of a scene's reading being fixed.
  const [fixing, setFixing] = useState<{ uid: string; i: number } | null>(null);
  /** Hebrew: a word read with these sounds wherever it appears ("sounds" in voiceover.json). */
  const fixEverywhere = async (word: string, ipa: string) => {
    try {
      await api.setSounds(v.id, { ...(v.sounds ?? {}), [word]: ipa });
      onFresh(await api.video(v.id));
      setFixing(null);
      ctx.notify(`"${word}" is fixed in every scene - voice the changes to hear it.`);
    } catch (e) {
      ctx.notify((e as Error).message, true);
    }
  };
  const player = useRef<HTMLAudioElement | null>(null);
  const version = ctx.version(v.id);

  // The voice samples, if made (`npm run voice-samples`); again after making them.
  useEffect(() => {
    api.voiceSamples().then(
      (r) => setSamples(r.samples),
      () => setSamples([]),
    );
  }, [version]);
  const play = (url: string) => {
    player.current?.pause();
    player.current = new Audio(url);
    player.current.play().catch(() => {});
  };
  const sample = samples?.find((s) => s.voice === voice);

  const update = (i: number, patch: Partial<Draft>) => change((d) => d.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, by: number) =>
    change((d) => {
      const c = [...d];
      const [s] = c.splice(i, 1);
      c.splice(i + by, 0, s);
      return c;
    });
  const newKey = () => {
    let n = drafts.length + 1;
    while (drafts.some((d) => d.key === `scene${n}`)) n++;
    return `scene${n}`;
  };

  const voiceSettingsChanged = !!v.voice && (v.voice.voice !== voice || v.voice.speed !== speed);
  /** A saved scene that reads with the default, which the voice card has changed (not voiced yet). */
  const usesChangedDefault = (sc: { own: { voice?: string; speed?: number } }) =>
    !!v.voice && ((v.voice.voice !== voice && sc.own.voice === undefined) || (v.voice.speed !== speed && sc.own.speed === undefined));
  // Scene cards showing their own-voice row (it also shows while a scene has its own settings).
  const [ownOpen, setOwnOpen] = useState<Set<string>>(new Set());
  // The voice card opens by itself when its settings differ from the voiced
  // ones, and then stays open (moving the speed back to where it was mustn't
  // fold it under the pointer) until its title is clicked.
  const [voiceOpen, setVoiceOpen] = useState(voiceSettingsChanged);
  useEffect(() => {
    if (voiceSettingsChanged) setVoiceOpen(true);
  }, [voiceSettingsChanged]);
  const unvoiced = v.scenes.filter((s) => s.voice !== "ok").length;
  const voicing = ctx.busy("voice", v.id);
  const dup = drafts.find((d, i) => drafts.findIndex((x) => x.key === d.key) !== i);
  const problem = drafts.some((d) => !KEY.test(d.key))
    ? "A scene key must start with a letter and use only letters, digits, - and _."
    : dup
      ? `Two scenes are called "${dup.key}" - rename one.`
      : drafts.some((d) => !d.text.trim())
        ? "A scene has no words yet."
        : "";

  /** Saving voices what changed: the voice is part of the script. */
  const saveAndVoice = async () => {
    if (voicing) return ctx.notify("Already voicing - wait for it to finish.");
    if (dirty && problem) return ctx.notify(problem, true);
    try {
      if (dirty) await api.saveVoiceover(v.id, strip(drafts));
      const fresh = await api.video(v.id);
      onSaved(fresh);
      // What's out of date, plus the scenes that read with a default the voice card changed.
      const keys = fresh.scenes.filter((s) => s.voice !== "ok" || usesChangedDefault(s)).map((s) => s.key);
      if (keys.length === 0) return ctx.notify(dirty ? "Saved. Every scene was already voiced like this." : "Every scene is already voiced like this.");
      const all = !fresh.voice || keys.length === fresh.scenes.length;
      await ctx.run("voice", v.id, all ? { voice, speed } : { voice, speed, only: keys });
    } catch (e) {
      ctx.notify((e as Error).message, true);
    }
  };
  // Ctrl+S / Cmd+S does what the main button does: save, then voice.
  const saveRef = useRef(saveAndVoice);
  saveRef.current = saveAndVoice;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const added = drafts.filter((d) => !savedKeyOf(d)).map((d) => d.key);
  const removed = saved.filter((s) => !drafts.some((d) => d.uid === s.uid)).map((s) => s.key);

  return (
    <div className="two-col" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 300px", gap: 24 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {drafts.map((d, i) => {
          const was = savedKeyOf(d);
          const s = was ? v.scenes.find((x) => x.key === was) : undefined;
          const edited = s
            ? s.text !== d.text || s.key !== d.key || (s.caption ?? undefined) !== d.caption || (s.say ?? undefined) !== d.say || s.own.voice !== d.voice || s.own.speed !== d.speed
            : true;
          // A "say" left as it was while the text changed is dropped on save: it no longer matches.
          const sayDropped = !!s?.say && d.say === s.say && d.text !== s.text;
          const status = !s ? "new" : edited ? "edited" : s.voice === "ok" && usesChangedDefault(s) ? "default" : s.voice;
          const hasOwn = d.voice !== undefined || d.speed !== undefined;
          const showOwn = hasOwn || ownOpen.has(d.uid);
          const toggleOwn = (open: boolean) =>
            setOwnOpen((o) => {
              const n = new Set(o);
              if (open) n.add(d.uid);
              else n.delete(d.uid);
              return n;
            });
          const isRenaming = renaming?.uid === d.uid;
          const renamedBuilt = s?.built && s.key !== d.key;
          return (
            <div key={d.uid} className={`card scene${status === "edited" || status === "new" ? " dirty" : ""}`}>
              <div className="scene-n" aria-hidden>
                {i + 1}
              </div>
              <div className="scene-body">
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                {isRenaming ? (
                  <>
                    <input
                      autoFocus
                      aria-label="Scene key"
                      value={d.key}
                      onChange={(e) => update(i, { key: e.target.value.replace(/[^\w-]/g, "") })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") setRenaming(null);
                        if (e.key === "Escape") {
                          update(i, { key: renaming.original });
                          setRenaming(null);
                        }
                      }}
                      style={{ width: 150, fontWeight: 600, padding: "3px 8px" }}
                    />
                    <Button small onClick={() => setRenaming(null)}>
                      Done
                    </Button>
                  </>
                ) : (
                  <>
                    <code style={{ fontSize: 13, fontWeight: 600, color: UI.night, background: UI.quiet, borderRadius: 5, padding: "2px 7px" }} title="The scene's key - the scene code finds this scene's picture by it">
                      {d.key}
                    </code>
                    <Button small kind="ghost" label={`Rename the key ${d.key}`} onClick={() => setRenaming({ uid: d.uid, original: d.key })}>
                      Rename
                    </Button>
                  </>
                )}
                {status === "ok" && <Badge stage="ok">voiced</Badge>}
                {status === "changed" && <Badge stage="stale">out of date</Badge>}
                {status === "default" && <Badge stage="stale">new default, not voiced</Badge>}
                {status === "missing" && <Badge stage="todo">not voiced yet</Badge>}
                {(status === "edited" || status === "new") && <Badge stage="stale">{status === "new" ? "new, unsaved" : "unsaved"}</Badge>}
                <span className="muted" style={{ fontSize: 13 }}>
                  {s?.seconds != null && !edited ? `${s.seconds.toFixed(1)} s` : `~${Math.max(2, d.text.length / 15).toFixed(0)} s`} - {d.text.split(/\s+/).filter(Boolean).length} words
                  {hasOwn && ` - ${[d.voice !== undefined ? voiceLabel(d.voice) : null, d.speed !== undefined ? `${d.speed}x` : null].filter(Boolean).join(", ")}`}
                </span>
                <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                  {s?.wav && <audio src={s.wav} controls preload="none" aria-label={`Hear scene ${i + 1}`} style={{ height: 30, width: 200 }} />}
                  <Button small kind="ghost" disabled={i === 0} onClick={() => move(i, -1)} label={`Move scene ${i + 1} up`} title="Move up">
                    ↑
                  </Button>
                  <Button small kind="ghost" disabled={i === drafts.length - 1} onClick={() => move(i, 1)} label={`Move scene ${i + 1} down`} title="Move down">
                    ↓
                  </Button>
                  <Button small kind="ghost" disabled={drafts.length === 1} onClick={() => change((x) => x.filter((_, j) => j !== i))} label={`Delete scene ${i + 1}`} title="Delete scene (Undo changes brings it back)">
                    ✕
                  </Button>
                </span>
              </div>
              {renamedBuilt && (
                <div style={{ fontSize: 13, background: UI.warnSoft, color: UI.warn, borderRadius: 8, padding: "8px 10px", marginBottom: 6, display: "flex", flexDirection: "column", gap: 6 }}>
                  <span>
                    Renamed from <code>{s!.key}</code>. The scene code finds this scene's picture by its key, so once saved it shows only its words until the code uses <code>{d.key || "…"}</code>. To
                    keep the picture, ask Claude Code:
                  </span>
                  <Prompt text={`In ${v.component ?? `videos/${v.id}/`}, rename the scene key "${s!.key}" to "${d.key}".`} />
                </div>
              )}
              <textarea dir="auto" aria-label={`Scene ${i + 1} narration`} value={d.text} onChange={(e) => update(i, { text: e.target.value })} rows={Math.max(2, Math.ceil(d.text.length / 100))} style={{ width: "100%", resize: "vertical", fontSize: 16, background: UI.bg, borderColor: "transparent" }} />
              {d.caption !== undefined ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}>
                  <label htmlFor={`cap-${d.uid}`} className="muted" style={{ fontSize: 13, width: 70 }}>
                    Caption
                  </label>
                  <input id={`cap-${d.uid}`} value={d.caption} onChange={(e) => update(i, { caption: e.target.value })} style={{ flex: 1 }} placeholder="What the subtitles show, when it differs from what's spoken" />
                  <Button small kind="ghost" onClick={() => update(i, { caption: undefined })}>
                    Remove caption
                  </Button>
                </div>
              ) : null}
              {hebrew && d.say !== undefined && (
                <div style={{ marginTop: 6 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <label htmlFor={`say-${d.uid}`} className="muted" style={{ fontSize: 13, width: 70 }} title="The voice reads this instead of the text; captions and timing still use the text">
                      Voice reads
                    </label>
                    <SayInput id={`say-${d.uid}`} say={d.say} onChange={(say) => update(i, { say })} />
                    <Button small kind="ghost" onClick={() => update(i, { say: undefined })} title="Read the text again">
                      Remove
                    </Button>
                  </div>
                  {sayDropped && (
                    <div style={{ fontSize: 13, color: UI.warn, marginTop: 4, marginLeft: 78 }}>
                      You changed the text, so this respelling is dropped when you save. Edit it to match and it stays.
                    </div>
                  )}
                </div>
              )}
              {hebrew && s?.reading && s.reading.words.length > 0 && (
                <ReadingLine
                  reading={s.reading}
                  stale={s.voice !== "ok" || edited}
                  picked={fixing?.uid === d.uid ? fixing.i : null}
                  onPick={(n) => setFixing(fixing?.uid === d.uid && fixing.i === n ? null : { uid: d.uid, i: n })}
                />
              )}
              {hebrew && s?.reading && fixing?.uid === d.uid && s.reading.words[fixing.i] && (
                <WordFix
                  read={s.reading.words[fixing.i]}
                  base={d.say ?? d.text}
                  inVideo={!!s.reading.words[fixing.i].word && !!v.sounds?.[s.reading.words[fixing.i].word!]}
                  onVideo={fixEverywhere}
                  onScene={(say) => {
                    update(i, { say });
                    setFixing(null);
                    ctx.notify("Fixed in this scene - press Save & voice to hear it.");
                  }}
                  onClose={() => setFixing(null)}
                />
              )}
              {showOwn && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}>
                  <span className="muted" style={{ fontSize: 13, width: 70 }}>This scene</span>
                  <select
                    aria-label={`Scene ${i + 1} voice`}
                    value={d.voice ?? ""}
                    onChange={(e) => update(i, { voice: e.target.value || undefined })}
                    style={{ width: 190 }}
                  >
                    <option value="">Default voice ({voiceLabel(voice)})</option>
                    {voices.map((x) => (
                      <option key={x} value={x}>
                        {voiceLabel(x)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    aria-label={`Scene ${i + 1} speed`}
                    min={SPEED_MIN}
                    max={SPEED_MAX}
                    step={SPEED_STEP}
                    value={d.speed ?? speed}
                    onChange={(e) => update(i, { speed: Math.round(Number(e.target.value) * 100) / 100 })}
                    aria-valuetext={`${d.speed ?? speed}x`}
                    style={{ flex: 1, minWidth: 120, accentColor: UI.accent, opacity: d.speed === undefined ? 0.5 : 1 }}
                  />
                  <span style={{ width: 92, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
                    {d.speed === undefined ? (
                      <span className="muted">default {speed}x</span>
                    ) : (
                      <>
                        <b>{d.speed}x</b>{" "}
                        <button type="button" className="linkbtn" style={{ fontSize: 12 }} onClick={() => update(i, { speed: undefined })} title="Use the video's default speed">
                          default
                        </button>
                      </>
                    )}
                  </span>
                  <Button
                    small
                    kind="ghost"
                    onClick={() => {
                      update(i, { voice: undefined, speed: undefined });
                      toggleOwn(false);
                    }}
                  >
                    Use the defaults
                  </Button>
                </div>
              )}
              <div className="scene-tools" style={{ display: "flex", gap: 2, marginTop: 6, marginLeft: -9, flexWrap: "wrap" }}>
                {!showOwn && (
                  <Button small kind="ghost" onClick={() => toggleOwn(true)} title="Read this scene with another voice or speed than the rest of the video">
                    + own voice or speed
                  </Button>
                )}
                {hebrew && d.say === undefined && (
                  <Button small kind="ghost" onClick={() => update(i, { say: d.text })} title="Respell how the voice says this scene; captions and timing keep the text. Or click a word under a voiced scene.">
                    + fix pronunciation
                  </Button>
                )}
                {d.caption === undefined && (
                  <Button small kind="ghost" onClick={() => update(i, { caption: d.text })} title="Spell a word the way it sounds in the text, and the real way in the caption">
                    + different caption
                  </Button>
                )}
                <Button
                  small
                  kind="ghost"
                  onClick={() => {
                    const key = newKey();
                    const uid = `n:${Math.random().toString(36).slice(2)}`;
                    change((x) => [...x.slice(0, i + 1), { uid, key, text: "" }, ...x.slice(i + 1)]);
                  }}
                >
                  + scene below
                </Button>
                {s && !edited && (
                  <Button small kind="ghost" disabled={voicing} onClick={() => ctx.run("voice", v.id, { voice, speed, only: [d.key] })}>
                    Re-voice this scene
                  </Button>
                )}
              </div>
              </div>
            </div>
          );
        })}
        {(added.length > 0 || removed.length > 0) && (
          <div className="muted" style={{ fontSize: 13, padding: "0 4px" }}>
            {added.length > 0 && <>New scenes ({added.join(", ")}) show their words until Claude Code makes their picture (step 2). </>}
            {removed.length > 0 && <>Deleted scenes ({removed.join(", ")}) drop out of the video when you save.</>}
          </div>
        )}
      </div>

      <div className="side" style={{ display: "flex", flexDirection: "column", gap: 12, position: "sticky", top: 74, alignSelf: "start" }}>
        <div className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <Button kind="primary" disabled={voicing || (dirty && !!problem) || (!dirty && !unvoiced && !voiceSettingsChanged)} onClick={saveAndVoice}>
            {voicing ? "Voicing..." : dirty ? "Save & voice" : unvoiced || voiceSettingsChanged ? "Voice the changes" : "Saved and voiced"}
          </Button>
          {dirty && (
            <Button onClick={discard} kind="ghost">
              Undo changes
            </Button>
          )}
          {dirty && problem && <span style={{ fontSize: 13, color: UI.bad, fontWeight: 600 }}>{problem}</span>}
          <span className="muted" style={{ fontSize: 13 }}>
            Saves, then reads the changed scenes aloud on this computer. Ctrl+S does the same.
            {!v.voice && !hebrew && " The first time downloads the voice model (~330 MB)."}
            {!v.voice && hebrew && " Hebrew needs a one-time setup first: npm run setup-hebrew (see docs/hebrew.md)."}
          </span>
        </div>
        <details className="card" style={{ padding: 14 }} open={voiceOpen} onToggle={(e) => setVoiceOpen(e.currentTarget.open)}>
          <summary style={{ fontWeight: 600 }}>
            Default voice: {voiceLabel(voice)}
            {speed !== 1 ? `, ${speed}x` : ""}
          </summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ width: 50 }}>Voice</span>
              <select value={voice} onChange={(e) => setVoice(e.target.value)} style={{ flex: 1, minWidth: 0 }}>
                {voices.map((x) => (
                  <option key={x} value={x}>
                    {voiceLabel(x)}
                  </option>
                ))}
              </select>
              {sample && (
                <Button small label={`Hear ${voiceLabel(voice)}`} onClick={() => play(sample.url)}>
                  ▶
                </Button>
              )}
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ width: 50 }}>Speed</span>
                <input
                  type="range"
                  min={SPEED_MIN}
                  max={SPEED_MAX}
                  step={SPEED_STEP}
                  value={speed}
                  onChange={(e) => setSpeed(Math.round(Number(e.target.value) * 100) / 100)}
                  aria-valuetext={`${speed}x`}
                  style={{ flex: 1, minWidth: 0, accentColor: UI.accent }}
                />
                <span style={{ width: 44, textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{speed}x</span>
              </label>
              <div className="muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginLeft: 58, marginRight: 52 }}>
                <span>{SPEED_MIN}x</span>
                {speed === 1 ? (
                  <span>normal</span>
                ) : (
                  <button type="button" className="linkbtn" style={{ fontSize: 12 }} onClick={() => setSpeed(1)}>
                    back to 1x
                  </button>
                )}
                <span>{SPEED_MAX}x</span>
              </div>
              {(speed < 0.85 || speed > 1.15) && (
                <span className="muted" style={{ fontSize: 12 }}>
                  Far from 1x the voice can sound unnatural - listen to a scene before voicing them all.
                </span>
              )}
            </div>
            {voiceSettingsChanged && (
              <span style={{ fontSize: 13, color: UI.warn }}>
                Default was {voiceLabel(v.voice!.voice)} at {v.voice!.speed}x - a new default re-reads the scenes that use it (not those with their own).
              </span>
            )}
            <Button disabled={voicing || dirty} onClick={() => ctx.run("voice", v.id, { voice, speed })}>
              Voice every scene again
            </Button>
            {dirty && <span className="muted" style={{ fontSize: 13 }}>Save your edits first.</span>}
            <span className="muted" style={{ fontSize: 13 }}>
              {hebrew
                ? voice.startsWith("he_blue_")
                  ? "BlueTTS, on this computer. Set up once with npm run setup-hebrew -- --blue (~1.5 GB). Say in the video's description that the voice is AI-generated - see docs/hebrew.md."
                  : "Piper Noa, on this computer. Set up once with npm run setup-hebrew - see docs/hebrew.md. More Hebrew voices: BlueTTS (npm run setup-hebrew -- --blue)."
                : "Kokoro, on this computer. The first run downloads the voice model (~330 MB)."}
            </span>
            {!hebrew && <b style={{ marginTop: 4 }}>Hear the voices</b>}
            {hebrew ? null : samples === null ? (
              <span className="muted" style={{ fontSize: 13 }}>
                Looking for samples...
              </span>
            ) : samples.length ? (
              samples.map((s) => (
                <div key={s.voice} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button className="linkbtn" onClick={() => setVoice(s.voice)} style={{ width: 110, fontSize: 13, textAlign: "left", fontWeight: s.voice === voice ? 700 : 400, color: s.voice === voice ? UI.accent : UI.ink }} title="Use this voice">
                    {voiceLabel(s.voice).split(" - ")[0]}
                    <span className="muted" style={{ fontWeight: 400 }}>
                      {" "}
                      {voiceLabel(s.voice).split(" - ")[1]?.replace(", female", " ♀").replace(", male", " ♂")}
                    </span>
                  </button>
                  <audio src={s.url} controls preload="none" aria-label={`Sample of ${voiceLabel(s.voice)}`} style={{ height: 28, flex: 1, minWidth: 0 }} />
                </div>
              ))
            ) : (
              <>
                <span className="muted" style={{ fontSize: 13 }}>
                  No samples yet - one short clip per voice, made on this computer.
                </span>
                <Button disabled={ctx.busy("voice-samples")} onClick={() => ctx.run("voice-samples")}>
                  {ctx.busy("voice-samples") ? "Making samples..." : "Make samples"}
                </Button>
              </>
            )}
          </div>
        </details>
        {hebrew && <SoundsCard v={v} onSaved={onFresh} />}
        <Examples
          title="Or ask Claude Code"
          items={[
            { what: "Rewrite the narration:", text: `/write-explainer-script Rewrite the narration of ${v.id}: [shorter, for beginners]. Then voice it.` },
            { what: "Add a scene:", text: `/write-explainer-script In ${v.id}, add a scene after "${v.scenes[0]?.key ?? "hook"}" that explains [what happens next]. Then voice it.` },
          ]}
        />
        <details className="card" style={{ padding: 14, fontSize: 14 }}>
          <summary style={{ fontWeight: 600 }}>Or change it yourself</summary>
          <ol style={{ paddingLeft: 20, margin: "8px 0 0", lineHeight: 1.5 }}>
            <li>
              Edit the cards on this page, or open <code>videos/{v.id}/voiceover.json</code> in your code editor: each scene is a <code>key</code> and its{" "}
              <code>text</code>.
            </li>
            <li>
              Press <b>Save &amp; voice</b> here, or run <code>npm run voice -- {v.id}</code>. Only the scenes that changed are voiced again.
            </li>
            <li>
              Changed a sentence an animation starts on? The picture uses <code>phraseAt(text, "...")</code> with words from the narration - update those words in{" "}
              <code>{v.component ?? `videos/${v.id}/`}</code> too (step 2).
            </li>
          </ol>
        </details>
        <details className="card" style={{ padding: 14, fontSize: 14 }}>
          <summary style={{ fontWeight: 600 }}>Writing tips</summary>
          <ul style={{ paddingLeft: 18, margin: "8px 0 0" }}>
            <li>One idea per scene, one to three short sentences.</li>
            <li>Calm and plain: say what the viewer sees.</li>
            <li>
              {hebrew
                ? "A mispronounced word: click it under the voiced scene, and give it the right sounds - in every scene, or this one."
                : "A mispronounced word: spell it as it sounds, and add a caption with the real spelling."}
            </li>
            <li>
              More in <code>docs/writing-scripts.md</code>.
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- video

/** Step 2: Claude Code makes the pictures (examples to copy), a live preview, then one button renders the MP4. */
const VideoTab: React.FC<{ v: VideoDetail }> = ({ v }) => {
  const ctx = useContext(AppContext);
  const job = ctx.active(v.id);
  const drafts = v.scenes.filter((s) => !s.built).map((s) => s.key);
  const k = drafts[0] ?? v.scenes[0]?.key ?? "hook";
  const problems = v.stages.check === "failed" && v.check ? (v.check.output.match(/^(\d+) problem/m)?.[1] ?? "some") : null;
  const r = v.render;
  const [scene, setScene] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const preview = (key: string | null) => {
    setScene(key);
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const studio = `/?id=${encodeURIComponent(v.id)}${scene ? `&scene=${encodeURIComponent(scene)}` : ""}`;

  // The render's commands for this video, and the last one that failed (if nothing ran since).
  const mine = ctx.jobs.filter((j) => j.id === v.id && MAKE_CMDS.includes(j.cmd));
  const working = mine.filter((j) => j.status === "running" || j.status === "queued");
  const lastDone = [...mine].reverse().find((j) => (j.status === "ok" || j.status === "failed") && j.cmd !== "check");
  // Not once a newer render exists (made from the command line, say).
  const failed = !job && lastDone?.status === "failed" && !(r && lastDone.ended && r.time > lastDone.ended) ? lastDone : null;
  const stop = () => {
    // The waiting steps first, so the next one doesn't start when the running one stops.
    for (const j of [...working.filter((j) => j.status === "queued"), ...working.filter((j) => j.status === "running")]) api.cancel(j.n);
  };
  const cantRender = !v.component ? "This video has no scene code yet - ask Claude Code for the pictures first." : !v.registered ? `This video has no index.tsx (export default the video), so src/Root.tsx can't list it - it can't be previewed or rendered.` : "";

  const examples = (
    <Examples
      title="Ask Claude Code for the pictures"
      items={[
        { what: "Every scene at once - Claude Code picks icons, labels and arrows for each idea:", text: `/make-explainer-video Make the pictures for every scene of ${v.id}: icons, labels and arrows for the ideas, each appearing on the word that names it.` },
        { what: "A scene that shows a website:", text: `/make-explainer-video In ${v.id}, the "${k}" scene shows [https://your-site.example] - capture the page and point the cursor at [the Sign up button] when the narration says it.` },
        { what: "A scene that shows code, a terminal or a chat:", text: `/make-explainer-video In ${v.id}, the "${k}" scene shows [a terminal: type npm start, then the output line by line].` },
        { what: "Change a scene after watching it:", text: `/make-explainer-video In ${v.id}, the "${k}" scene: [make the arrow bigger and have it appear later].` },
      ]}
    />
  );
  const previewCard = (
    <div ref={previewRef} className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10, scrollMarginTop: 80 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: 17 }}>Preview</h2>
        <select aria-label="What to preview" value={scene ?? ""} onChange={(e) => setScene(e.target.value || null)}>
          <option value="">Whole video</option>
          {v.scenes.map((s, i) => (
            <option key={s.key} value={s.key}>
              Scene {i + 1}: {s.key}
            </option>
          ))}
        </select>
        <span className="muted" style={{ fontSize: 13 }}>
          The latest scene code, no render needed. It updates when the files change.
        </span>
        <a href={studio} target="_blank" rel="noreferrer" style={{ marginLeft: "auto", fontSize: 14, fontWeight: 600 }}>
          Open in the studio ↗
        </a>
      </div>
      {v.registered ? (
        <iframe key={studio} title={`Preview of ${v.title ?? v.id}`} src={`${studio}&embed=1`} style={{ width: "100%", aspectRatio: "16 / 10.4", border: 0, borderRadius: 8, background: UI.card, display: "block" }} />
      ) : (
        <div className="muted" style={{ fontSize: 14 }}>
          {cantRender}
        </div>
      )}
      <span className="muted" style={{ fontSize: 12 }}>
        Click the preview, then Space plays and pauses, the arrow keys step frame by frame.
      </span>
    </div>
  );

  return (
    <div className="two-col" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 24, alignItems: "start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {/* No pictures yet: asking Claude Code is the next thing to do, so it comes first. */}
        {drafts.length === v.scenes.length ? (
          <>
            {examples}
            {previewCard}
          </>
        ) : (
          <>
            {previewCard}
            {examples}
          </>
        )}
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <h2 style={{ fontSize: 17 }}>Scenes</h2>
            <span className="muted" style={{ fontSize: 13 }}>
              {v.scenes.filter((s) => s.built).length} of {v.scenes.length} have a picture. The rest show their words.
            </span>
          </div>
          <ul style={{ display: "flex", flexDirection: "column", margin: "8px 0 0", padding: 0, listStyle: "none" }}>
            {v.scenes.map((s, i) => (
              <li key={s.key} style={{ display: "flex", gap: 10, alignItems: "center", padding: "6px 0", borderTop: i ? `1px solid ${UI.line}` : "none", fontSize: 14 }}>
                <span className="muted" style={{ width: 20 }}>
                  {i + 1}
                </span>
                <b style={{ width: 130, flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{s.key}</b>
                <span className="muted" style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {s.text}
                </span>
                {s.built ? <Badge stage="ok">picture</Badge> : <Badge stage="todo">words only</Badge>}
                {v.registered && (
                  <Button small kind="ghost" onClick={() => preview(s.key)} label={`Preview scene ${i + 1}, ${s.key}`}>
                    ▶ Preview
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
        <ChangeItYourself v={v} k={k} />
      </div>

      <div className="card side" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12, position: "sticky", top: 74 }}>
        <h2>Render</h2>
        <Button kind="primary" disabled={!!job || !!cantRender} onClick={() => ctx.run("make", v.id)}>
          {job ? doing(job) : r ? "Render again" : "Render the video"}
        </Button>
        {cantRender && <span style={{ fontSize: 13, color: UI.warn }}>{cantRender}</span>}
        <label style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6 }} title="Turns the subtitles on or off for the whole video: the preview, the check and the render">
          <input
            type="checkbox"
            checked={v.captions}
            disabled={!!job}
            onChange={(e) => api.setCaptions(v.id, e.target.checked).catch((err) => ctx.notify((err as Error).message, true))}
          />
          Subtitles
        </label>
        {job && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }} aria-live="polite">
            <span>
              <b>Now:</b> {doing(job)}
              {working.some((j) => j.status === "queued") && (
                <span className="muted">
                  {" "}
                  - then{" "}
                  {working
                    .filter((j) => j.status === "queued")
                    .map((j) => (DOING[j.cmd] ?? j.cmd).toLowerCase())
                    .join(", then ")}
                </span>
              )}
            </span>
            {job.progress != null && <Progress value={job.progress} width={200} />}
            <span style={{ display: "flex", gap: 8 }}>
              <Button small onClick={() => ctx.showJob(job.n)}>
                Show output
              </Button>
              <Button small kind="ghost" onClick={stop}>
                Stop
              </Button>
            </span>
          </div>
        )}
        <span className="muted" style={{ fontSize: 13 }}>
          Makes <code>dist/{v.id}.mp4</code> on this computer, in about 2-3x the video's length. It voices or captures anything out of date first. For a quick look, use the preview.
        </span>
        {r && !job && (
          <span style={{ fontSize: 13, color: v.stages.render === "ok" ? UI.good : UI.warn }}>
            {v.stages.render === "ok" ? `✓ Rendered ${ago(r.time)}, up to date.` : `Rendered ${ago(r.time)} - out of date.`}
          </span>
        )}
        {failed && (
          <div role="alert" style={{ fontSize: 13, background: UI.badSoft, borderRadius: 8, padding: "8px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ color: UI.bad, fontWeight: 600 }}>
              {DOING[failed.cmd] ?? failed.label} failed{failed.cmd !== "publish" ? ", so the render didn't start" : ""}. The end of its output:
            </span>
            <pre style={{ background: UI.night, color: UI.nightInk, borderRadius: 6, padding: 8, maxHeight: 160, overflow: "auto", fontSize: 12 }}>{tail(ctx.logs[failed.n]) || "(no output)"}</pre>
            <span>
              <Button small onClick={() => ctx.showJob(failed.n)}>
                Show all output
              </Button>
            </span>
            <span>To fix it, ask Claude Code:</span>
            <Prompt text={`/make-explainer-video \`${failed.label}\` failed for ${v.id}. Find out why and fix it.`} />
          </div>
        )}
        {drafts.length > 0 && (
          <div style={{ fontSize: 13, background: UI.warnSoft, color: UI.warn, borderRadius: 8, padding: "8px 10px" }}>
            {drafts.length === v.scenes.length ? "No scene has a picture yet" : `${drafts.length} scene${drafts.length === 1 ? " has" : "s have"} no picture yet`} - they show
            their words. Fine for a first look.
          </div>
        )}
        {problems && (
          <div style={{ fontSize: 13, background: UI.badSoft, borderRadius: 8, padding: "8px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ color: UI.bad, fontWeight: 600 }}>
              {problems} layout problem{problems === "1" ? "" : "s"}: text off the screen, overlapping or covered. To fix, ask Claude Code:
            </span>
            <Prompt text={`Fix the layout problems \`npm run check -- ${v.id}\` reports in ${v.component}.`} />
          </div>
        )}
      </div>
    </div>
  );
};

/** How to change the pictures by hand, without Claude Code. Folded away: most people ask Claude Code. */
const ChangeItYourself: React.FC<{ v: VideoDetail; k: string }> = ({ v, k }) => {
  const file = v.component ?? `videos/${v.id}/<Name>.tsx`;
  const li: React.CSSProperties = { marginBottom: 6 };
  return (
    <details className="card" style={{ padding: 14 }}>
      <summary style={{ fontWeight: 600 }}>Or change it yourself</summary>
      <ol style={{ margin: "10px 0 0", paddingLeft: 22, fontSize: 14, lineHeight: 1.5 }}>
        <li style={li}>
          Open <code>{file}</code> in your code editor. Each scene is a small React component, listed by its key (like <code>{k}</code>) in{" "}
          <code>scenes</code> at the bottom of the file.
        </li>
        <li style={li}>
          Watch the <b>Preview</b> above, or{" "}
          <a href={`/?id=${encodeURIComponent(v.id)}`} target="_blank" rel="noreferrer">
            open this video in the studio ↗
          </a>{" "}
          (or run <code>npm run studio</code>). Both play your changes each time you save the file. PageUp / PageDown jump between scenes.
        </li>
        <li style={li}>
          Common changes:
          <ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>
            <li>
              <b>Words on screen</b>: edit the text in the component (what's <i>spoken</i> is edited in step 1).
            </li>
            <li>
              <b>Position or size</b>: change its <code>left</code>, <code>top</code>, <code>width</code> or <code>size</code>. The stage is 1920 x 900 pixels; the
              captions use the bottom of the screen.
            </li>
            <li>
              <b>When something appears</b>: change the words in <code>phraseAt(text, "...")</code> to other words from the same scene's narration. Don't use frame numbers.
            </li>
            <li>
              <b>Colours</b>: use only the ones in <code>C</code> (<code>src/shared/colors.ts</code>). Icons are in <code>src/shared/icons.tsx</code>.
            </li>
          </ul>
        </li>
        <li style={li}>
          Run <code>npm run check -- {v.id}</code> to find text off the screen or overlapping, then press <b>Render</b>.
        </li>
      </ol>
      <div className="muted" style={{ fontSize: 13 }}>
        The full guide is <code>docs/guide.md</code>.
      </div>
    </details>
  );
};

// ---------------------------------------------------------------- watch

/** Step 3: the rendered MP4, to watch and download. */
const WatchTab: React.FC<{ v: VideoDetail }> = ({ v }) => {
  const ctx = useContext(AppContext);
  const r = v.render;
  const job = ctx.active(v.id);
  if (!r)
    return (
      <div className="card muted" style={{ aspectRatio: "16 / 9", maxWidth: 1100, display: "flex", flexDirection: "column", gap: 12, alignItems: "center", justifyContent: "center" }}>
        Nothing to watch yet.
        <Button kind="primary" onClick={() => (location.hash = `#/v/${v.id}/video`)}>
          Go to step 2 to render it
        </Button>
      </div>
    );
  const fresh = v.stages.render === "ok";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 1100 }}>
      <video key={r.file} src={r.file} poster={r.poster ?? undefined} controls aria-label={`${v.title ?? v.id}, rendered`} style={{ width: "100%", borderRadius: 12, background: "black", display: "block" }} />
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <a className="btn primary" href={r.file} download style={{ textDecoration: "none" }}>
          Download
        </a>
        <span className="muted" style={{ fontSize: 14 }}>
          <code>dist/{r.file.split("/").pop()!.split("?")[0]}</code> - {(r.bytes / 1e6).toFixed(1)} MB, rendered {ago(r.time)}
        </span>
        {!fresh && (
          <span style={{ fontSize: 14, color: UI.warn, display: "flex", gap: 8, alignItems: "center" }}>
            This version is out of date - things changed since.
            <Button small disabled={!!job} onClick={() => ctx.run("make", v.id)}>
              {job ? doing(job) : "Render again"}
            </Button>
          </span>
        )}
      </div>
    </div>
  );
};
