import React from "react";
import { Sequence, useCurrentFrame } from "../engine";
import { Card } from "../shared/blocks";
import { ChapterCard } from "../shared/ChapterCard";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import { ChatBubble, CheckCircle, Cloud, CrossCircle, Doc, Globe, Laptop, Lightbulb, Phone, Warning } from "../shared/icons";
import { Callout, Chat, CodeView, center, Cursor, mono, Rect, SCREEN, Terminal, TITLE_H, typedBetween, Window } from "../shared/screen";
import { ChevronGap, StepChip, StepRow, Wave } from "../shared/steps";
import { beats, C, lerp, phraseAt, pop, ramp } from "../shared/theme";
import { Stage, TaskBanner } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// What this repo makes, and how to make a video in the dashboard: Voice ->
// Video -> Show. The dashboard is drawn (not captured), so the video doesn't
// go out of date with every change to the app and shows no real data.

const STEPS = ["Voice", "Video", "Watch"];
const L = SCREEN.light;
const usePhrase = (text: string, voFrames: number) => (p: string) => phraseAt(text, p, voFrames);

// ---------------------------------------------------------------- drawn dashboard

/** The dashboard window, in the same place in every scene that shows it. */
const DASH: Rect = { x: 260, y: 120, w: 1400, h: 740 };
/** A rect inside a window's content area, in stage pixels (for the cursor and callouts). */
const onStage = (r: Rect, win: Rect = DASH): Rect => ({ x: win.x + r.x, y: win.y + TITLE_H + r.y, w: r.w, h: r.h });
const mid = (r: Rect, win: Rect = DASH) => center(onStage(r, win));

const Box: React.FC<{ r: Rect; style?: React.CSSProperties; children?: React.ReactNode }> = ({ r, style, children }) => (
  <div style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, boxSizing: "border-box", ...style }}>{children}</div>
);

const Button: React.FC<{ r: Rect; label: string; primary?: boolean; opacity?: number; size?: number }> = ({ r, label, primary = true, opacity = 1, size = 28 }) => (
  <Box
    r={r}
    style={{
      borderRadius: 12,
      background: primary ? C.accent : L.bg,
      color: primary ? C.card : C.accent,
      border: `3px solid ${C.accent}`,
      fontSize: size,
      fontWeight: 700,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      opacity,
    }}
  >
    {label}
  </Box>
);

const Panel: React.FC<{ r: Rect; opacity?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ r, opacity = 1, style, children }) => (
  <Box r={r} style={{ background: L.bg, border: `2px solid ${L.border}`, borderRadius: 14, opacity, ...style }}>
    {children}
  </Box>
);

const Badge: React.FC<{ good?: boolean; accent?: boolean; label: string; opacity?: number; style?: React.CSSProperties }> = ({ good, accent, label, opacity = 1, style }) => (
  <div
    style={{
      padding: "4px 16px",
      borderRadius: 999,
      fontSize: 24,
      fontWeight: 700,
      whiteSpace: "nowrap",
      background: good ? C.goodSoft : accent ? C.accentSoft : L.panel,
      color: good ? C.good : accent ? C.accent : L.muted,
      opacity,
      ...style,
    }}
  >
    {label}
  </div>
);

/** The three step tabs across the top of a video's page. */
const TABS = STEPS.map((s, i): Rect => ({ x: 30 + i * 220, y: 20, w: 200, h: 56 }));
const Tabs: React.FC<{ current: number }> = ({ current }) => (
  <>
    {STEPS.map((s, i) => (
      <Box
        key={s}
        r={TABS[i]}
        style={{
          borderRadius: 12,
          fontSize: 28,
          fontWeight: 700,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: i === current ? C.accentSoft : L.panel,
          color: i === current ? C.accent : L.muted,
        }}
      >
        {i + 1}. {s}
      </Box>
    ))}
  </>
);

const VideoPage: React.FC<{ current: number; children: React.ReactNode }> = ({ current, children }) => (
  <Window rect={DASH} url="localhost:5173/app" theme="light">
    <Tabs current={current} />
    {children}
  </Window>
);

const PlayButton: React.FC<{ on?: boolean }> = ({ on }) => (
  <div style={{ width: 52, height: 52, borderRadius: 99, background: on ? C.accent : C.accentSoft, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
    <svg width={20} viewBox="0 0 20 24">
      <path d="M2 2 L18 12 L2 22 Z" fill={on ? C.card : C.accent} />
    </svg>
  </div>
);

// ---------------------------------------------------------------- 1. hook

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [titleAt] = beats(text, voFrames);
  const icons = [
    { at: P("describe the video to Claude Code"), label: "You ask", el: <ChatBubble size={150} /> },
    { at: P("writes the words and builds"), label: "Claude Code builds it", el: <Doc size={150} /> },
    { at: P("runs on your own computer"), label: "Runs on your computer", el: <Laptop size={200} /> },
  ];
  const stepAt = [P("voice it,"), P("make the video,"), P("and watch it")];
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt} label="How to">
        Make an explainer video
      </TaskBanner>
      <div style={{ position: "absolute", left: 0, top: 230, width: 1920, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 40 }}>
        {icons.map((ic, i) => {
          const s = pop(f, ic.at - 4);
          return (
            <React.Fragment key={ic.label}>
              {i > 0 && <ChevronGap size={56} opacity={s} />}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22, width: 420, opacity: s, transform: `translateY(${(1 - s) * 30}px)` }}>
                <div style={{ height: 150, display: "flex", alignItems: "center" }}>{ic.el}</div>
                <div style={{ fontSize: 36, fontWeight: 600 }}>{ic.label}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 0, top: 630, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 24 }}>
        {STEPS.map((s, i) => {
          const p = pop(f, stepAt[i] - 4);
          return (
            <React.Fragment key={s}>
              {i > 0 && <ChevronGap size={44} opacity={p} />}
              <StepChip label={`${i + 1}. ${s}`} on={1} size={44} opacity={p} scale={0.9 + 0.1 * p} />
            </React.Fragment>
          );
        })}
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 2. kinds

const KIND_CARDS: Rect[] = [0, 1, 2].map((i) => ({ x: 120 + i * 580, y: 150, w: 520, h: 500 }));
const SITE: Rect = { x: 145, y: 180, w: 470, h: 430 };
const SIGN_UP: Rect = { x: 40, y: 230, w: 190, h: 60 };

const Kinds: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const at = [P("show a real website"), P("explain an idea"), P("draw a terminal")];
  const clickAt = P("a cursor that clicks") + 14;
  const btn = mid(SIGN_UP, SITE);
  const s = at.map((a) => pop(f, a - 4));
  const titles = ["Websites", "Ideas", "Screens"];
  const D = SCREEN.dark;
  const small = (a: number) => pop(f, a - 4);
  return (
    <Stage>
      {KIND_CARDS.map((r, i) => (
        <React.Fragment key={i}>
          <Card style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, opacity: s[i], transform: `translateY(${(1 - s[i]) * 30}px)` }} />
          <div style={{ position: "absolute", left: r.x, top: r.y + r.h + 30, width: r.w, textAlign: "center", fontSize: 42, fontWeight: 700, opacity: s[i] }}>{titles[i]}</div>
        </React.Fragment>
      ))}

      {/* A website, with a cursor and a callout */}
      <div style={{ opacity: s[0] }}>
        <Window rect={SITE} url="your-site.example" theme="light">
          <Box r={{ x: 0, y: 0, w: SITE.w, h: 56 }} style={{ background: L.panel }} />
          <Box r={{ x: 40, y: 100, w: 300, h: 28 }} style={{ background: L.border, borderRadius: 8 }} />
          <Box r={{ x: 40, y: 150, w: 380, h: 20 }} style={{ background: L.panel, borderRadius: 8 }} />
          <Box r={{ x: 40, y: 185, w: 330, h: 20 }} style={{ background: L.panel, borderRadius: 8 }} />
          <Button r={SIGN_UP} label="Sign up" />
        </Window>
        <Callout f={f} at={P("arrows that point at buttons")} rect={onStage(SIGN_UP, SITE)} label="Start here" side="right" />
        <Cursor
          f={f}
          path={[
            { at: P("a cursor that clicks") - 6, x: SITE.x + 380, y: SITE.y + 140 },
            { at: clickAt, x: btn.x, y: btn.y },
          ]}
          clicks={[clickAt]}
        />
      </div>

      {/* An idea, with icons, labels and shapes */}
      <div style={{ position: "absolute", left: KIND_CARDS[1].x, top: KIND_CARDS[1].y, width: 520, height: 500, opacity: s[1] }}>
        <div style={{ position: "absolute", left: 200, top: 50 }}>
          <Lightbulb size={160} />
        </div>
        <div style={{ position: "absolute", left: 40, top: 320, opacity: small(P("icons,")) }}>
          <Globe size={100} />
        </div>
        <div style={{ position: "absolute", left: 172, top: 345, opacity: small(P("labels,")) }}>
          <Badge accent label="A label" style={{ fontSize: 30, padding: "8px 18px" }} />
        </div>
        <div style={{ position: "absolute", left: 360, top: 320, opacity: small(P("and shapes")), display: "flex", gap: 12 }}>
          <div style={{ width: 54, height: 54, borderRadius: 99, background: C.accent }} />
          <div style={{ width: 54, height: 54, borderRadius: 10, background: C.good, marginTop: 46 }} />
        </div>
      </div>

      {/* Drawn screens: a terminal, some code, a chat */}
      <div style={{ opacity: s[2] }}>
        <div style={{ opacity: small(P("draw a terminal")) }}>
          <Window rect={{ x: 1305, y: 170, w: 470, h: 140 }} title="Terminal">
            <Terminal area={{ x: 0, y: 0, w: 470, h: 92 }} lines={[{ text: "$ npm test" }, { text: "12 passed", tone: "good" }]} fontSize={24} lineH={28} />
          </Window>
        </div>
        <div style={{ opacity: small(P("some code")) }}>
          <Window rect={{ x: 1305, y: 330, w: 470, h: 140 }} title="app.ts">
            {[
              [D.keyword, 90, D.fn, 160],
              [D.ident, 140, D.string, 120],
            ].map(([c1, w1, c2, w2], i) => (
              <React.Fragment key={i}>
                <Box r={{ x: 30 + i * 30, y: 22 + i * 34, w: w1 as number, h: 16 }} style={{ background: c1 as string, borderRadius: 6 }} />
                <Box r={{ x: 50 + i * 30 + (w1 as number), y: 22 + i * 34, w: w2 as number, h: 16 }} style={{ background: c2 as string, borderRadius: 6 }} />
              </React.Fragment>
            ))}
          </Window>
        </div>
        <div style={{ opacity: small(P("or a chat")) }}>
          <Window rect={{ x: 1305, y: 490, w: 470, h: 140 }} title="Chat">
            <Chat area={{ x: 0, y: 0, w: 470, h: 92 }} frame={f} messages={[{ who: "you", text: "Hi there" }]} fontSize={24} />
          </Window>
        </div>
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 3. local

const Local: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const voiceAt = P("a model on your computer");
  const noAccount = P("no account to sign up for");
  const open = P("open source");
  const box = P("stay on your machine");
  const sb = pop(f, box - 4);
  return (
    <Stage>
      <div style={{ position: "absolute", left: 830, top: 310, opacity: pop(f, first - 6) }}>
        <Laptop size={300} />
      </div>
      <div style={{ position: "absolute", left: 1210, top: 330, display: "flex", flexDirection: "column", alignItems: "center", gap: 24, opacity: pop(f, voiceAt - 4) }}>
        <Wave f={f} width={300} height={130} play={f > voiceAt} />
        <div style={{ fontSize: 36, fontWeight: 600 }}>The voice</div>
      </div>
      <div style={{ position: "absolute", left: 200, top: 320, display: "flex", flexDirection: "column", alignItems: "center", gap: 24, opacity: pop(f, noAccount - 4) }}>
        <div style={{ position: "relative" }}>
          <Cloud size={240} color={C.muted} />
          <div style={{ position: "absolute", right: -20, bottom: -10 }}>
            <CrossCircle size={80} />
          </div>
        </div>
        <div style={{ fontSize: 36, fontWeight: 600, color: C.muted }}>No account</div>
      </div>
      <div style={{ position: "absolute", left: 1180, top: 610, transform: "translateX(-50%)", opacity: pop(f, open - 4) }}>
        <Badge good label="Open source" style={{ fontSize: 36, padding: "10px 28px" }} />
      </div>
      <div style={{ position: "absolute", left: 700, top: 200, width: 1000, height: 540, borderRadius: 30, border: `5px dashed ${C.accent}`, opacity: sb, transform: `scale(${1.04 - 0.04 * sb})` }} />
      <div style={{ position: "absolute", left: 740, top: 222, fontSize: 34, fontWeight: 700, color: C.accent, opacity: sb }}>Your machine</div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 4. start

const TERM_WIN: Rect = { x: 120, y: 150, w: 820, h: 260 };
const HOME_WIN: Rect = { x: 640, y: 300, w: 1180, h: 560 };
const HOME_ROWS = [
  { name: "how-a-cache-works", len: "0:34", next: "✓ Ready to show" },
  { name: "site-tour", len: "0:25", next: "Next: render the video" },
  { name: "my-new-video", len: "~1:10", next: "Next: make the pictures" },
];
const rowRect = (i: number): Rect => ({ x: 30, y: 100 + i * 96, w: 1120, h: 80 });
const NEXT_COL: Rect = { x: 720, y: 100, w: 420, h: 3 * 96 - 16 };

const Start: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const typeAt = P("run N P M start");
  const opens = P("The dashboard opens");
  const lists = P("It lists your videos");
  const next = P("what to do next");
  const cmd = typedBetween("npm start", f, typeAt + 6, typeAt + 26);
  const so = pop(f, opens - 4);
  return (
    <Stage>
      <div style={{ opacity: pop(f, typeAt - 10) }}>
        <Window rect={TERM_WIN} title="Terminal">
          <Terminal
            area={{ x: 0, y: 0, w: TERM_WIN.w, h: TERM_WIN.h - TITLE_H }}
            lines={[{ text: `$ ${cmd}` }, ...(f > typeAt + 34 ? [{ text: "Dashboard: localhost:5173/app", tone: "muted" as const }] : [])]}
            caret={f < typeAt + 34}
            fontSize={26}
            lineH={40}
          />
        </Window>
      </div>
      <div style={{ opacity: so, transform: `translateY(${(1 - so) * 60}px)` }}>
        <Window rect={HOME_WIN} url="localhost:5173/app" theme="light">
          <div style={{ position: "absolute", left: 30, top: 26, fontSize: 36, fontWeight: 700 }}>Your videos</div>
          {HOME_ROWS.map((r, i) => {
            const s = pop(f, lists + i * 5);
            return (
              <Box key={r.name} r={rowRect(i)} style={{ borderTop: `2px solid ${L.border}`, display: "flex", alignItems: "center", gap: 20, padding: "0 10px", opacity: s }}>
                <b style={{ fontSize: 30, width: 430 }}>{r.name}</b>
                <span style={{ fontSize: 26, color: L.muted, width: 200 }}>{r.len}</span>
                <span style={{ fontSize: 26, marginLeft: "auto", color: r.next.startsWith("✓") ? C.good : L.fg }}>{r.next}</span>
              </Box>
            );
          })}
        </Window>
      </div>
      <Callout f={f} at={next} rect={onStage(NEXT_COL, HOME_WIN)} />
    </Stage>
  );
};

// ---------------------------------------------------------------- 5. ask

const ASK_WIN: Rect = { x: 80, y: 140, w: 1010, h: 660 };
const CHAT_WIN: Rect = { x: 1140, y: 140, w: 700, h: 660 };
const REQUEST_BOX: Rect = { x: 30, y: 100, w: 950, h: 170 };
const COPY: Rect = { x: 820, y: 290, w: 160, h: 56 };
const REQUEST = ["/write-explainer-script A ", "[60-second]", " explainer on ", "[how DNS works]", ", for ", "[beginners]", ". Then voice it."];

const Ask: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const copyAt = P("copy an example request") + 16;
  const pasteAt = P("into Claude Code");
  const brackets = P("words in brackets");
  const writes = P("writes the script and voices it");
  const hi = ramp(f, brackets, 8);
  const edited = f > brackets + 24;
  const copy = mid(COPY, ASK_WIN);
  const sc = pop(f, pasteAt - 4);
  return (
    <Stage>
      <div style={{ opacity: pop(f, first - 6) }}>
        <Window rect={ASK_WIN} url="localhost:5173/app" theme="light">
          <div style={{ position: "absolute", left: 30, top: 30, fontSize: 32, fontWeight: 700 }}>Start a new video</div>
          <Box r={REQUEST_BOX} style={{ background: L.panel, border: `2px solid ${L.border}`, borderRadius: 12, padding: "22px 26px", fontFamily: mono, fontSize: 28, lineHeight: 1.45 }}>
            {REQUEST.map((part, i) =>
              part.startsWith("[") ? (
                <span key={i} style={{ color: C.accent, fontWeight: 700, background: hi > 0.5 ? C.accentSoft : "transparent", borderRadius: 6 }}>
                  {part}
                </span>
              ) : (
                <span key={i}>{part}</span>
              ),
            )}
          </Box>
          <Button r={COPY} label={f > copyAt ? "Copied" : "Copy"} primary={false} size={26} />
          {["how-a-cache-works", "site-tour"].map((n, i) => (
            <Box key={n} r={{ x: 30, y: 420 + i * 80, w: 950, h: 70 }} style={{ borderTop: `2px solid ${L.border}`, display: "flex", alignItems: "center", padding: "0 10px", fontSize: 28, fontWeight: 700, color: L.muted }}>
              {n}
            </Box>
          ))}
        </Window>
      </div>
      <Cursor
        f={f}
        path={[
          { at: first + 4, x: 700, y: 650 },
          { at: copyAt, x: copy.x, y: copy.y },
        ]}
        clicks={[copyAt]}
      />
      <div style={{ opacity: sc, transform: `translateX(${(1 - sc) * 60}px)` }}>
        <Window rect={CHAT_WIN} title="Claude Code">
          <Chat
            area={{ x: 0, y: 0, w: CHAT_WIN.w, h: CHAT_WIN.h - TITLE_H }}
            frame={f}
            fontSize={28}
            messages={[
              { who: "you", at: pasteAt + 6, text: edited ? "/write-explainer-script A 60-second explainer on how a cache works, for beginners. Then voice it." : REQUEST.join("") },
              { who: "them", at: writes, text: "Wrote the script." },
              { who: "them", at: writes + 22, text: "Voiced every scene." },
            ]}
          />
        </Window>
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 6-8. the voice

const CARDS = [
  { key: "hook", text: "This is how a cache works." },
  { key: "copy", text: "A cache keeps a copy close by." },
  { key: "closing", text: "That's a cache in under a minute." },
];
const sceneCard = (i: number): Rect => ({ x: 30, y: 100 + i * 180, w: 940, h: 160 });
const PLAY = (i: number): Rect => ({ x: 54, y: 124 + i * 180, w: 52, h: 52 });
const CARD_TEXT = (i: number): Rect => ({ x: 54, y: 196 + i * 180, w: 680, h: 44 });
const SAVE: Rect = { x: 1000, y: 100, w: 370, h: 66 };
const VOICE_PANEL: Rect = { x: 1000, y: 200, w: 370, h: 250 };

const ScriptCards: React.FC<{ f: number; appear: number; texts: string[]; badge: (i: number) => React.ReactNode; wave: (i: number) => { show: number; play: boolean } | null; playOn?: number }> = ({
  f,
  appear,
  texts,
  badge,
  wave,
  playOn,
}) => (
  <>
    {CARDS.map((c, i) => {
      const r = sceneCard(i);
      const w = wave(i);
      return (
        <Panel key={c.key} r={r} opacity={pop(f, appear + i * 5)}>
          <div style={{ position: "absolute", left: 22, top: 22, display: "flex", alignItems: "center", gap: 20 }}>
            <PlayButton on={playOn === i} />
            <span style={{ fontSize: 26, color: L.muted, fontWeight: 600 }}>{c.key}</span>
          </div>
          <div style={{ position: "absolute", right: 22, top: 30 }}>{badge(i)}</div>
          <div style={{ position: "absolute", left: 22, top: 94, fontSize: 30, whiteSpace: "nowrap" }}>{texts[i]}</div>
          {w && (
            <div style={{ position: "absolute", left: 760, top: 88, opacity: w.show }}>
              <Wave f={f} width={150} height={50} seed={i + 2} play={w.play} />
            </div>
          )}
        </Panel>
      );
    })}
  </>
);

const OLD = "A cache keeps a copy";
const ADDED = " of slow answers";
const NEW_TEXT = `${OLD}${ADDED} close by.`;

const VoiceScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const change = P("Change a sentence");
  const saveAt = P("press Save") + 14;
  const only = P("Only the scenes you changed");
  const typeStart = change + 16;
  const typeEnd = Math.min(typeStart + 30, saveAt - 20);
  const texts = [CARDS[0].text, `${OLD}${typedBetween(ADDED, f, typeStart, typeEnd)} close by.`, CARDS[2].text];
  const textEnd = { x: onStage(CARD_TEXT(1)).x + 560, y: onStage(CARD_TEXT(1)).y + 24 };
  const save = mid(SAVE);
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <VideoPage current={0}>
        <ScriptCards
          f={f}
          appear={first - 10}
          texts={texts}
          badge={(i) => (i !== 1 ? null : f >= only ? <Badge good label="voiced" /> : f >= typeStart ? <Badge accent label="changed" /> : null)}
          wave={(i) => (i === 1 ? { show: ramp(f, only, 10), play: f > only } : null)}
        />
        <Button r={SAVE} label={f > saveAt && f < only ? "Saving..." : "Save"} />
      </VideoPage>
      <Cursor
        f={f}
        path={[
          { at: change - 4, x: 1100, y: 700 },
          { at: typeStart - 2, x: textEnd.x, y: textEnd.y },
          { at: typeEnd + 4, x: textEnd.x, y: textEnd.y },
          { at: saveAt, x: save.x, y: save.y },
        ]}
        clicks={[saveAt]}
      />
    </Stage>
  );
};

const Listen: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const playAt = P("Press play on a scene") + 12;
  const easy = P("still easy to change");
  const voiceAt = P("a different voice and speed");
  const save = mid(SAVE);
  const play = mid(PLAY(0));
  const sp = pop(f, voiceAt - 4);
  const select = mid({ x: VOICE_PANEL.x + 24, y: VOICE_PANEL.y + 60, w: 322, h: 60 });
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <VideoPage current={0}>
        <ScriptCards
          f={f}
          appear={-100}
          texts={[CARDS[0].text, NEW_TEXT, CARDS[2].text]}
          badge={(i) => (i === 1 ? <Badge good label="voiced" /> : null)}
          wave={(i) => (i === 0 ? { show: ramp(f, playAt, 8), play: f > playAt } : i === 1 ? { show: 1, play: false } : null)}
          playOn={f > playAt ? 0 : undefined}
        />
        <Button r={SAVE} label="Save" />
        <Panel r={VOICE_PANEL} opacity={sp} style={{ transform: `translateY(${(1 - sp) * -20}px)` }}>
          <div style={{ position: "absolute", left: 24, top: 18, fontSize: 26, fontWeight: 700, color: L.muted }}>Voice</div>
          <Box r={{ x: 24, y: 60, w: 322, h: 60 }} style={{ border: `2px solid ${L.border}`, borderRadius: 10, fontSize: 28, display: "flex", alignItems: "center", padding: "0 18px" }}>
            Heart ▾
          </Box>
          <div style={{ position: "absolute", left: 24, top: 142, fontSize: 26, fontWeight: 700, color: L.muted }}>Speed</div>
          <Box r={{ x: 24, y: 196, w: 230, h: 8 }} style={{ background: L.border, borderRadius: 4 }} />
          <Box r={{ x: 120, y: 186, w: 28, h: 28 }} style={{ background: C.accent, borderRadius: 99 }} />
          <div style={{ position: "absolute", left: 280, top: 180, fontSize: 28 }}>1.0</div>
        </Panel>
      </VideoPage>
      <Callout f={f} at={easy} until={voiceAt - 4} rect={onStage({ x: 46, y: 186 + 0 * 180, w: 440, h: 50 })} />
      <Cursor
        f={f}
        path={[
          { at: 0, x: save.x, y: save.y },
          { at: playAt, x: play.x, y: play.y },
          { at: voiceAt, x: play.x, y: play.y },
          { at: voiceAt + 18, x: select.x, y: select.y },
        ]}
        clicks={[playAt, voiceAt + 22]}
      />
    </Stage>
  );
};

// ---------------------------------------------------------------- 8b. the words, by hand

const JSON_WIN: Rect = { x: 310, y: 110, w: 1300, h: 430 };
const VOICE_TERM: Rect = { x: 310, y: 570, w: 1300, h: 250 };

const VoiceFile: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const open = P("Open the voiceover file");
  const keyAt = P("Each scene has a key");
  const change = P("Change the text");
  const run = P("run N P M run voice");
  const only = P("It voices only");
  const typeStart = change + 10;
  const typeEnd = Math.min(typeStart + 30, run - 6);
  const cmd = typedBetween("npm run voice -- my-video", f, run + 6, run + 30);
  const se = pop(f, open - 4);
  const st = pop(f, run - 4);
  const lines = [
    "{",
    '  "id": "my-video",',
    '  "scenes": [',
    '    { "key": "hook", "text": "This is how a cache works." },',
    `    { "key": "copy", "text": "A cache keeps a copy${typedBetween(ADDED, f, typeStart, typeEnd)} close by." },`,
    '    { "key": "closing", "text": "That\'s a cache in under a minute." }',
    "  ]",
    "}",
  ];
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <div style={{ position: "absolute", left: 960, top: 420, transform: "translateX(-50%)", opacity: Math.min(pop(f, first - 4), 1 - ramp(f, open - 6, 8)) }}>
        <Badge accent label="In a code editor" style={{ fontSize: 40, padding: "14px 34px" }} />
      </div>
      <div style={{ opacity: se, transform: `translateY(${(1 - se) * 30}px)` }}>
        <Window rect={JSON_WIN} title="src/my-video/voiceover.json">
          <CodeView
            area={{ x: 0, y: 0, w: JSON_WIN.w, h: JSON_WIN.h - TITLE_H }}
            lines={lines}
            frame={f}
            fontSize={24}
            lineH={44}
            marks={[
              { line: 3, tone: "info", at: keyAt, until: change - 4 },
              { line: 4, tone: "good", at: change },
            ]}
          />
        </Window>
      </div>
      <div style={{ opacity: st, transform: `translateY(${(1 - st) * 30}px)` }}>
        <Window rect={VOICE_TERM} title="Terminal">
          <Terminal
            area={{ x: 0, y: 0, w: VOICE_TERM.w, h: VOICE_TERM.h - TITLE_H }}
            lines={[
              { text: `$ ${cmd}` },
              ...(f >= only ? [{ text: "copy: voiced again", tone: "good" as const }, { text: "hook, closing: unchanged", tone: "muted" as const }] : []),
            ]}
            caret={f < only}
            fontSize={26}
            lineH={40}
          />
        </Window>
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 9-12. the video

const EXAMPLES = ["Every scene at once", "A scene showing a website", "A scene showing a terminal"];
const exampleRow = (i: number): Rect => ({ x: 30, y: 160 + i * 110, w: 760, h: 92 });
const exampleCopy = (i: number): Rect => ({ x: 640, y: 178 + i * 110, w: 130, h: 56 });
const SCENES_CARD: Rect = { x: 820, y: 100, w: 550, h: 270 };
const sceneRow = (i: number): Rect => ({ x: 840, y: 160 + i * 66, w: 510, h: 60 });
const RENDER_CARD: Rect = { x: 820, y: 390, w: 550, h: 290 };
const RENDER_BTN: Rect = { x: 844, y: 412, w: 502, h: 64 };
const progRow = (i: number): Rect => ({ x: 844, y: 498 + i * 56, w: 502, h: 44 });
const PROBLEM: Rect = { x: 844, y: 494, w: 502, h: 84 };
const FIX: Rect = { x: 844, y: 592, w: 502, h: 70 };

const VideoStep: React.FC<{
  highlight?: number;
  copied?: number;
  pictures: (i: number) => boolean;
  render?: React.ReactNode;
  renderLabel?: string;
}> = ({ highlight, copied, pictures, render, renderLabel = "Render" }) => (
  <VideoPage current={1}>
    <div style={{ position: "absolute", left: 30, top: 106, fontSize: 30, fontWeight: 700 }}>Ask Claude Code for the pictures</div>
    {EXAMPLES.map((e, i) => (
      <React.Fragment key={e}>
        <Panel r={exampleRow(i)} style={{ background: highlight === i ? C.accentSoft : L.panel, borderColor: highlight === i ? C.accent : L.border }}>
          <div style={{ position: "absolute", left: 24, top: 26, fontSize: 28, fontWeight: 600 }}>{e}</div>
        </Panel>
        <Button r={exampleCopy(i)} label={copied === i ? "Copied" : "Copy"} primary={false} size={24} />
      </React.Fragment>
    ))}
    <Panel r={SCENES_CARD} />
    <div style={{ position: "absolute", left: 844, top: 112, fontSize: 28, fontWeight: 700 }}>Scenes</div>
    {CARDS.map((c, i) => (
      <Box key={c.key} r={sceneRow(i)} style={{ display: "flex", alignItems: "center", borderTop: `2px solid ${L.border}`, padding: "0 6px" }}>
        <span style={{ fontSize: 28, fontWeight: 600 }}>{c.key}</span>
        <span style={{ marginLeft: "auto" }}>{pictures(i) ? <Badge good label="picture" /> : <Badge label="words only" />}</span>
      </Box>
    ))}
    <Panel r={RENDER_CARD} />
    <Button r={RENDER_BTN} label={renderLabel} />
    {render}
  </VideoPage>
);

const Pictures: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const copyAt = P("copy an example request") + 14;
  const rows = [P("every scene at once"), P("one for a website"), P("one for a terminal")];
  const highlight = f >= rows[2] ? 2 : f >= rows[1] ? 1 : f >= rows[0] ? 0 : undefined;
  const c0 = mid(exampleCopy(0));
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <VideoStep highlight={highlight} copied={f > copyAt ? 0 : undefined} pictures={() => false} />
      <Callout f={f} at={P("only shows its words")} until={copyAt - 20} rect={onStage({ x: 1180, y: 166, w: 170, h: 184 })} />
      <Cursor
        f={f}
        path={[
          { at: first + 10, x: 1300, y: 760 },
          { at: copyAt, x: c0.x, y: c0.y },
        ]}
        clicks={[copyAt]}
      />
    </Stage>
  );
};

const SITE_WIN: Rect = { x: 820, y: 140, w: 1000, h: 660 };
const SITE_CHAT: Rect = { x: 100, y: 140, w: 640, h: 660 };
const SITE_MARKS: Rect[] = [
  { x: 640, y: 18, w: 100, h: 40 },
  { x: 770, y: 18, w: 100, h: 40 },
  { x: 60, y: 300, w: 400, h: 64 },
  { x: 60, y: 400, w: 220, h: 64 },
  { x: 300, y: 400, w: 200, h: 64 },
];
const SIGN_UP_BTN = SITE_MARKS[3];

const Website: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const ask = P("give Claude Code the address");
  const shot = P("takes screenshots");
  const marks = P("where every button is");
  const land = P("land in the right place");
  const clickAt = land + 16;
  const ss = pop(f, shot - 4);
  const btn = mid(SIGN_UP_BTN, SITE_WIN);
  return (
    <Stage>
      <Window rect={SITE_CHAT} title="Claude Code">
        <Chat
          area={{ x: 0, y: 0, w: SITE_CHAT.w, h: SITE_CHAT.h - TITLE_H }}
          frame={f}
          fontSize={28}
          messages={[
            { who: "you", at: ask, text: "Capture your-site.example for the tour." },
            { who: "them", at: shot + 6, text: "Captured the home page." },
          ]}
        />
      </Window>
      <div style={{ opacity: ss, transform: `scale(${0.96 + 0.04 * ss})` }}>
        <Window rect={SITE_WIN} url="your-site.example" theme="light">
          <Box r={{ x: 0, y: 0, w: SITE_WIN.w, h: 76 }} style={{ background: L.panel, borderBottom: `2px solid ${L.border}` }} />
          <Box r={{ x: 60, y: 24, w: 160, h: 28 }} style={{ background: C.accent, borderRadius: 8 }} />
          {["Help", "Log in"].map((t, i) => (
            <div key={t} style={{ position: "absolute", left: SITE_MARKS[i].x + 14, top: SITE_MARKS[i].y + 4, fontSize: 26, fontWeight: 600 }}>
              {t}
            </div>
          ))}
          <div style={{ position: "absolute", left: 60, top: 140, fontSize: 52, fontWeight: 700 }}>Plan your week</div>
          <Box r={{ x: 60, y: 230, w: 600, h: 22 }} style={{ background: L.panel, borderRadius: 8 }} />
          <Box r={SITE_MARKS[2]} style={{ border: `2px solid ${L.border}`, borderRadius: 10, fontSize: 26, color: L.muted, display: "flex", alignItems: "center", padding: "0 18px" }}>
            Your email
          </Box>
          <Button r={SIGN_UP_BTN} label="Sign up" />
          <Button r={SITE_MARKS[4]} label="Learn more" primary={false} size={26} />
        </Window>
      </div>
      {SITE_MARKS.map((m, i) => {
        const r = onStage(m, SITE_WIN);
        const o = Math.min(pop(f, marks + i * 5), 1 - ramp(f, land - 6, 8));
        return <div key={i} data-check="ignore" style={{ position: "absolute", left: r.x - 6, top: r.y - 6, width: r.w + 12, height: r.h + 12, border: `3px dashed ${C.accent}`, borderRadius: 10, opacity: o }} />;
      })}
      <Callout f={f} at={clickAt} rect={onStage(SIGN_UP_BTN, SITE_WIN)} label="Click Sign up" side="below" />
      <Cursor
        f={f}
        path={[
          { at: land - 4, x: 1500, y: 720 },
          { at: clickAt, x: btn.x, y: btn.y },
        ]}
        clicks={[clickAt]}
      />
    </Stage>
  );
};

// ---------------------------------------------------------------- 12-13. the pictures, by hand

const EDITOR: Rect = { x: 80, y: 150, w: 900, h: 640 };
const STUDIO: Rect = { x: 1020, y: 150, w: 820, h: 480 };
const STUDIO_STAGE: Rect = { x: 20, y: 20, w: 780, h: 392 };
const STRIP: Rect = { x: 1020, y: 660, w: 820, h: 90 };
const SAMPLE = ["Three steps", ", and then you ", "watch it", "."];
const SWATCHES = [C.ink, C.muted, C.accent, C.accentSoft, C.good, C.bad];

const sceneCode = (left: number, label: string, phrase: string) => [
  "const Steps = ({ text, voFrames }) => {",
  `  const at = phraseAt(text, "${phrase}", voFrames);`,
  "  return (",
  "    <Stage>",
  `      <Label left={${left}} top={150} at={at}>`,
  `        ${label}`,
  "      </Label>",
  "    </Stage>",
  "  );",
  "};",
  "",
  "<ExplainerVideo scenes={{ steps: Steps }} />",
];

/** The code editor (left) and the studio playing the scene (right). */
const CodeAndStudio: React.FC<{
  f: number;
  lines: string[];
  marks: { line: number; tone: "info" | "good" | "bad"; at?: number; until?: number }[];
  editor: number;
  studio: number;
  flash: number;
  saved: boolean;
  labelX: number;
  label: string;
  later: boolean;
  swatches?: number;
}> = ({ f, lines, marks, editor, studio, flash, saved, labelX, label, later, swatches = 0 }) => (
  <>
    <div style={{ opacity: studio, transform: `translateX(${(1 - studio) * 60}px)` }}>
      <Window rect={STUDIO} title="Studio" theme="light">
        <Box r={STUDIO_STAGE} style={{ background: C.bg, borderRadius: 8, border: `4px solid ${flash > 0 ? C.accent : C.line}` }}>
          <div style={{ position: "absolute", left: labelX, top: 150 }}>
            <Badge accent label={label} style={{ fontSize: 34, padding: "10px 24px" }} />
          </div>
          <div style={{ position: "absolute", right: 24, bottom: 24, display: "flex", gap: 12, opacity: swatches }}>
            {SWATCHES.map((c) => (
              <div key={c} style={{ width: 44, height: 44, borderRadius: 99, background: c, border: `2px solid ${C.line}` }} />
            ))}
          </div>
        </Box>
      </Window>
      <Panel r={STRIP} style={{ display: "flex", alignItems: "center", padding: "0 26px", fontSize: 30 }}>
        {SAMPLE.map((part, i) => {
          const on = (i === 0 && !later) || (i === 2 && later);
          return (
            <span key={i} style={{ whiteSpace: "pre", fontWeight: on ? 700 : 400, color: on ? C.accent : L.fg, background: on ? C.accentSoft : "transparent", borderRadius: 6 }}>
              {part}
            </span>
          );
        })}
      </Panel>
    </div>
    <div style={{ opacity: editor, transform: `translateX(${(1 - editor) * -60}px)` }}>
      <Window rect={EDITOR} title="src/my-video/MyVideo.tsx">
        <CodeView area={{ x: 0, y: 0, w: EDITOR.w, h: EDITOR.h - TITLE_H }} lines={lines} frame={f} fontSize={24} lineH={44} marks={marks} />
        <div style={{ position: "absolute", right: 24, bottom: 24, opacity: saved ? 1 : 0 }}>
          <Badge good label="Saved" style={{ fontSize: 26, opacity: Math.max(0.5, flash) }} />
        </div>
      </Window>
    </div>
  </>
);

const flashAt = (f: number, edits: number[]) => Math.max(0, ...edits.map((e) => (f >= e && f < e + 24 ? 1 - ramp(f, e + 8, 16) : 0)));

const ByHand: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const open = P("Open the video's file");
  const component = P("a small React component");
  const key = P("named after its key");
  const studio = P("Run N P M run studio");
  const save = P("when you save");
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <div style={{ position: "absolute", left: 960, top: 420, transform: "translateX(-50%)", opacity: Math.min(pop(f, first - 4), 1 - ramp(f, open - 6, 8)) }}>
        <Badge accent label="Without Claude Code" style={{ fontSize: 40, padding: "14px 34px" }} />
      </div>
      <CodeAndStudio
        f={f}
        lines={sceneCode(120, "Three steps", "Three steps")}
        marks={[
          { line: 0, tone: "info", at: component, until: key - 4 },
          { line: 11, tone: "info", at: key },
        ]}
        editor={pop(f, open - 4)}
        studio={pop(f, studio - 4)}
        flash={flashAt(f, [save])}
        saved={f >= save}
        labelX={120}
        label="Three steps"
        later={false}
      />
    </Stage>
  );
};

const Tweaks: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const move = P("change its position numbers") + 8;
  const words = P("edit its text") + 8;
  const phrase = P("pick a different phrase") + 8;
  const colors = P("Colors come from one shared list");
  const reworded = f >= words;
  const later = f >= phrase;
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <CodeAndStudio
        f={f}
        lines={sceneCode(f >= move ? 340 : 120, reworded ? "Voice, video, watch" : "Three steps", later ? "watch it" : "Three steps")}
        marks={[
          { line: 4, tone: "info", at: move, until: words - 4 },
          { line: 5, tone: "info", at: words, until: phrase - 4 },
          { line: 1, tone: "info", at: phrase, until: colors - 4 },
        ]}
        editor={1}
        studio={1}
        flash={flashAt(f, [move, words, phrase])}
        saved
        labelX={lerp(120, 340, ramp(f, move + 6, 14))}
        label={reworded ? "Voice, video, watch" : "Three steps"}
        later={later}
        swatches={pop(f, colors - 4)}
      />
    </Stage>
  );
};

const RenderScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const clickAt = P("press Render") + 12;
  const steps = [P("voices what changed"), P("checks the layout"), P("draws every frame")];
  const problem = P("runs off the screen");
  const fix = P("a request that fixes it");
  const rowsOut = 1 - ramp(f, problem - 6, 8);
  const btn = mid(RENDER_BTN);
  const labels = ["Voice", "Check", "Frames"];
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <VideoStep
        pictures={(i) => f >= first + 10 + i * 6}
        renderLabel={f > clickAt && f < problem ? "Rendering..." : "Render"}
        render={
          <>
            {labels.map((l, i) => {
              const r = progRow(i);
              const t = ramp(f, steps[i], 24);
              return (
                <Box key={l} r={r} style={{ display: "flex", alignItems: "center", gap: 20, opacity: Math.min(pop(f, steps[i] - 4), rowsOut) }}>
                  <span style={{ fontSize: 28, fontWeight: 600, width: 110 }}>{l}</span>
                  <div style={{ flex: 1, height: 14, borderRadius: 7, background: L.panel, overflow: "hidden" }}>
                    <div style={{ width: `${t * 100}%`, height: 14, background: C.accent }} />
                  </div>
                  <div style={{ width: 40, opacity: t >= 1 ? 1 : 0 }}>
                    <CheckCircle size={36} />
                  </div>
                </Box>
              );
            })}
            <Box r={PROBLEM} style={{ background: C.badSoft, border: `2px solid ${C.bad}`, borderRadius: 12, display: "flex", alignItems: "center", gap: 18, padding: "0 20px", opacity: pop(f, problem) }}>
              <Warning size={44} />
              <span style={{ fontSize: 28, fontWeight: 700, color: C.bad }}>Text off the screen</span>
            </Box>
            <Box r={FIX} style={{ background: L.panel, border: `2px solid ${L.border}`, borderRadius: 12, display: "flex", alignItems: "center", padding: "0 10px 0 20px", opacity: pop(f, fix - 4) }}>
              <span style={{ fontSize: 26, fontWeight: 600 }}>Fix the layout problems</span>
              <span style={{ marginLeft: "auto", fontSize: 24, fontWeight: 700, color: C.accent, border: `3px solid ${C.accent}`, borderRadius: 10, padding: "6px 16px" }}>Copy</span>
            </Box>
          </>
        }
      />
      <Cursor
        f={f}
        path={[
          { at: clickAt - 22, x: 1300, y: 780 },
          { at: clickAt, x: btn.x, y: btn.y },
        ]}
        clicks={[clickAt]}
      />
    </Stage>
  );
};

// ---------------------------------------------------------------- 13-14. the show

const PLAYER: Rect = { x: 30, y: 100, w: 960, h: 540 };
const DOWNLOAD: Rect = { x: 1020, y: 100, w: 350, h: 66 };
const FILE: Rect = { x: 1020, y: 190, w: 350, h: 72 };
const AGAIN: Rect = { x: 1020, y: 470, w: 350, h: 66 };

const Show: React.FC<SceneProps> = ({ text, voFrames, frames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const dl = P("Download it") + 12;
  const share = P("share it anywhere");
  const again = P("render it again");
  const t = ramp(f, first, frames - first);
  const d = mid(DOWNLOAD);
  const a = mid(AGAIN);
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <VideoPage current={2}>
        <Box r={PLAYER} style={{ background: "#111", borderRadius: 14, overflow: "hidden" }}>
          <Box r={{ x: 30, y: 30, w: 900, h: 420 }} style={{ background: C.bg, borderRadius: 8 }}>
            <div style={{ position: "absolute", left: 450, top: 210 + Math.sin(f / 10) * 6, transform: "translate(-50%,-50%)", display: "flex", gap: 30, alignItems: "center" }}>
              <div style={{ width: 90, height: 90, borderRadius: 99, background: C.accent }} />
              <div style={{ width: 90, height: 90, borderRadius: 14, background: C.good, transform: `rotate(${f * 2}deg)` }} />
              <div style={{ width: 130, height: 36, borderRadius: 18, background: C.accentSoft }} />
            </div>
          </Box>
          <svg width={30} viewBox="0 0 20 24" style={{ position: "absolute", left: 34, top: 476 }}>
            <path d="M2 2 H8 V22 H2 Z M12 2 H18 V22 H12 Z" fill="#fff" />
          </svg>
          <Box r={{ x: 90, y: 486, w: 840, h: 10 }} style={{ background: "#444", borderRadius: 5 }}>
            <div style={{ width: `${t * 100}%`, height: 10, borderRadius: 5, background: C.accent }} />
          </Box>
        </Box>
        <Button r={DOWNLOAD} label="Download" />
        <Box r={FILE} style={{ background: C.goodSoft, border: `3px solid ${C.good}`, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: mono, fontSize: 26, fontWeight: 700, opacity: pop(f, dl + 4) }}>
          my-video.mp4
        </Box>
        {[<Laptop key="l" size={110} />, <Phone key="p" size={100} />, <Globe key="g" size={90} />].map((el, i) => {
          const s = pop(f, share + i * 5);
          return (
            <div key={i} style={{ position: "absolute", left: 1030 + i * 120, top: 300 + (1 - s) * -40, opacity: s, width: 110, display: "flex", justifyContent: "center" }}>
              {el}
            </div>
          );
        })}
        <Button r={AGAIN} label="Render again" primary={false} opacity={pop(f, again - 4)} />
      </VideoPage>
      <Cursor
        f={f}
        path={[
          { at: dl - 20, x: 1200, y: 760 },
          { at: dl, x: d.x, y: d.y },
          { at: again, x: d.x, y: d.y },
          { at: again + 16, x: a.x, y: a.y },
        ]}
        clicks={[dl]}
      />
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const on = [P("Voice"), P("video,"), P("watch.")];
  const card = P("That's how");
  const out = 1 - ramp(f, card - 10, 10);
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 380, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 24, opacity: out }}>
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            {i > 0 && <ChevronGap size={44} />}
            <StepChip label={`${i + 1}. ${s}`} on={f >= on[i] ? 1 : 0} size={44} scale={lerp(1, 1.06, pop(f, on[i]) * (f < on[i] + 12 ? 1 : 0))} />
          </React.Fragment>
        ))}
      </div>
      <Sequence from={card}>
        <ClosingCard title="How to make a video" subtitle="Details: the docs folder" />
      </Sequence>
    </Stage>
  );
};

const chapter = (n: number, title: string): React.FC<SceneProps> => () => <ChapterCard n={n} total={3} title={title} />;

export const GettingStarted: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    joined={["listen", "tweaks"]}
    scenes={{
      hook: Hook,
      kinds: Kinds,
      local: Local,
      start: Start,
      ask: Ask,
      ch1: chapter(1, "The voice"),
      voice: VoiceScene,
      listen: Listen,
      voicefile: VoiceFile,
      ch2: chapter(2, "The video"),
      pictures: Pictures,
      website: Website,
      byhand: ByHand,
      tweaks: Tweaks,
      render: RenderScene,
      ch3: chapter(3, "Watch it"),
      show: Show,
      closing: Closing,
    }}
  />
);
