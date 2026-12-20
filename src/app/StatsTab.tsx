import React, { useEffect, useState } from "react";
import { api, Usage, VideoDetail, WorkStats } from "./api";
import { Button, UI } from "./ui";

// A video's Stats page: every Claude Code request that worked on it, with its
// tokens and what it would cost at Claude's API price and at GPT Astra's, plus
// the totals. The numbers come from scripts/lib/work.mjs (also `npm run work`).

const tok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const usd = (n: number) => (n > 0 && n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`);
const dur = (ms: number) => {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(s % 60).padStart(2, "0")}s`;
};
const inTok = (u: Usage) => u.input + u.write5m + u.write1h + u.read;
const cachedPct = (u: Usage) => Math.round((100 * u.read) / Math.max(inTok(u), 1));
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const modelName = (m: string) => m.replace(/^claude-/, "").replace(/-(\d+)-(\d+)/, " $1.$2").replace(/-(\d+)$/, " $1").replace(/^\w/, (c) => c.toUpperCase());

const Tile: React.FC<{ label: string; value: string; sub?: string; tone?: string }> = ({ label, value, sub, tone }) => (
  <div className="card" style={{ padding: "12px 16px", minWidth: 150, flex: 1 }}>
    <div className="muted" style={{ fontSize: 13 }}>{label}</div>
    <div style={{ font: `700 28px/1.15 ${UI.display}`, color: tone ?? UI.night, fontVariantNumeric: "tabular-nums" }}>{value}</div>
    {sub && <div className="muted" style={{ fontSize: 13 }}>{sub}</div>}
  </div>
);

const th: React.CSSProperties = { textAlign: "right", padding: "8px 10px", fontSize: 13, color: UI.muted, fontWeight: 600, borderBottom: `1px solid ${UI.line}`, whiteSpace: "nowrap" };
const td: React.CSSProperties = { textAlign: "right", padding: "8px 10px", fontSize: 14, borderTop: `1px solid ${UI.quiet}`, whiteSpace: "nowrap", verticalAlign: "top" };

export const StatsTab: React.FC<{ v: VideoDetail }> = ({ v }) => {
  const [s, setS] = useState<WorkStats | null>(null);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);
  useEffect(() => {
    setError("");
    api.stats(v.id).then(setS, (e) => setError(e.message));
  }, [v.id, n]);

  if (error) return <div className="card" style={{ padding: 16, color: UI.bad }}>{error}</div>;
  if (!s) return <div className="muted">Reading Claude Code's logs...</div>;
  if (s.missing)
    return (
      <div className="card muted" style={{ padding: 16 }}>
        No Claude Code logs for this repo yet (looked in <code>{s.missing}</code>). Stats appear here once you ask Claude Code to work on this video.
      </div>
    );

  const t = s.total;
  const rows = [...s.requests].reverse(); // newest first
  const ratio = t.cost > 0 ? t.astra / t.cost : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Tile label="Requests" value={String(t.requests)} sub={`${t.apiCalls} model calls`} />
        <Tile label="Time working" value={dur(t.activeMs)} sub={`${dur(t.wallMs)} from prompt to done`} />
        <Tile label="Tokens in" value={tok(inTok(t.usage))} sub={`${cachedPct(t.usage)}% read from cache`} />
        <Tile label="Tokens out" value={tok(t.usage.output)} />
        <Tile label="Claude API price" value={usd(t.cost)} tone={UI.accent} sub="at the model that ran it" />
        <Tile label={`${s.compare.name} price`} value={usd(t.astra)} sub={ratio ? `${ratio.toFixed(1)}x the Claude price` : "same tokens, OpenAI rates"} />
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "10px 14px 4px" }}>
          <b style={{ flex: 1 }}>Each request</b>
          <Button small onClick={() => setN(n + 1)}>Refresh</Button>
        </div>
        {!rows.length ? (
          <div className="muted" style={{ padding: "8px 14px 16px" }}>No Claude Code request has changed this video's files yet.</div>
        ) : (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr>
                <th style={{ ...th, textAlign: "left" }}>When</th>
                <th style={{ ...th, textAlign: "left", width: "40%" }}>Request</th>
                <th style={{ ...th, textAlign: "left" }}>Model</th>
                <th style={th}>Time</th>
                <th style={th}>Tokens in</th>
                <th style={th}>Cached</th>
                <th style={th}>Tokens out</th>
                <th style={th}>Claude API</th>
                <th style={th}>{s.compare.name}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.start}>
                  <td style={{ ...td, textAlign: "left" }} className="muted">{when(r.start)}</td>
                  <td style={{ ...td, textAlign: "left", whiteSpace: "normal" }} title={r.prompt}>
                    {r.prompt.length > 140 ? r.prompt.slice(0, 139) + "…" : r.prompt}
                    {r.videos.length > 1 && <div className="muted" style={{ fontSize: 12 }}>also counted for {r.videos.filter((x) => x !== v.id).join(", ")}</div>}
                  </td>
                  <td style={{ ...td, textAlign: "left" }}>{r.models.map(modelName).join(", ")}</td>
                  <td style={td} title={`${dur(r.wallMs)} from prompt to done`}>{dur(r.activeMs)}</td>
                  <td style={td}>{tok(inTok(r.usage))}</td>
                  <td style={td} className="muted">{cachedPct(r.usage)}%</td>
                  <td style={td}>{tok(r.usage.output)}</td>
                  <td style={{ ...td, fontWeight: 600 }}>{usd(r.cost)}{r.priced ? "" : "*"}</td>
                  <td style={td}>{usd(r.astra)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: UI.quiet }}>
                <td style={{ ...td, textAlign: "left", fontWeight: 700 }} colSpan={3}>All {t.requests} requests</td>
                <td style={{ ...td, fontWeight: 700 }}>{dur(t.activeMs)}</td>
                <td style={{ ...td, fontWeight: 700 }}>{tok(inTok(t.usage))}</td>
                <td style={td} className="muted">{cachedPct(t.usage)}%</td>
                <td style={{ ...td, fontWeight: 700 }}>{tok(t.usage.output)}</td>
                <td style={{ ...td, fontWeight: 700 }}>{usd(t.cost)}</td>
                <td style={{ ...td, fontWeight: 700 }}>{usd(t.astra)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      <ul className="muted" style={{ fontSize: 13, margin: 0, paddingLeft: 18 }}>
        <li>A request is one prompt you typed and everything Claude Code did until your next one. It counts here when it changed this video's files or ran a command for it.</li>
        <li><b>Time</b> leaves out gaps over 5 minutes (waiting for you). <b>Tokens in</b> includes tokens read from the prompt cache.</li>
        <li>
          Prices are estimates at API list prices ({s.pricesAsOf}). <b>{s.compare.name}</b> prices the same token counts at OpenAI's rates for <code>{s.compare.model}</code>; its tokenizer counts a little differently. On a Claude or ChatGPT subscription you aren't billed per token.
        </li>
        {s.unknownModels.length > 0 && <li>* No Claude price for {s.unknownModels.join(", ")} - add it in <code>scripts/lib/work.mjs</code>.</li>}
        <li>The same report in the terminal: <code>npm run work -- {v.id}</code></li>
      </ul>
    </div>
  );
};
