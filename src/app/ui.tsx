import React, { useEffect, useRef, useState } from "react";
import { Job, Stage, VideoSummary } from "./api";

export { UI } from "./palette";
import { UI } from "./palette";

export const CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; background: ${UI.bg}; color: ${UI.ink}; font: 15px/1.55 ${UI.font}; font-feature-settings: "tnum" 1; -webkit-font-smoothing: antialiased; }
  h1, h2, h3 { font-family: ${UI.display}; letter-spacing: -0.01em; color: ${UI.night}; line-height: 1.1; }
  h1 { font-size: 34px; font-weight: 700; margin: 0; }
  h2 { font-size: 20px; font-weight: 600; margin: 0; }
  :focus-visible { outline: 2px solid ${UI.accent}; outline-offset: 2px; }
  ::selection { background: ${UI.accentSoft}; }
  a { color: ${UI.accent}; text-underline-offset: 2px; }
  a:hover { color: ${UI.accentDeep}; }
  button { font: inherit; }
  code { font-family: ${UI.mono}; font-size: .86em; }
  .btn { border: 1px solid ${UI.line}; background: ${UI.card}; color: ${UI.ink}; border-radius: 8px; padding: 7px 14px; cursor: pointer; font-weight: 600; font-size: 14px; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: background .12s, border-color .12s, color .12s; }
  .btn:hover:not(:disabled) { border-color: ${UI.accent}; color: ${UI.accent}; }
  .btn.primary { background: ${UI.accent}; border-color: ${UI.accent}; color: white; padding: 9px 16px; }
  .btn.primary:hover:not(:disabled) { background: ${UI.accentDeep}; border-color: ${UI.accentDeep}; color: white; }
  .btn.small { padding: 3px 9px; font-size: 13px; border-radius: 6px; }
  .btn.ghost { border-color: transparent; background: transparent; color: ${UI.muted}; }
  .btn.ghost:hover:not(:disabled) { background: ${UI.quiet}; border-color: transparent; color: ${UI.ink}; }
  /* Disabled: a solid quiet fill and muted text, not see-through - the label stays readable. */
  .btn:disabled, .btn.primary:disabled { background: ${UI.quiet}; border-color: ${UI.line}; color: ${UI.muted}; cursor: default; }
  .btn.ghost:disabled { background: transparent; border-color: transparent; color: ${UI.line}; }
  .linkbtn { border: none; background: none; padding: 0; color: ${UI.accent}; cursor: pointer; font-weight: 600; font-size: 14px; }
  .linkbtn:hover { color: ${UI.accentDeep}; text-decoration: underline; text-underline-offset: 2px; }
  .card { background: ${UI.card}; border: 1px solid ${UI.line}; border-radius: 10px; }
  .card-title { font: 600 17px/1.2 ${UI.display}; color: ${UI.night}; }
  textarea, input, select { font: inherit; border: 1px solid ${UI.line}; border-radius: 8px; padding: 7px 10px; background: white; color: ${UI.ink}; }
  textarea { line-height: 1.6; }
  textarea:focus, input:focus, select:focus { outline: 3px solid ${UI.accentSoft}; outline-offset: 0; border-color: ${UI.accent}; }
  input[type=range] { padding: 0; border: none; }
  input[type=checkbox] { accent-color: ${UI.accent}; }
  details > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 8px; }
  details > summary::-webkit-details-marker { display: none; }
  details > summary::before { content: ""; width: 7px; height: 7px; border-right: 2px solid ${UI.muted}; border-bottom: 2px solid ${UI.muted}; transform: rotate(-45deg); transition: transform .15s; flex-shrink: 0; }
  details[open] > summary::before { transform: rotate(45deg); }
  pre { font: 13px/1.5 ${UI.mono}; margin: 0; white-space: pre-wrap; word-break: break-word; }
  .muted { color: ${UI.muted}; }
  .rowbtn { border: none; background: transparent; text-align: left; color: inherit; cursor: pointer; }
  /* Home: a video row. Its move arrows show on hover or keyboard focus. */
  .videorow { transition: background .12s; }
  .videorow:hover { background: ${UI.accentSoft}; }
  .videoitem .movers { opacity: 0; transition: opacity .12s; }
  .videoitem:hover .movers, .videoitem:focus-within .movers { opacity: 1; }
  /* The three steps, joined like clips on a track. */
  .stepper { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; background: ${UI.card}; border: 1px solid ${UI.line}; border-radius: 12px; padding: 5px; }
  .step { position: relative; text-align: left; border: none; background: transparent; border-radius: 8px; padding: 10px 14px 10px 16px; cursor: pointer; color: ${UI.ink}; display: flex; gap: 12px; align-items: center; min-width: 0; }
  .step:hover { background: ${UI.quiet}; }
  .step[aria-selected=true] { background: ${UI.night}; color: ${UI.nightInk}; }
  .step + .step::before { content: ""; position: absolute; left: -1px; top: 14px; bottom: 14px; border-left: 1px solid ${UI.line}; }
  .step[aria-selected=true]::before, .step[aria-selected=true] + .step::before { display: none; }
  .step-n { font: 700 28px/1 ${UI.display}; color: ${UI.line}; width: 22px; text-align: center; font-variant-numeric: tabular-nums; }
  .step[aria-selected=true] .step-n { color: ${UI.amber}; }
  .step-title { font: 600 18px/1.15 ${UI.display}; display: flex; align-items: center; gap: 8px; }
  .step-detail { font-size: 13px; color: ${UI.muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .step[aria-selected=true] .step-detail { color: ${UI.nightMuted}; }
  /* Voice step: a scene card, its number in a gutter. */
  .scene { display: grid; grid-template-columns: 44px minmax(0, 1fr); }
  .scene-n { font: 700 22px/1 ${UI.display}; color: ${UI.muted}; text-align: center; padding-top: 14px; border-right: 1px solid ${UI.quiet}; font-variant-numeric: tabular-nums; }
  .scene.dirty .scene-n { color: ${UI.warn}; background: ${UI.warnSoft}; border-top-left-radius: 9px; border-bottom-left-radius: 9px; }
  .scene-body { padding: 10px 12px 10px 14px; min-width: 0; }
  .scene-tools .btn.ghost { color: ${UI.muted}; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { * { animation-duration: 2s !important; transition: none !important; } }
  @media (max-width: 900px) {
    .stepper { grid-template-columns: 1fr; }
    .step + .step::before { display: none; }
    .two-col { grid-template-columns: minmax(0, 1fr) !important; }
    .two-col > .side { position: static !important; }
    .hide-narrow { display: none !important; }
  }
`;

export const Button: React.FC<{
  onClick?: () => void;
  kind?: "primary" | "ghost";
  small?: boolean;
  disabled?: boolean;
  title?: string;
  label?: string;
  children: React.ReactNode;
}> = ({ onClick, kind, small, disabled, title, label, children }) => (
  <button className={["btn", kind, small && "small"].filter(Boolean).join(" ")} onClick={onClick} disabled={disabled} title={title} aria-label={label}>
    {children}
  </button>
);

export const STAGE_COLOR: Record<Stage, [string, string]> = {
  ok: [UI.good, UI.goodSoft],
  todo: [UI.muted, UI.quiet],
  stale: [UI.warn, UI.warnSoft],
  failed: [UI.bad, UI.badSoft],
  none: [UI.line, "transparent"],
};

export type StepName = "voice" | "video" | "watch";
export const STEPS: { name: StepName; n: number; title: string }[] = [
  { name: "voice", n: 1, title: "Voice" },
  { name: "video", n: 2, title: "Video" },
  { name: "watch", n: 3, title: "Watch" },
];

export const Badge: React.FC<{ stage: Stage; children: React.ReactNode }> = ({ stage, children }) => {
  const [fg, bg] = STAGE_COLOR[stage];
  return <span style={{ color: fg, background: bg, borderRadius: 5, padding: "1px 7px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>{children}</span>;
};

const MARK_WORD: Record<Stage, string> = { ok: "done", stale: "out of date", failed: "failed", todo: "not done yet", none: "not needed" };

export const Mark: React.FC<{ stage: Stage; size?: number }> = ({ stage, size = 14 }) => {
  const [fg] = STAGE_COLOR[stage];
  const glyph = { ok: "✓", stale: "↻", failed: "!", todo: "", none: "–" }[stage];
  return (
    <span role="img" aria-label={MARK_WORD[stage]} style={{ width: size, height: size, borderRadius: 99, border: `2px solid ${fg}`, background: stage === "ok" ? fg : "white", color: stage === "ok" ? "white" : fg, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.62, fontWeight: 700, flexShrink: 0 }}>
      {glyph}
    </span>
  );
};

// The words for states, the same everywhere: "done" / "out of date" (made from
// an older version of something) / "not ... yet" / "unsaved" (edits on this page).

/** The three steps' states: the narration voiced; the video rendered from the latest everything; something to watch. */
export function stepStates(v: VideoSummary): Record<StepName, Stage> {
  const s = v.stages;
  return {
    voice: s.script !== "ok" ? "todo" : s.voice,
    video: s.check === "failed" && s.render === "ok" ? "failed" : s.render,
    watch: s.render,
  };
}

/** One line per step, under its tab. */
export function stepDetail(v: VideoSummary, step: StepName): string {
  const s = v.stages;
  if (step === "voice") return s.script !== "ok" ? "no narration yet" : s.voice === "ok" ? `${v.sceneCount} scenes, voiced` : s.voice === "stale" ? "some scenes out of date" : "not voiced yet";
  if (step === "video") {
    const pictures = v.builtCount === v.sceneCount ? "every scene has a picture" : `${v.builtCount} of ${v.sceneCount} scenes have a picture`;
    return `${pictures} - ${s.render === "todo" ? "not rendered yet" : s.render === "stale" ? "render out of date" : "rendered"}`;
  }
  return s.render === "todo" ? "nothing to watch yet" : s.render === "stale" ? "out of date" : "ready to watch";
}

/** The first step that isn't done, in words - what to do next. */
export function nextStep(v: VideoSummary): { step: StepName; text: string } | null {
  const s = v.stages;
  if (s.script !== "ok") return { step: "voice", text: "Write the narration" };
  if (s.voice !== "ok") return { step: "voice", text: s.voice === "stale" ? "Voice the out-of-date scenes" : "Voice the narration" };
  if (v.builtCount < v.sceneCount) return { step: "video", text: "Ask Claude Code for the pictures" };
  if (s.render !== "ok") return { step: "video", text: s.render === "stale" ? "Render again (out of date)" : "Render the video" };
  if (s.check === "failed") return { step: "video", text: "Fix the layout problems" };
  return null;
}

/** What a running command is doing, in words. */
export const DOING: Record<string, string> = {
  voice: "Voicing",
  "voice-samples": "Making voice samples",
  capture: "Capturing the website",
  check: "Checking the layout",
  publish: "Rendering",
  shots: "Making stills",
  typecheck: "Checking the code",
};
export const doing = (j: Job) => `${DOING[j.cmd] ?? j.label}${j.status === "queued" ? " (waiting)" : ""}${j.progress != null && j.status === "running" ? ` ${Math.round(j.progress * 100)}%` : "..."}`;

/** Kokoro voice ids, in words: "af_heart" -> "Heart - US, female". */
const ACCENT: Record<string, string> = { a: "US", b: "UK", e: "Spanish", f: "French", h: "Hindi", i: "Italian", j: "Japanese", p: "Portuguese", z: "Chinese" };
export const voiceLabel = (id: string) => {
  if (id === "he_noa") return "Noa - Hebrew, female (Piper)";
  const blue = id.match(/^he_blue_(\w+)$/);
  if (blue) {
    const male = ["adam", "daniel", "david", "jonathan", "ethan", "michael", "ariel"].includes(blue[1]);
    return `${blue[1].charAt(0).toUpperCase()}${blue[1].slice(1)} - Hebrew, ${male ? "male" : "female"} (BlueTTS)`;
  }
  const m = id.match(/^([a-z])([fm])_(\w+)$/);
  if (!m) return id;
  return `${m[3].charAt(0).toUpperCase()}${m[3].slice(1)} - ${ACCENT[m[1]] ?? m[1]}, ${m[2] === "f" ? "female" : "male"}`;
};

export const Spinner: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <span role="img" aria-label="running" style={{ width: size, height: size, borderRadius: 99, border: `2px solid ${UI.accentSoft}`, borderTopColor: UI.accent, display: "inline-block", animation: "spin .8s linear infinite", flexShrink: 0 }} />
);

/** The last few non-empty lines of a log - usually where the reason for a failure is. */
export const tail = (log: string | undefined, n = 8) =>
  (log ?? "")
    .split("\n")
    .filter((l) => l.trim())
    .slice(-n)
    .join("\n");

/** Running and recent commands, with their output. */
export const JobPanel: React.FC<{ jobs: Job[]; logs: Record<number, string>; open: boolean; setOpen: (o: boolean) => void; selected: number | null; select: (n: number) => void; cancel: (n: number) => void }> = ({ jobs, logs, open, setOpen, selected, select, cancel }) => {
  const recent = [...jobs].reverse();
  const shown = jobs.find((j) => j.n === selected) ?? recent.find((j) => j.status === "running") ?? recent[0];
  const logRef = useRef<HTMLPreElement>(null);
  const [follow, setFollow] = useState(true);
  useEffect(() => {
    if (follow && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs, shown?.n, follow, open]);
  if (!jobs.length) return null;
  const running = jobs.find((j) => j.status === "running");
  const queued = jobs.filter((j) => j.status === "queued").length;
  return (
    <section aria-label="Commands and their output" style={{ position: "fixed", left: 0, right: 0, bottom: 0, background: UI.card, borderTop: `1px solid ${UI.line}`, boxShadow: "0 -6px 20px rgba(15,42,74,.10)", zIndex: 10 }}>
      <button className="rowbtn" aria-expanded={open} onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 16px", width: "100%" }}>
        {running ? <Spinner size={16} /> : <JobMark status={recent[0].status} />}
        <span style={{ fontWeight: 600 }}>{running ? running.label : `${recent[0].label} - ${statusWord(recent[0])}`}</span>
        {running?.progress != null && <Progress value={running.progress} />}
        {queued > 0 && <span className="muted">+{queued} waiting</span>}
        <span style={{ marginLeft: "auto" }} className="muted">
          {open ? "Hide output ▾" : "Show output ▴"}
        </span>
      </button>
      {open && shown && (
        <div style={{ display: "flex", height: "38vh", borderTop: `1px solid ${UI.line}` }}>
          <ul style={{ width: 300, overflowY: "auto", borderRight: `1px solid ${UI.line}`, listStyle: "none", margin: 0, padding: 0 }}>
            {recent.map((j) => (
              <li key={j.n} style={{ display: "flex", alignItems: "center", background: j.n === shown.n ? UI.accentSoft : "transparent" }}>
                <button className="rowbtn" aria-current={j.n === shown.n || undefined} onClick={() => select(j.n)} style={{ flex: 1, minWidth: 0, padding: "8px 12px", display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                  {j.status === "running" ? <Spinner size={14} /> : <JobMark status={j.status} />}
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={j.label}>
                    {j.label}
                  </span>
                </button>
                {(j.status === "running" || j.status === "queued") && (
                  <button className="btn small ghost" style={{ marginRight: 6 }} onClick={() => cancel(j.n)} aria-label={`Stop ${j.label}`}>
                    Stop
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
            <div style={{ padding: "6px 12px", fontSize: 13, display: "flex", gap: 12, borderBottom: `1px solid ${UI.line}` }}>
              <code style={{ fontFamily: UI.mono }}>{shown.label}</code>
              <span className="muted" title={shown.code != null ? `exit code ${shown.code}` : undefined}>
                {statusWord(shown)}
              </span>
              <label style={{ marginLeft: "auto" }} className="muted">
                <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} style={{ verticalAlign: "middle" }} /> follow
              </label>
            </div>
            <pre ref={logRef} tabIndex={0} aria-label="Output" style={{ flex: 1, overflow: "auto", padding: 14, background: UI.night, color: UI.nightInk }}>
              {logs[shown.n] || (shown.status === "queued" ? "Waiting for the command before it to finish..." : "")}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
};

export const statusWord = (j: Job) => {
  const took = j.started && j.ended ? ` in ${Math.round((j.ended - j.started) / 1000)} s` : "";
  return { queued: "waiting", running: "running", cancelling: "stopping", ok: `done${took}`, failed: "failed", cancelled: "stopped" }[j.status];
};

const JobMark: React.FC<{ status: Job["status"] }> = ({ status }) => <Mark stage={status === "ok" ? "ok" : status === "failed" ? "failed" : "todo"} size={16} />;

export const Progress: React.FC<{ value: number; width?: number }> = ({ value, width = 120 }) => {
  const pct = Math.round(value * 100);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress" style={{ width, height: 6, background: UI.accentSoft, borderRadius: 99, overflow: "hidden" }}>
        <span style={{ display: "block", width: `${pct}%`, height: "100%", background: UI.accent }} />
      </span>
      <span className="muted" style={{ fontSize: 13 }}>
        {pct}%
      </span>
    </span>
  );
};

/** Copies a ready-made request for Claude Code. */
export const Prompt: React.FC<{ text: string }> = ({ text }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: UI.bg, border: `1px dashed ${UI.line}`, borderRadius: 8, padding: "8px 10px" }}>
      <span style={{ flex: 1, fontSize: 14 }}>{text}</span>
      <Button
        small
        label={copied ? "Copied" : "Copy this request"}
        onClick={() => {
          navigator.clipboard.writeText(text).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
};

/** A video's three steps as three short bars: filled when done, amber when out of date, red when failed. */
export const StepMeter: React.FC<{ v: VideoSummary }> = ({ v }) => {
  const states = stepStates(v);
  const fill: Record<Stage, string> = { ok: UI.good, stale: UI.amber, failed: UI.bad, todo: UI.quiet, none: UI.quiet };
  return (
    <span role="img" aria-label={STEPS.map((s) => `${s.title}: ${MARK_WORD[states[s.name]]}`).join(", ")} style={{ display: "inline-flex", gap: 3 }}>
      {STEPS.map((s) => (
        <span key={s.name} title={`${s.title}: ${MARK_WORD[states[s.name]]}`} style={{ width: 18, height: 6, borderRadius: 2, background: fill[states[s.name]], boxShadow: states[s.name] === "todo" ? `inset 0 0 0 1px ${UI.line}` : "none" }} />
      ))}
    </span>
  );
};
