import React from "react";
import { useCurrentFrame } from "../engine";
import { ChapterCard } from "../shared/ChapterCard";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import {
  Callout,
  Camera,
  CodeView,
  codeLineRect,
  contentRect,
  Cursor,
  Rect,
  Terminal,
  TermLine,
  termLineRect,
  typedLines,
  typingFrames,
  Window,
} from "../shared/screen";
import { beats, phraseAt, pop } from "../shared/theme";
import { Stage, TaskBanner } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// A longer, chaptered video built from drawn screens: a terminal and an
// editor, with callouts, a cursor, zoom and typing. Nothing here is a real
// screenshot - every pixel is a function of the frame.

const TOTAL_CHAPTERS = 3;

// ---------------------------------------------------------------- content

const TRACE: TermLine[] = [
  { text: "$ python report.py" },
  { text: "Traceback (most recent call last):", tone: "muted" },
  { text: '  File "report.py", line 12, in <module>', tone: "muted" },
  { text: "    print(summary(load_scores()))", tone: "muted" },
  { text: '  File "report.py", line 8, in summary', tone: "muted" },
  { text: "    return f\"Average: {average(scores)}\"", tone: "muted" },
  { text: '  File "stats.py", line 4, in average' },
  { text: "    return sum(scores) / len(scores)" },
  { text: "ZeroDivisionError: division by zero", tone: "bad" },
];
// Indexes into TRACE.
const LAST = 8;
const FAILED = [6, 7];
const CALLER = [2, 5];

const BEFORE = [
  "# stats.py",
  "",
  "def average(scores):",
  "    return sum(scores) / len(scores)",
  "",
  "",
  "def highest(scores):",
  "    return max(scores)",
];
const FIX = ["    if not scores:", "        return 0"];
const BAD_LINE = 3; // 0-based index of `return sum(...) / len(...)` in BEFORE

// ---------------------------------------------------------------- layout

// Windows only as wide as their text; BASE zooms the stage onto them, so the
// code reads large. Every scene's Camera starts from that shot.
const TERM_WIN: Rect = { x: 410, y: 60, w: 1100, h: 420 + 48 };
const TERM = contentRect(TERM_WIN);
const EDIT_WIN: Rect = { x: 410, y: 60, w: 1100, h: 400 };
const EDIT = contentRect(EDIT_WIN);
// In the fix scene the editor sits above a smaller terminal.
const FIX_EDIT_WIN: Rect = { x: 410, y: 30, w: 1100, h: 470 };
const FIX_TERM_WIN: Rect = { x: 410, y: 530, w: 1100, h: 230 };
const base = (r: Rect) => ({ at: -1000, rect: r, margin: 40, dur: 1 });

const inner = (r: Rect): Rect => ({ x: 0, y: 0, w: r.w, h: r.h - 48 });
const CH = 22 * 0.6; // terminal character width (TERM_FONT 22)
/** Terminal line `i`, only as wide as its text (or columns `from`..`to`), so a label beside it stays on screen. */
const termText = (area: Rect, i: number, from = 0, to = TRACE[i].text.length): Rect => {
  const r = termLineRect(area, i);
  return { x: r.x + from * CH, y: r.y, w: (to - from) * CH + 12, h: r.h };
};
/** Several terminal lines, as wide as the longest. */
const span = (rows: number[], area: Rect): Rect => {
  const a = termText(area, rows[0]);
  const b = termLineRect(area, rows[rows.length - 1]);
  const w = Math.max(...rows.map((i) => termText(area, i).w));
  return { x: a.x, y: a.y, w, h: b.y + b.h - a.y };
};

const TraceWindow: React.FC<{ opacity?: number }> = ({ opacity = 1 }) => (
  <Window rect={TERM_WIN} title="Terminal" opacity={opacity}>
    <Terminal area={inner(TERM_WIN)} lines={TRACE} />
  </Window>
);

// ---------------------------------------------------------------- scenes

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [titleAt, wall] = beats(text, voFrames);
  const s = pop(f, wall - 6);
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt} label="How to">
        Read an error message
      </TaskBanner>
      <div style={{ position: "absolute", left: 0, top: 120 + (1 - s) * 30, width: 1920, height: 780, opacity: s, transform: "scale(1.3)", transformOrigin: "top center" }}>
        <TraceWindow />
      </div>
    </Stage>
  );
};

const chapter = (n: number, title: string): React.FC<SceneProps> => () => <ChapterCard n={n} total={TOTAL_CHAPTERS} title={title} />;

const Crash: React.FC<SceneProps> = ({ text, voFrames, frames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  const last = termText(TERM, LAST);
  return (
    <Stage>
      <Camera f={f} shots={[base(TERM_WIN), { at: P("The last line"), rect: last, margin: 160 }]}>
        <TraceWindow />
        <Callout f={f} at={P("Start at the bottom")} until={P("The last line")} rect={termText(TERM, 1)} label="Not here" side="above" />
        <Callout f={f} at={P("names the kind")} until={frames} rect={termText(TERM, LAST, 0, 17)} label="Kind of error" side="below" />
        <Callout f={f} at={P("says what went wrong")} until={frames} rect={termText(TERM, LAST, 19)} label="What went wrong" side="below" />
      </Camera>
    </Stage>
  );
};

const Where: React.FC<SceneProps> = ({ text, voFrames, frames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  return (
    <Stage>
      <Camera f={f} shots={[base(TERM_WIN)]}>
      <TraceWindow />
      <Callout f={f} at={P("Just above it")} until={P("The lines higher up")} rect={span(FAILED, TERM)} label="stats.py, line 4" side="right" ring />
      <Callout f={f} at={P("The lines higher up")} until={P("stop at the first")} rect={span(CALLER, TERM)} label="How it got there" side="right" />
      <Callout f={f} at={P("stop at the first")} until={frames} rect={termText(TERM, FAILED[0])} label="Your file - start here" side="right" />
      </Camera>
    </Stage>
  );
};

const Code: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  const bad = codeLineRect(EDIT, BAD_LINE);
  // "sum(scores) / len(scores)" starts at column 11 of the bad line.
  const divide = codeLineRect(EDIT, BAD_LINE, 11, BEFORE[BAD_LINE].length);
  return (
    <Stage>
      <Camera f={f} shots={[base(EDIT_WIN), { at: P("divides the total"), rect: bad, margin: 200 }]}>
        <Window rect={EDIT_WIN} title="stats.py">
          <CodeView area={inner(EDIT_WIN)} frame={f} lines={BEFORE} marks={[{ line: BAD_LINE, tone: "bad", at: P("at that line") }]} />
        </Window>
        <Callout f={f} at={P("divides the total")} rect={divide} label="len(scores) is 0" side="below" />
        <Cursor f={f} path={[{ at: 8, x: 1300, y: 700 }, { at: P("at that line"), x: bad.x + 40, y: bad.y + bad.h / 2 }]} clicks={[P("at that line") + 2]} />
      </Camera>
    </Stage>
  );
};

const Fix: React.FC<SceneProps> = ({ text, voFrames, frames }) => {
  const f = useCurrentFrame();
  const [handle, run, finishes] = beats(text, voFrames);
  const typeStart = handle + 10;
  const typeEnd = typeStart + typingFrames(FIX.join("\n"));
  const typed = typedLines(FIX, f, typeStart, typeEnd);
  const lines = [...BEFORE.slice(0, 3), ...typed, ...BEFORE.slice(3)];
  const typing = f >= typeStart && f < typeEnd + 10;
  const caretLine = 3 + typed.length - 1;
  const termArea = inner(FIX_TERM_WIN);
  const term: TermLine[] =
    f < run
      ? [{ text: "$ " }]
      : f < finishes
        ? [{ text: "$ python report.py" }]
        : [{ text: "$ python report.py" }, { text: "Average: 0", tone: "good" }, { text: "$ " }];
  const editArea = contentRect(FIX_EDIT_WIN);
  return (
    <Stage>
      <Camera f={f} shots={[base({ ...FIX_EDIT_WIN, h: FIX_TERM_WIN.y + FIX_TERM_WIN.h - FIX_EDIT_WIN.y })]}>
      <Window rect={FIX_EDIT_WIN} title="stats.py">
        <CodeView
          area={inner(FIX_EDIT_WIN)}
          frame={f}
          lines={f >= typeStart ? lines : BEFORE}
          marks={f >= typeEnd ? [{ line: 3, tone: "good", at: typeEnd }, { line: 4, tone: "good", at: typeEnd }] : []}
          caret={typing ? { line: caretLine } : undefined}
        />
      </Window>
      <Window rect={FIX_TERM_WIN} title="Terminal">
        <Terminal area={termArea} lines={term} caret={f < run || f >= finishes} />
      </Window>
      <Callout f={f} at={typeEnd} until={run} rect={{ ...codeLineRect(editArea, 3, 0, FIX[0].length), h: 72 }} label="The empty case" side="right" ring={false} />
      <Callout
        f={f}
        at={finishes}
        until={frames}
        rect={{ ...termLineRect(contentRect(FIX_TERM_WIN), 1), w: 10 * CH + 12 }}
        label="No error"
        side="right"
        ring
      />
      </Camera>
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = () => <ClosingCard title="Bottom line first" subtitle="Then the location, then the code" />;

export const ReadingAnError: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    scenes={{
      hook: Hook,
      ch1: chapter(1, "What went wrong"),
      crash: Crash,
      ch2: chapter(2, "Where it happened"),
      where: Where,
      code: Code,
      ch3: chapter(3, "The fix"),
      fix: Fix,
      closing: Closing,
    }}
  />
);
