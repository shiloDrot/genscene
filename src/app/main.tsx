// The dashboard (`npm start`, then http://localhost:5173/app): every video,
// each in three steps - voice it, make the video (Claude Code draws the
// pictures; a button renders), watch it. Runs on this computer only; the
// server side is scripts/lib/dashboard.mjs.
import "./fonts";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, fmtTime, Job, VideoSummary } from "./api";
import { Button, CSS, doing, JobPanel, nextStep, StepMeter, UI } from "./ui";
import { AppContext, Ctx, Examples, VideoPage } from "./VideoPage";
import { closedFolders, FolderNode, folderTree, saveClosedFolders } from "../engine/folders";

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
      <header style={{ position: "sticky", top: 0, zIndex: 5, background: UI.night, color: UI.nightInk, display: "flex", alignItems: "center", gap: 14, padding: "0 28px", height: 54 }}>
        <a href="#/" style={{ font: `700 19px ${UI.display}`, color: "white", textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
          <Logo />
          GenScene
        </a>
        {page === "v" && (
          <>
            <span aria-hidden style={{ color: UI.nightLine, fontSize: 20 }}>/</span>
            <a href="#/" style={{ color: UI.nightMuted, textDecoration: "none", fontSize: 14 }}>
              Videos
            </a>
            <span aria-hidden style={{ color: UI.nightLine, fontSize: 20 }}>/</span>
            <span style={{ color: "white", fontWeight: 500, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
              {videos?.find((v) => v.id === id)?.title ?? id}
            </span>
          </>
        )}
        <span style={{ marginLeft: "auto", display: "flex", gap: 14, alignItems: "center", fontSize: 14 }}>
          {!connected && <span style={{ color: UI.amber, fontWeight: 600 }}>Server stopped - run npm start</span>}
          <span style={{ color: UI.nightMuted }} title="Everything runs on this computer">
            <span style={{ color: connected ? UI.live : UI.amber }}>●</span> local
          </span>
        </span>
      </header>
      <div role={notice?.bad ? "alert" : "status"} aria-live={notice?.bad ? "assertive" : "polite"} style={{ position: "fixed", top: 66, left: "50%", transform: "translateX(-50%)", zIndex: 20, maxWidth: "80vw" }}>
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
    <div style={{ padding: "36px 28px 120px", maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <h1>Your videos</h1>
          <div className="muted" style={{ marginTop: 6 }}>
            {videos && videos.length > 0 ? `${videos.length} videos, ${videos.filter((v) => !nextStep(v)).length} ready to watch. ` : ""}
            Each one goes voice, video, watch, all on this computer.
          </div>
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
          <div className="card" style={{ overflow: "hidden" }}>
            <VideoRows node={folderTree(videos, (v) => v.folder)} depth={0} />
          </div>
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

/**
 * The home list: folders first ("folder" in a video's voiceover.json; click
 * to open or close, remembered in this browser), then videos with no folder.
 * Inside a folder, drag a video or use its arrows to move it; the order is
 * kept in videos/order.json and the studio lists videos the same way.
 */
const VideoRows: React.FC<{ node: FolderNode<VideoSummary>; depth: number }> = ({ node, depth }) => {
  const ctx = React.useContext(AppContext);
  const [closed, setClosed] = useState(closedFolders);
  const toggle = (path: string) => {
    const next = new Set(closedFolders());
    if (next.has(path)) next.delete(path);
    else next.add(path);
    saveClosedFolders(next);
    setClosed(next);
  };
  const pad = 16 + depth * 22;
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const ids = node.items.map((v) => v.id);
  /** Moves a video to position `to` among the videos of this folder. */
  const move = (id: string, to: number) => {
    if (to < 0 || to >= ids.length || ids.indexOf(id) === to) return;
    const next = ids.filter((x) => x !== id);
    next.splice(to, 0, id);
    api.setOrder(next).catch((e) => ctx.notify((e as Error).message, true));
  };
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {node.folders.map((f, i) => {
        const open = !closed.has(f.path);
        return (
          <li key={f.path} style={{ borderTop: depth === 0 && i === 0 ? "none" : `1px solid ${UI.line}` }}>
            <button
              onClick={() => toggle(f.path)}
              aria-expanded={open}
              style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: `12px 16px 12px ${pad}px`, border: "none", background: depth ? UI.card : UI.quiet, cursor: "pointer", font: "inherit", color: UI.ink, textAlign: "left" }}
            >
              <span aria-hidden style={{ width: 14, color: UI.muted, display: "inline-block", transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" }}>▸</span>
              <span style={{ flex: 1, font: `600 17px ${UI.display}`, color: UI.night }}>{f.name}</span>
              <span className="muted" style={{ fontSize: 13 }}>
                {f.count} {f.count === 1 ? "video" : "videos"}
              </span>
            </button>
            {open && <VideoRows node={f} depth={depth + 1} />}
          </li>
        );
      })}
      {node.items.map((v, i) => {
        const next = nextStep(v);
        const job = ctx.active(v.id);
        return (
          <li
            key={v.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              setDragging(v.id);
            }}
            onDragEnd={() => {
              setDragging(null);
              setOver(null);
            }}
            onDragOver={(e) => {
              if (!dragging) return; // from another folder, or not a video
              e.preventDefault();
              setOver(v.id);
            }}
            onDrop={(e) => {
              if (!dragging) return;
              e.preventDefault();
              move(dragging, i);
            }}
            className="videoitem"
            style={{ display: "flex", alignItems: "center", opacity: dragging === v.id ? 0.4 : 1, background: over === v.id && dragging !== v.id ? UI.accentSoft : undefined, borderTop: depth === 0 && i === 0 && !node.folders.length ? "none" : `1px solid ${UI.line}` }}
          >
            <a href={`#/v/${v.id}`} draggable={false} className="videorow" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 14, padding: `10px 16px 10px ${pad + (depth ? 24 : 0)}px`, textDecoration: "none", color: UI.ink }}>
              <Thumb src={v.poster} />
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                <span dir="auto" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 600, fontSize: 15, textAlign: "left" }}>{v.title ?? v.id}</span>
                {v.title && (
                  <span className="muted" style={{ fontSize: 12, fontFamily: UI.mono }}>
                    {v.id}
                  </span>
                )}
              </span>
              <span className="muted hide-narrow" style={{ fontSize: 13, width: 52, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                {v.estimated ? "~" : ""}
                {fmtTime(v.seconds)}
              </span>
              <span className="hide-narrow" style={{ width: 240, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
                <StepMeter v={v} />
                <span style={{ fontSize: 13, color: job ? UI.accent : next ? UI.muted : UI.good, fontWeight: job || !next ? 600 : 400, whiteSpace: "nowrap" }}>{job ? doing(job) : next ? `Next: ${next.text.toLowerCase()}` : "Ready to watch"}</span>
              </span>
            </a>
            {ids.length > 1 && (
              <span className="movers" style={{ display: "flex", flexDirection: "column", paddingRight: 8 }}>
                <button className="btn small ghost" disabled={i === 0} onClick={() => move(v.id, i - 1)} title="Move up" aria-label={`Move ${v.title ?? v.id} up`}>
                  ↑
                </button>
                <button className="btn small ghost" disabled={i === ids.length - 1} onClick={() => move(v.id, i + 1)} title="Move down" aria-label={`Move ${v.title ?? v.id} down`}>
                  ↓
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

/** A video's poster, small - or an empty frame until it's rendered. */
const Thumb: React.FC<{ src: string | null }> = ({ src }) => (
  <span style={{ width: 112, height: 63, borderRadius: 6, background: UI.quiet, border: `1px solid ${UI.line}`, flexShrink: 0, overflow: "hidden", display: "inline-flex", alignItems: "center", justifyContent: "center", color: UI.muted, fontSize: 11 }}>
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
  const [lang, setLang] = useState("en");
  // The folder name; follows the name until edited. A Hebrew name has no
  // Latin letters to make one from, so it is typed in by hand.
  const [folder, setFolder] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const id = folder ?? slug(name);
  const scenes = text.split(/\n\s*\n/).filter((t) => t.trim()).length;
  const problem = !id ? (name.trim() ? "Give it a folder name (English letters)" : "Give it a name") : taken.includes(id) ? `"${id}" already exists` : !scenes ? "Write what it says" : "";

  const create = async () => {
    setSaving(true);
    try {
      await api.create(id, name.trim(), text, lang);
      location.hash = `#/v/${id}/voice`;
    } catch (e) {
      ctx.notify((e as Error).message, true);
      setSaving(false);
    }
  };
  return (
    <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12, borderTop: `3px solid ${UI.accent}` }}>
      <h2>{close ? "New video" : "Make your first video"}</h2>
      <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ width: 76, fontWeight: 500 }}>Name</span>
        <input autoFocus dir="auto" value={name} onChange={(e) => setName(e.target.value)} placeholder="How DNS works" style={{ flex: 1 }} />
      </label>
      <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ width: 76, fontWeight: 500 }}>Folder</span>
        <span className="muted" style={{ fontSize: 13 }}>videos/</span>
        <input
          value={id}
          onChange={(e) => setFolder(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 61))}
          placeholder="how-dns-works"
          aria-label="Folder name"
          style={{ flex: 1 }}
        />
      </label>
      <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ width: 76, fontWeight: 500 }}>Language</span>
        <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ flex: 1 }}>
          <option value="en">English</option>
          <option value="he">Hebrew - right to left, Hebrew voice (one-time setup)</option>
        </select>
      </label>
      <textarea
        dir="auto"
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

// Vite tells every open page to reload when a file it serves changes - the
// voice writing videos/<id>/durations.json (which the studio imports) reloaded
// this page and threw it back to the top. The dashboard gets its data live
// (/api/events), so it reloads only for its own code: a file this page loaded.
// (A payload path naming another .html page makes Vite's client skip the reload.)
if (import.meta.hot) {
  import.meta.hot.on("vite:beforeFullReload", (payload: { path?: string; triggeredBy?: string }) => {
    const file = payload.triggeredBy?.replace(/\\/g, "/");
    if (!file) return;
    const loaded = performance.getEntriesByType("resource").some((e) => {
      const p = new URL(e.name).pathname;
      return p.startsWith("/src/") && file.endsWith(decodeURIComponent(p));
    });
    if (!loaded) payload.path = "/genscene-dashboard-skips-this-reload.html";
  });
}

createRoot(document.getElementById("root")!).render(<App />);
