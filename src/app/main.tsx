// The dashboard (`npm start`, then http://localhost:5173/app): every video,
// each in three steps - voice it, make the video (Claude Code draws the
// pictures; a button renders), watch it. Runs on this computer only; the
// server side is scripts/lib/dashboard.mjs.
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, fmtTime, Job, VideoSummary } from "./api";
import { Button, CSS, doing, JobPanel, nextStep, UI } from "./ui";
import { AppContext, Ctx, Examples, VideoPage } from "./VideoPage";

/** The mark: a blue frame with an amber play head - code in, video out. */
const Logo: React.FC = () => (
  <svg width={26} height={26} viewBox="0 0 26 26" aria-hidden>
    <rect x={1} y={1} width={24} height={24} rx={6} fill={UI.accent} />
    <path d="M10 7.5 L19 13 L10 18.5 Z" fill={UI.amber} />
  </svg>
);

const useHash = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash.replace(/^#\/?/, "").split("/");
};

const App: React.FC = () => {
  const [videos, setVideos] = useState<VideoSummary[] | null>(null);
  const [voices, setVoices] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [logs, setLogs] = useState<Record<number, string>>({});
  const [panelOpen, setPanelOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<number | null>(null);
  const [versions, setVersions] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);
  const [connected, setConnected] = useState(true);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const route = useHash();

  const loadVideos = useCallback(() => {
    api.videos().then((r) => {
      setVideos(r.videos);
      setVoices(r.voices);
    });
  }, []);

  // Live updates: jobs, their output, and files changing on disk.
  useEffect(() => {
    loadVideos();
    api.jobs().then((r) => {
      setJobs(r.jobs);
      setLogs(Object.fromEntries(r.jobs.map((j) => [j.n, j.log])));
    });
    const es = new EventSource("/api/events");
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.addEventListener("job", (e) => {
      const job: Job = JSON.parse((e as MessageEvent).data);
      setJobs((js) => (js.some((j) => j.n === job.n) ? js.map((j) => (j.n === job.n ? job : j)) : [...js, job]));
    });
    es.addEventListener("log", (e) => {
      const { n, text } = JSON.parse((e as MessageEvent).data);
      setLogs((l) => ({ ...l, [n]: (l[n] ?? "") + text }));
    });
    es.addEventListener("changed", (e) => {
      const { ids } = JSON.parse((e as MessageEvent).data) as { ids: string[] };
      setVersions((v) => {
        const next = { ...v };
        for (const id of ids) next[id] = (next[id] ?? 0) + 1;
        return next;
      });
      loadVideos();
    });
    return () => es.close();
  }, [loadVideos]);

  const notify = useCallback((text: string, bad = false) => {
    setNotice({ text, bad });
    clearTimeout(noticeTimer.current);
    if (!bad) noticeTimer.current = setTimeout(() => setNotice(null), 3000); // errors stay until dismissed
  }, []);

  const ctx: Ctx = useMemo(
    () => ({
      voices,
      notify,
      run: async (cmd, id, options) => {
        try {
          const job = await api.run(cmd, id, options);
          setSelectedJob(job.n);
          setPanelOpen(true);
        } catch (e) {
          notify((e as Error).message, true);
        }
      },
      busy: (cmd, id) => jobs.some((j) => j.cmd === cmd && j.id === id && (j.status === "running" || j.status === "queued")),
      active: (id) => jobs.find((j) => j.id === id && j.status === "running") ?? jobs.find((j) => j.id === id && j.status === "queued") ?? null,
      version: (id) => (versions[id] ?? 0) + (versions["*"] ?? 0),
      jobs,
      logs,
      showJob: (n) => {
        setSelectedJob(n);
        setPanelOpen(true);
      },
    }),
    [voices, notify, jobs, versions, logs],
  );

  const [page, id, tab] = route;
  return (
    <AppContext.Provider value={ctx}>
      <style>{CSS}</style>
      <header style={{ position: "sticky", top: 0, zIndex: 5, background: UI.night, color: UI.nightInk, display: "flex", alignItems: "center", gap: 16, padding: "12px 28px" }}>
        <a href="#/" style={{ fontWeight: 700, fontSize: 17, letterSpacing: "-0.01em", color: "white", textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
          <Logo />
          Code to Video
        </a>
        {page === "v" && (
          <span style={{ color: UI.nightMuted }}>
            / <b style={{ color: "white", fontWeight: 600 }}>{id}</b>
          </span>
        )}
        <span style={{ marginLeft: "auto", display: "flex", gap: 14, alignItems: "center", fontSize: 14 }}>
          {!connected && <span style={{ color: UI.amber, fontWeight: 600 }}>Server stopped - run npm start</span>}
          <span style={{ color: UI.nightMuted }} title="Everything runs on this computer">
            <span style={{ color: connected ? UI.live : UI.amber }}>●</span> local
          </span>
        </span>
      </header>
      <div role={notice?.bad ? "alert" : "status"} aria-live={notice?.bad ? "assertive" : "polite"} style={{ position: "fixed", top: 60, left: "50%", transform: "translateX(-50%)", zIndex: 20, maxWidth: "80vw" }}>
        {notice && (
          <div style={{ background: notice.bad ? UI.badSoft : UI.goodSoft, color: notice.bad ? UI.bad : UI.good, border: `1px solid ${notice.bad ? UI.bad : UI.good}`, padding: "8px 8px 8px 16px", borderRadius: 8, fontWeight: 600, display: "flex", gap: 12, alignItems: "center" }}>
            <span>{notice.text}</span>
            <button className="btn small ghost" style={{ color: "inherit" }} onClick={() => setNotice(null)} aria-label="Dismiss">
              ✕
            </button>
          </div>
        )}
      </div>
      {page === "v" && id ? <VideoPage key={id} id={id} tab={tab ?? ""} /> : <Home videos={videos} />}
      <JobPanel jobs={jobs} logs={logs} open={panelOpen} setOpen={setPanelOpen} selected={selectedJob} select={setSelectedJob} cancel={(n) => api.cancel(n)} />
    </AppContext.Provider>
  );
};

const Home: React.FC<{ videos: VideoSummary[] | null }> = ({ videos }) => {
  const ctx = React.useContext(AppContext);
  const [making, setMaking] = useState(false);
  const empty = videos?.length === 0;
  return (
    <div style={{ padding: "24px 28px 120px", maxWidth: 1000, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 16 }}>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: 28 }}>Your videos</h1>
          <div className="muted">Each video has three steps: voice it, make the video, watch it. Everything runs on this computer.</div>
        </div>
        {!making && (
          <Button kind="primary" onClick={() => setMaking(true)}>
            + New video
          </Button>
        )}
      </div>
      {(making || empty) && <NewVideo taken={videos?.map((v) => v.id) ?? []} close={empty ? undefined : () => setMaking(false)} />}
      {!videos ? (
        <div className="muted">Loading...</div>
      ) : (
        !empty && (
          <ul className="card" style={{ listStyle: "none", margin: 0, padding: 0, overflow: "hidden" }}>
            {videos.map((v, i) => {
              const next = nextStep(v);
              const job = ctx.active(v.id);
              return (
                <li key={v.id} style={{ borderTop: i ? `1px solid ${UI.line}` : "none" }}>
                  <a href={`#/v/${v.id}`} className="videorow" style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 16px", textDecoration: "none", color: UI.ink }}>
                    <Thumb src={v.poster} />
                    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                      <b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.title ?? v.id}</b>
                      {v.title && (
                        <span className="muted" style={{ fontSize: 12 }}>
                          {v.id}
                        </span>
                      )}
                    </span>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {v.estimated ? "~" : ""}
                      {fmtTime(v.seconds)}
                    </span>
                    <span style={{ fontSize: 13, width: 280, textAlign: "right", color: job ? UI.accent : next ? UI.ink : UI.good }}>{job ? doing(job) : next ? `Next: ${next.text.toLowerCase()}` : "✓ Ready to watch"}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        )
      )}
      <Examples
        title="Or let Claude Code write the script"
        items={[
          { what: "An explainer about an idea:", text: "/write-explainer-script A [60-second] explainer on [how DNS works], for [beginners]. Then voice it." },
          { what: "A tour of a website or app:", text: "/write-explainer-script A short tour of [https://your-site.example] for new users: [how to sign up and create a project]. Then voice it." },
        ]}
      />
    </div>
  );
};

/** A video's poster, small - or an empty frame until it's rendered. */
const Thumb: React.FC<{ src: string | null }> = ({ src }) => (
  <span style={{ width: 96, height: 54, borderRadius: 6, background: UI.quiet, border: `1px solid ${UI.line}`, flexShrink: 0, overflow: "hidden", display: "inline-flex", alignItems: "center", justifyContent: "center", color: UI.muted, fontSize: 11 }}>
    {src ? <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : "not rendered"}
  </span>
);

/** "how DNS works!" -> "how-dns-works": the folder, script and composition id. */
const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 61);

/** Start a video from its words: one paragraph per scene. Opens its Voice step. */
const NewVideo: React.FC<{ taken: string[]; close?: () => void }> = ({ taken, close }) => {
  const ctx = React.useContext(AppContext);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const id = slug(name);
  const scenes = text.split(/\n\s*\n/).filter((t) => t.trim()).length;
  const problem = !id ? "Give it a name" : taken.includes(id) ? `"${id}" already exists` : !scenes ? "Write what it says" : "";

  const create = async () => {
    setSaving(true);
    try {
      await api.create(id, name.trim(), text);
      location.hash = `#/v/${id}/voice`;
    } catch (e) {
      ctx.notify((e as Error).message, true);
      setSaving(false);
    }
  };
  return (
    <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <b>{close ? "New video" : "Make your first video"}</b>
      <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ width: 60 }}>Name</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="How DNS works" style={{ flex: 1 }} />
      </label>
      {id && (
        <span className="muted" style={{ fontSize: 13, marginLeft: 70 }}>
          Its folder: src/{id}/
        </span>
      )}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={10}
        aria-label="What the narrator says, one paragraph per scene"
        style={{ width: "100%", resize: "vertical", fontSize: 16 }}
        placeholder={"What the narrator says. Leave an empty line between scenes.\n\nEvery time you open a website, your computer first asks where it lives...\n\nThat question goes to a DNS server..."}
      />
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <Button kind="primary" disabled={!!problem || saving} onClick={create}>
          {saving ? "Creating..." : "Create video"}
        </Button>
        {close && (
          <Button kind="ghost" onClick={close}>
            Cancel
          </Button>
        )}
        <span className="muted" style={{ fontSize: 13 }}>
          {problem || `${scenes} scene${scenes === 1 ? "" : "s"}, about ${fmtTime(Math.max(2 * scenes, text.replace(/\s+/g, " ").length / 15))}. Next: voice it. Each scene shows its words until Claude Code draws its picture.`}
        </span>
      </div>
    </div>
  );
};

createRoot(document.getElementById("root")!).render(<App />);
