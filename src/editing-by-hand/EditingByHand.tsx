import React from "react";
import { Sequence, useCurrentFrame } from "../engine";
import { ChapterCard } from "../shared/ChapterCard";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import { ChatBubble, CodeIcon, CrossCircle, Doc, Folder, Padlock, Warning } from "../shared/icons";
import { CodeView, mono, Rect, SCREEN, Terminal, TermLine, TITLE_H, typedBetween, Window } from "../shared/screen";
import { ChevronGap, StepChip, StepRow } from "../shared/steps";
import { beats, C, lerp, phraseAt, pop, ramp } from "../shared/theme";
import { Stage, TaskBanner } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// How to change a video by hand: the words (voiceover.json + voice), the
// pictures (the scene code, live in the studio), then check and publish.
// Every screen is drawn, with a made-up video called my-video.

const STEPS = ["Words", "Pictures", "Check"];
const L = SCREEN.light;
const usePhrase = (text: string, voFrames: number) => (p: string) => phraseAt(text, p, voFrames);

const Box: React.FC<{ r: Rect; style?: React.CSSProperties; children?: React.ReactNode }> = ({ r, style, children }) => (
  <div style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, boxSizing: "border-box", ...style }}>{children}</div>
);

const Badge: React.FC<{ tone?: "good" | "accent" | "bad" | "muted"; label: string; opacity?: number; style?: React.CSSProperties }> = ({
  tone = "muted",
  label,
  opacity = 1,
  style,
}) => {
  const bg = { good: C.goodSoft, accent: C.accentSoft, bad: C.badSoft, muted: L.panel }[tone];
  const fg = { good: C.good, accent: C.accent, bad: C.bad, muted: L.muted }[tone];
  return (
    <div style={{ padding: "4px 16px", borderRadius: 999, fontSize: 26, fontWeight: 700, whiteSpace: "nowrap", background: bg, color: fg, opacity, ...style }}>
      {label}
    </div>
  );
};

/** Slides in from `dx`/`dy` as `t` goes 0 -> 1. */
const SlideIn: React.FC<{ t: number; dx?: number; dy?: number; children: React.ReactNode }> = ({ t, dx = 0, dy = 30, children }) => (
  <div style={{ opacity: t, transform: `translate(${(1 - t) * dx}px, ${(1 - t) * dy}px)` }}>{children}</div>
);

/** A brief 1 -> 0 pulse after each frame in `at` (for "saved" flashes). */
const flashAt = (f: number, at: number[]) => Math.max(0, ...at.map((e) => (f >= e && f < e + 24 ? 1 - ramp(f, e + 8, 16) : 0)));

const termCmd = (cmd: string, f: number, at: number) => `$ ${typedBetween(cmd, f, at + 4, at + 4 + Math.round(cmd.length * 1.2))}`;

// ---------------------------------------------------------------- 1. hook

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [titleAt] = beats(text, voFrames);
  const editorAt = P("in a code editor");
  const noClaude = P("You don't need Claude Code");
  const stepAt = [P("change the words"), P("change the pictures"), P("then check it and render")];
  const items = [
    { at: editorAt, label: "In a code editor", el: <CodeIcon size={150} /> },
    {
      at: noClaude,
      label: "No Claude Code needed",
      el: (
        <div style={{ position: "relative", width: 150, height: 150 }}>
          <ChatBubble size={150} color={C.muted} />
          <div style={{ position: "absolute", right: -16, bottom: -10, opacity: pop(f, noClaude + 8) }}>
            <CrossCircle size={64} />
          </div>
        </div>
      ),
    },
  ];
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt} label="How to Shilo">
        Change a video by hand
      </TaskBanner>
      <div style={{ position: "absolute", left: 0, top: 240, width: 1920, display: "flex", justifyContent: "center", gap: 120 }}>
        {items.map((it) => {
          const s = pop(f, it.at - 4);
          return (
            <div key={it.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24, width: 460, opacity: s, transform: `translateY(${(1 - s) * 30}px)` }}>
              <div style={{ height: 150, display: "flex", alignItems: "center" }}>{it.el}</div>
              <div style={{ fontSize: 36, fontWeight: 600 }}>{it.label}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 0, top: 640, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 24 }}>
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

// ---------------------------------------------------------------- 2. what's in the folder

const FILES_WIN: Rect = { x: 360, y: 150, w: 1200, h: 600 };
const fileRow = (i: number): Rect => ({ x: 30, y: 200 + i * 104, w: 1140, h: 88 });

const FolderScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const at = [P("The voiceover file holds"), P("The video file holds"), P("The durations file")];
  const files = [
    { name: "voiceover.json", label: "The words", tone: "accent" as const },
    { name: "MyVideo.tsx", label: "The pictures", tone: "accent" as const },
    { name: "durations.json", label: "Written for you", tone: "muted" as const },
  ];
  return (
    <Stage>
      <SlideIn t={pop(f, first - 4)}>
        <Window rect={FILES_WIN} title="Files" theme="light">
          {[
            { r: { x: 30, y: 30, w: 600, h: 70 }, name: "src", indent: 0 },
            { r: { x: 30, y: 110, w: 600, h: 70 }, name: "my-video", indent: 50 },
          ].map((d) => (
            <Box key={d.name} r={d.r} style={{ display: "flex", alignItems: "center", gap: 18, paddingLeft: d.indent }}>
              <Folder size={50} />
              <span style={{ fontFamily: mono, fontSize: 32, fontWeight: 700, color: L.fg }}>{d.name}</span>
            </Box>
          ))}
          {files.map((file, i) => {
            const s = pop(f, at[i] - 4);
            const active = ramp(f, at[i] - 2, 6) * (i < 2 ? 1 - ramp(f, at[i + 1] - 4, 6) : 1);
            return (
              <Box
                key={file.name}
                r={fileRow(i)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  paddingLeft: 100,
                  borderRadius: 12,
                  background: active > 0.5 ? C.accentSoft : "transparent",
                  opacity: lerp(0.45, 1, s),
                }}
              >
                <Doc size={50} />
                <span style={{ fontFamily: mono, fontSize: 32, color: L.fg, width: 420 }}>{file.name}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: s }}>
                  {i === 2 && <Padlock size={40} color={C.muted} />}
                  <Badge tone={file.tone} label={file.label} style={{ fontSize: 32, padding: "8px 24px" }} />
                </div>
              </Box>
            );
          })}
        </Window>
      </SlideIn>
    </Stage>
  );
};

// ---------------------------------------------------------------- 3-5. the words

const JSON_WIN: Rect = { x: 310, y: 110, w: 1300, h: 390 };
const VOICE_TERM: Rect = { x: 310, y: 520, w: 1300, h: 240 };
const ADDED = " of slow answers";

const jsonLines = (added: string) => [
  "{",
  '  "id": "my-video",',
  '  "scenes": [',
  '    { "key": "hook", "text": "This is how a cache works." },',
  `    { "key": "copy", "text": "A cache keeps a copy${added} close by." },`,
  '    { "key": "closing", "text": "That\'s a cache in a minute." }',
  "  ]",
  "}",
];

const JsonEditor: React.FC<{ f: number; added: string; marks: { line: number; tone: "info" | "good" | "bad"; at?: number; until?: number }[]; saved?: number }> = ({
  f,
  added,
  marks,
  saved = 0,
}) => (
  <Window rect={JSON_WIN} title="src/my-video/voiceover.json">
    <CodeView area={{ x: 0, y: 0, w: JSON_WIN.w, h: JSON_WIN.h - TITLE_H }} lines={jsonLines(added)} frame={f} fontSize={24} lineH={40} marks={marks} />
    <div style={{ position: "absolute", right: 24, bottom: 20, opacity: saved }}>
      <Badge tone="good" label="Saved" />
    </div>
  </Window>
);

const Words: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [open] = beats(text, voFrames);
  const keyAt = P("Each scene has a key");
  const change = P("Change a sentence");
  const save = P("save the file");
  const typeStart = change + 8;
  const typeEnd = Math.min(typeStart + 28, save - 4);
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <SlideIn t={pop(f, open - 4)}>
        <JsonEditor
          f={f}
          added={typedBetween(ADDED, f, typeStart, typeEnd)}
          marks={[
            { line: 3, tone: "info", at: keyAt, until: change - 4 },
            { line: 4, tone: "good", at: change },
          ]}
          saved={pop(f, save)}
        />
      </SlideIn>
    </Stage>
  );
};

const SEGMENTS = [
  { key: "hook", w: 360 },
  { key: "copy", w: 420, grown: 560 },
  { key: "closing", w: 300 },
];

const Revoice: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const run = P("Then run N P M run voice");
  const only = P("only the scenes that changed");
  const lengths = P("writes their new lengths");
  const retime = P("re-times itself");
  const grow = ramp(f, retime + 4, 20);
  const lines: TermLine[] = [
    { text: termCmd("npm run voice -- my-video", f, run) },
    ...(f >= only ? [{ text: "copy: voiced again", tone: "good" as const }, { text: "hook, closing: unchanged", tone: "muted" as const }] : []),
    ...(f >= lengths ? [{ text: "durations.json: copy 3.4s -> 4.6s", tone: "info" as const }] : []),
  ];
  let x = VOICE_TERM.x;
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <JsonEditor f={f} added={ADDED} marks={[{ line: 4, tone: "good" }]} saved={1} />
      <SlideIn t={pop(f, run - 4)}>
        <Window rect={VOICE_TERM} title="Terminal">
          <Terminal area={{ x: 0, y: 0, w: VOICE_TERM.w, h: VOICE_TERM.h - TITLE_H }} lines={lines} caret={f < only} fontSize={26} lineH={40} />
        </Window>
      </SlideIn>
      <div style={{ opacity: pop(f, retime - 4) }}>
        {SEGMENTS.map((s) => {
          const w = s.grown ? lerp(s.w, s.grown, grow) : s.w;
          const r = { x, y: 790, w, h: 60 };
          x += w + 12;
          return (
            <Box
              key={s.key}
              r={r}
              style={{
                borderRadius: 10,
                background: s.grown ? C.accentSoft : C.card,
                border: `3px solid ${s.grown ? C.accent : C.line}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 600,
                color: s.grown ? C.accent : C.muted,
              }}
            >
              {s.key}
            </Box>
          );
        })}
      </div>
    </Stage>
  );
};

const PJSON_WIN: Rect = { x: 80, y: 160, w: 900, h: 240 };
const PTSX_WIN: Rect = { x: 1020, y: 160, w: 820, h: 240 };
const ERROR_CARD: Rect = { x: 360, y: 470, w: 1200, h: 190 };

const Phrase: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const wait = P("wait for a phrase");
  const changed = P("If you change that phrase") + 10;
  const fixed = P("change it in the video file too") + 10;
  const error = P("the studio shows an error");
  const jsonWord = f >= changed ? "one copy" : "a copy";
  const tsxWord = f >= fixed ? "one copy" : "a copy";
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <SlideIn t={pop(f, first - 4)}>
        <Window rect={PJSON_WIN} title="voiceover.json">
          <CodeView
            area={{ x: 0, y: 0, w: PJSON_WIN.w, h: PJSON_WIN.h - TITLE_H }}
            lines={['{ "key": "copy",', `  "text": "A cache keeps ${jsonWord} close by." }`]}
            frame={f}
            fontSize={24}
            lineH={44}
            marks={[
              { line: 1, tone: "info", at: wait, until: changed - 4 },
              { line: 1, tone: "good", at: changed },
            ]}
          />
        </Window>
      </SlideIn>
      <SlideIn t={pop(f, wait - 4)}>
        <Window rect={PTSX_WIN} title="MyVideo.tsx">
          <CodeView
            area={{ x: 0, y: 0, w: PTSX_WIN.w, h: PTSX_WIN.h - TITLE_H }}
            lines={["const at = phraseAt(text,", `  "${tsxWord}", voFrames);`]}
            frame={f}
            fontSize={24}
            lineH={44}
            marks={[
              { line: 1, tone: "info", at: wait, until: changed - 4 },
              { line: 1, tone: "bad", at: changed, until: fixed - 4 },
              { line: 1, tone: "good", at: fixed },
            ]}
          />
        </Window>
      </SlideIn>
      <Box
        r={ERROR_CARD}
        style={{
          background: C.badSoft,
          border: `3px solid ${C.bad}`,
          borderRadius: 16,
          display: "flex",
          alignItems: "center",
          gap: 30,
          padding: "0 40px",
          opacity: pop(f, error - 2),
        }}
      >
        <Warning size={80} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ fontSize: 32, fontWeight: 700, color: C.bad }}>If you forget, the studio says:</span>
          <span style={{ fontFamily: mono, fontSize: 30, color: C.ink }}>phrase not in voiceover: a copy</span>
        </div>
      </Box>
    </Stage>
  );
};

// ---------------------------------------------------------------- 7-11. the pictures

const EDITOR: Rect = { x: 80, y: 150, w: 900, h: 640 };
const TERM_SMALL: Rect = { x: 80, y: 150, w: 900, h: 200 };
const STUDIO: Rect = { x: 1020, y: 150, w: 820, h: 480 };
const STUDIO_STAGE: Rect = { x: 20, y: 20, w: 780, h: 392 };
const STRIP: Rect = { x: 1020, y: 660, w: 820, h: 90 };
const BELOW_STRIP: Rect = { x: 1020, y: 772, w: 820, h: 84 };
/** The mini stage in the studio is the real 1920-wide stage, scaled down. */
const K = STUDIO_STAGE.w / 1920;
/** The narration of my-video's scene, with the phrase the label waits for. */
const SAMPLE = ["There are ", "three parts", ", and then you ", "watch it", "."];

const sceneCode = (left: number, label: string, phrase: string, inList = true) => [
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
  inList ? "<ExplainerVideo scenes={{ steps: Steps }} />" : "<ExplainerVideo scenes={{ }} />",
];

type Mark = { line: number; tone: "info" | "good" | "bad"; at?: number; until?: number };

/** The code editor (left) and the studio playing the scene (right). */
const CodeAndStudio: React.FC<{
  f: number;
  lines: string[];
  marks: Mark[];
  editor: number;
  studio: number;
  flash: number;
  saved: boolean;
  labelX: number;
  label: string;
  labelIn?: number;
  phrase: number;
  draft?: number;
  dims?: number;
}> = ({ f, lines, marks, editor, studio, flash, saved, labelX, label, labelIn = 1, phrase, draft = 0, dims = 0 }) => (
  <>
    <SlideIn t={studio} dx={60} dy={0}>
      <Window rect={STUDIO} title="Studio: my-video" theme="light">
        <Box r={STUDIO_STAGE} style={{ background: C.bg, borderRadius: 8, border: `4px solid ${flash > 0 ? C.accent : C.line}` }}>
          <div style={{ position: "absolute", left: labelX, top: 150, opacity: labelIn * (1 - draft), transform: `scale(${0.8 + 0.2 * labelIn})` }}>
            <Badge tone="accent" label={label} style={{ fontSize: 34, padding: "10px 24px" }} />
          </div>
          <div style={{ position: "absolute", left: 40, right: 40, top: 160, textAlign: "center", fontSize: 30, color: C.muted, opacity: draft }}>
            There are three parts, and then you watch it.
          </div>
          <div style={{ position: "absolute", inset: 10, border: `3px dashed ${C.accent}`, borderRadius: 6, opacity: dims }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 8, textAlign: "center", fontSize: 28, fontWeight: 700, color: C.accent }}>1920 wide</div>
            <div style={{ position: "absolute", left: 14, top: 300, fontSize: 28, fontWeight: 700, color: C.accent }}>900 tall</div>
          </div>
        </Box>
      </Window>
      <Box r={STRIP} style={{ background: L.bg, border: `2px solid ${L.border}`, borderRadius: 14, display: "flex", alignItems: "center", padding: "0 26px", fontSize: 30 }}>
        {SAMPLE.map((part, i) => {
          const on = i === phrase;
          return (
            <span key={i} style={{ whiteSpace: "pre", fontWeight: on ? 700 : 400, color: on ? C.accent : L.fg, background: on ? C.accentSoft : "transparent", borderRadius: 6 }}>
              {part}
            </span>
          );
        })}
      </Box>
    </SlideIn>
    <SlideIn t={editor} dx={-60} dy={0}>
      <Window rect={EDITOR} title="src/my-video/MyVideo.tsx">
        <CodeView area={{ x: 0, y: 0, w: EDITOR.w, h: EDITOR.h - TITLE_H }} lines={lines} frame={f} fontSize={24} lineH={44} marks={marks} />
        <div style={{ position: "absolute", right: 24, bottom: 24, opacity: saved ? Math.max(0.6, flash) : 0 }}>
          <Badge tone="good" label="Saved" />
        </div>
      </Window>
    </SlideIn>
  </>
);

const StudioScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const run = P("Run N P M run studio");
  const pick = P("pick your video");
  const open = P("Open the video file");
  const save = P("Each time you save") + 12;
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <div style={{ opacity: Math.min(pop(f, run - 4), 1 - ramp(f, open - 6, 8)) }}>
        <Window rect={TERM_SMALL} title="Terminal">
          <Terminal area={{ x: 0, y: 0, w: TERM_SMALL.w, h: TERM_SMALL.h - TITLE_H }} lines={[{ text: termCmd("npm run studio", f, run) }]} caret fontSize={26} lineH={40} />
        </Window>
      </div>
      <CodeAndStudio
        f={f}
        lines={sceneCode(300, "Three parts", "three parts")}
        marks={[]}
        editor={pop(f, open - 2)}
        studio={pop(f, pick - 4)}
        flash={flashAt(f, [save])}
        saved={f >= save}
        labelX={300 * K}
        label="Three parts"
        phrase={1}
      />
    </Stage>
  );
};

const SceneCode: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const named = P("named after its key");
  const list = P("a list joins each key");
  const missing = P("missing from the list") + 6;
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <CodeAndStudio
        f={f}
        lines={sceneCode(300, "Three parts", "three parts", f < missing)}
        marks={[
          { line: 0, tone: "info", at: named, until: list - 4 },
          { line: 11, tone: "info", at: list, until: missing - 2 },
          { line: 11, tone: "bad", at: missing },
        ]}
        editor={1}
        studio={1}
        flash={flashAt(f, [missing])}
        saved
        labelX={300 * K}
        label="Three parts"
        phrase={1}
        draft={ramp(f, missing + 4, 8)}
      />
    </Stage>
  );
};

const Move: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const move = P("change its position numbers") + 8;
  const words = P("edit its text") + 8;
  const dims = P("nineteen twenty pixels wide");
  const label = f >= words ? "Three steps" : "Three parts";
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <CodeAndStudio
        f={f}
        lines={sceneCode(f >= move ? 900 : 300, label, "three parts")}
        marks={[
          { line: 11, tone: "good", until: first },
          { line: 4, tone: "info", at: move, until: words - 4 },
          { line: 5, tone: "info", at: words, until: dims - 4 },
        ]}
        editor={1}
        studio={1}
        flash={flashAt(f, [first, move, words])}
        saved
        labelX={lerp(300, 900, ramp(f, move + 6, 14)) * K}
        label={label}
        phrase={1}
        draft={1 - ramp(f, first, 8)}
        dims={ramp(f, dims, 10)}
      />
    </Stage>
  );
};

const Timing: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const use = P("use phrase at");
  const give = P("Give it a phrase") + 8;
  const popsIn = P("the label pops in");
  const never = P("Never type a frame number");
  const later = f >= give;
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <CodeAndStudio
        f={f}
        lines={sceneCode(900, "Three steps", later ? "watch it" : "three parts")}
        marks={[{ line: 1, tone: "info", at: use, until: never - 4 }]}
        editor={1}
        studio={1}
        flash={flashAt(f, [give])}
        saved
        labelX={900 * K}
        label="Three steps"
        labelIn={f < popsIn ? (later ? 0 : 1) : pop(f, popsIn + 2)}
        phrase={later ? 3 : 1}
      />
      <Box
        r={BELOW_STRIP}
        style={{
          background: C.badSoft,
          border: `3px solid ${C.bad}`,
          borderRadius: 14,
          display: "flex",
          alignItems: "center",
          gap: 20,
          padding: "0 26px",
          opacity: pop(f, never - 2),
        }}
      >
        <CrossCircle size={48} />
        <span style={{ fontFamily: mono, fontSize: 30, color: C.ink, textDecoration: "line-through" }}>at = 45</span>
        <span style={{ fontSize: 30, fontWeight: 700, color: C.bad }}>No frame numbers</span>
      </Box>
    </Stage>
  );
};

const COLORS_WIN: Rect = { x: 120, y: 140, w: 860, h: 640 };
const COLOR_KEYS = Object.keys(C) as (keyof typeof C)[];
const SHOWN = ["ink", "accent", "good", "bad"] as const;

const Colors: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const names = P("like accent or good");
  const own = P("not colors of your own");
  const every = P("the look of every video");
  const edit = P("edit that list");
  const lines = ["export const C = {", ...COLOR_KEYS.map((k) => `  ${k}: "${C[k]}",`), "};"];
  const lineOf = (k: string) => 1 + COLOR_KEYS.indexOf(k as keyof typeof C);
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <SlideIn t={pop(f, first - 4)}>
        <Window rect={COLORS_WIN} title="src/shared/colors.ts">
          <CodeView
            area={{ x: 0, y: 0, w: COLORS_WIN.w, h: COLORS_WIN.h - TITLE_H }}
            lines={lines}
            frame={f}
            fontSize={24}
            lineH={40}
            marks={[
              { line: lineOf("accent"), tone: "info", at: names, until: edit - 4 },
              { line: lineOf("good"), tone: "info", at: names, until: edit - 4 },
              { line: 0, tone: "good", at: edit },
            ]}
          />
        </Window>
      </SlideIn>
      <div style={{ position: "absolute", left: 1060, top: 170, display: "flex", gap: 40, opacity: pop(f, first + 6) }}>
        {SHOWN.map((k) => {
          const lift = k === "accent" || k === "good" ? ramp(f, names, 8) * (1 - ramp(f, own, 8)) : 0;
          return (
            <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, transform: `translateY(${-20 * lift})` }}>
              <div style={{ width: 110, height: 110, borderRadius: 99, background: C[k], border: `3px solid ${C.line}` }} />
              <span style={{ fontSize: 30, fontWeight: lift > 0.5 ? 700 : 600, color: lift > 0.5 ? C.accent : C.ink }}>{k}</span>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 1060, top: 400, display: "flex", alignItems: "center", gap: 20, opacity: pop(f, own - 2) * (1 - ramp(f, every - 6, 8)) }}>
        <CrossCircle size={56} />
        <span style={{ fontFamily: mono, fontSize: 34, color: C.ink, textDecoration: "line-through" }}>"#ff00aa"</span>
        <span style={{ fontSize: 32, fontWeight: 700, color: C.bad }}>Not your own</span>
      </div>
      <div style={{ position: "absolute", left: 1060, top: 520, display: "flex", gap: 30 }}>
        {[0, 1, 2].map((i) => {
          const s = pop(f, every + i * 5);
          const glow = flashAt(f, [edit + 8 + i * 5]);
          return (
            <div
              key={i}
              style={{
                width: 220,
                height: 150,
                borderRadius: 14,
                background: C.card,
                border: `4px solid ${glow > 0 ? C.accent : C.line}`,
                opacity: s,
                position: "relative",
              }}
            >
              <div style={{ position: "absolute", left: 24, top: 30, width: 60, height: 60, borderRadius: 99, background: C.accent }} />
              <div style={{ position: "absolute", left: 104, top: 40, width: 90, height: 16, borderRadius: 8, background: C.good }} />
              <div style={{ position: "absolute", left: 104, top: 70, width: 70, height: 16, borderRadius: 8, background: C.line }} />
              <div style={{ position: "absolute", left: 24, top: 110, width: 170, height: 14, borderRadius: 7, background: C.accentSoft }} />
            </div>
          );
        })}
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 13-14. check and render

const CHECK_TERM: Rect = { x: 160, y: 130, w: 1600, h: 700 };

const Check: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const run = P("Run N P M run check");
  const problems = [
    { at: P("text off the screen"), text: "steps @ 2.1 s: text past the right edge" },
    { at: P("labels on top of each other"), text: "steps @ 3.4 s: two labels overlap" },
    { at: P("text that is too small"), text: "steps @ 4.0 s: text 18px, under 24" },
  ];
  const describe = P("Add describe");
  const lists = P("it lists what is on screen");
  const lines: TermLine[] = [
    { text: termCmd("npm run check -- my-video", f, run) },
    ...problems.filter((p) => f >= p.at).map((p) => ({ text: p.text, tone: "bad" as const })),
    ...(f >= describe ? [{ text: "" }, { text: termCmd("npm run check -- my-video --describe", f, describe) }] : []),
    ...(f >= lists
      ? [
          { text: '  @ 3.2 s  saying: "There are three parts, and then..."', tone: "muted" as const },
          { text: '      "Three steps"        366,150  34px', tone: "strong" as const },
          { text: "      icon Lightbulb       890,300  105x140", tone: "strong" as const },
        ]
      : []),
  ];
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <SlideIn t={pop(f, run - 4)}>
        <Window rect={CHECK_TERM} title="Terminal">
          <Terminal area={{ x: 0, y: 0, w: CHECK_TERM.w, h: CHECK_TERM.h - TITLE_H }} lines={lines} caret fontSize={28} lineH={48} />
        </Window>
      </SlideIn>
    </Stage>
  );
};

const RENDER_TERM: Rect = { x: 160, y: 180, w: 1000, h: 220 };
const BAR: Rect = { x: 160, y: 450, w: 1000, h: 36 };

const RenderScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const run = P("run N P M run publish");
  const frames = P("draws every frame");
  const dist = P("the dist folder");
  const t = ramp(f, frames, Math.max(12, dist - frames));
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <SlideIn t={pop(f, first - 4)}>
        <Window rect={RENDER_TERM} title="Terminal">
          <Terminal area={{ x: 0, y: 0, w: RENDER_TERM.w, h: RENDER_TERM.h - TITLE_H }} lines={[{ text: termCmd("npm run publish -- my-video", f, run) }]} caret fontSize={28} lineH={48} />
        </Window>
      </SlideIn>
      <div style={{ opacity: pop(f, frames - 4) }}>
        <Box r={BAR} style={{ background: C.line, borderRadius: 18, overflow: "hidden" }}>
          <div style={{ width: `${t * 100}%`, height: "100%", background: C.accent }} />
        </Box>
        <div style={{ position: "absolute", left: BAR.x, top: BAR.y + 56, fontSize: 30, fontWeight: 600, color: C.muted }}>Drawing every frame</div>
      </div>
      <div style={{ position: "absolute", left: 1300, top: 200, display: "flex", flexDirection: "column", alignItems: "center", gap: 20, opacity: pop(f, dist - 4) }}>
        <Folder size={170} />
        <span style={{ fontFamily: mono, fontSize: 36, fontWeight: 700 }}>dist</span>
        <div
          style={{
            marginTop: 10,
            padding: "16px 30px",
            borderRadius: 12,
            background: C.goodSoft,
            border: `3px solid ${C.good}`,
            fontFamily: mono,
            fontSize: 30,
            fontWeight: 700,
            transform: `translateY(${(1 - pop(f, dist + 6)) * -40}px)`,
            opacity: pop(f, dist + 6),
          }}
        >
          my-video.mp4
        </div>
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- closing

const Closing: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const on = [P("Words"), P("pictures,"), P("check.")];
  const card = P("That's how");
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 380, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 24, opacity: 1 - ramp(f, card - 10, 10) }}>
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            {i > 0 && <ChevronGap size={44} />}
            <StepChip label={`${i + 1}. ${s}`} on={f >= on[i] ? 1 : 0} size={44} scale={lerp(1, 1.06, pop(f, on[i]) * (f < on[i] + 12 ? 1 : 0))} />
          </React.Fragment>
        ))}
      </div>
      <Sequence from={card}>
        <ClosingCard title="Change a video by hand" subtitle="Details: docs/guide.md" />
      </Sequence>
    </Stage>
  );
};

const chapter = (n: number, title: string): React.FC<SceneProps> => () => <ChapterCard n={n} total={3} title={title} />;

export const EditingByHand: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    joined={["revoice", "scene", "move", "timing"]}
    scenes={{
      hook: Hook,
      folder: FolderScene,
      ch1: chapter(1, "The words"),
      words: Words,
      revoice: Revoice,
      phrase: Phrase,
      ch2: chapter(2, "The pictures"),
      studio: StudioScene,
      scene: SceneCode,
      move: Move,
      timing: Timing,
      colors: Colors,
      ch3: chapter(3, "Check and render"),
      check: Check,
      render: RenderScene,
      closing: Closing,
    }}
  />
);
