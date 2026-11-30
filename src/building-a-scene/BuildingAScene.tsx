import React from "react";
import { Sequence, useCurrentFrame } from "../engine";
import { Card } from "../shared/blocks";
import { ChapterCard } from "../shared/ChapterCard";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import {
  Arrow,
  Bell,
  ChatBubble,
  CheckCircle,
  Clock,
  Cloud,
  CrossCircle,
  Database,
  Doc,
  Envelope,
  Folder,
  Gear,
  Globe,
  Key,
  Laptop,
  Lightbulb,
  Person,
  Phone,
  Search,
  Server,
  Star,
  Warning,
} from "../shared/icons";
import { charW, CodeView, LineMark, mono, Rect, SCREEN, Terminal, TermLine, TITLE_H, typedBetween, Window } from "../shared/screen";
import { ChevronGap, StepChip, StepRow } from "../shared/steps";
import { beats, C, lerp, phraseAt, pop, ramp } from "../shared/theme";
import { Chip, Stage, TaskBanner } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// How to build the pictures of a video yourself: a code editor on the left
// and, on the right, a small copy of the stage that draws exactly what that
// code says. Positions in the code are real stage pixels (1920 x 900); the
// small stage is the real one scaled down. A made-up video, my-video.

const STEPS = ["1. The stage", "2. The timing", "3. Add and change"];
const L = SCREEN.light;
const usePhrase = (text: string, voFrames: number) => (p: string) => phraseAt(text, p, voFrames);

const Box: React.FC<{ r: Rect; style?: React.CSSProperties; children?: React.ReactNode }> = ({ r, style, children }) => (
  <div style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, boxSizing: "border-box", ...style }}>{children}</div>
);

/** Slides in from `dx`/`dy` as `t` goes 0 -> 1. */
const SlideIn: React.FC<{ t: number; dx?: number; dy?: number; children: React.ReactNode }> = ({ t, dx = 0, dy = 30, children }) => (
  <div style={{ opacity: t, transform: `translate(${(1 - t) * dx}px, ${(1 - t) * dy}px)` }}>{children}</div>
);

/** A brief 1 -> 0 pulse after each frame in `at` (for "saved" flashes). */
const flashAt = (f: number, at: number[]) => Math.max(0, ...at.map((e) => (f >= e && f < e + 24 ? 1 - ramp(f, e + 8, 16) : 0)));

const Badge: React.FC<{ tone?: "good" | "accent" | "bad"; label: string; opacity?: number; style?: React.CSSProperties }> = ({ tone = "accent", label, opacity = 1, style }) => {
  const bg = { good: C.goodSoft, accent: C.accentSoft, bad: C.badSoft }[tone];
  const fg = { good: C.good, accent: C.accent, bad: C.bad }[tone];
  return <div style={{ padding: "4px 16px", borderRadius: 999, fontSize: 28, fontWeight: 700, whiteSpace: "nowrap", background: bg, color: fg, opacity, ...style }}>{label}</div>;
};

/** A keyboard key; `on` 0-1 lights it. */
const KeyCap: React.FC<{ label: string; on?: number }> = ({ label, on = 0 }) => (
  <div
    style={{
      padding: "8px 22px",
      minWidth: 40,
      textAlign: "center",
      borderRadius: 12,
      border: `3px solid ${on > 0.5 ? C.accent : C.line}`,
      borderBottomWidth: 7,
      background: on > 0.5 ? C.accentSoft : C.card,
      color: on > 0.5 ? C.accent : C.ink,
      fontSize: 32,
      fontWeight: 700,
      transform: `translateY(${on > 0.5 ? 3 : 0}px)`,
      whiteSpace: "nowrap",
    }}
  >
    {label}
  </div>
);

// ---------------------------------------------------------------- layout

const EDITOR: Rect = { x: 60, y: 110, w: 960, h: 720 };
const CODE_FS = 24;
const CODE_LH = 42;
/** The small stage: the real 1920 x 900 stage, scaled down. */
const MINI: Rect = { x: 1060, y: 130, w: 800, h: 375 };
/** The space under the small stage. */
const BELOW: Rect = { x: 1060, y: 540, w: 800, h: 290 };

/**
 * The stage, scaled to `r`. Children are placed in real stage pixels
 * (0-1920 across, 0-900 down), exactly as the code on the left says.
 */
const MiniStage: React.FC<{ r?: Rect; flash?: number; opacity?: number; children?: React.ReactNode }> = ({ r = MINI, flash = 0, opacity = 1, children }) => {
  const k = r.w / 1920;
  return (
    <Box r={r} style={{ background: C.bg, border: `4px solid ${flash > 0 ? C.accent : C.line}`, borderRadius: 10, overflow: "hidden", opacity }}>
      <div style={{ position: "absolute", left: -4, top: -4, width: 1920, height: 900, transform: `scale(${k})`, transformOrigin: "0 0" }}>{children}</div>
    </Box>
  );
};

/** A piece on the small stage, in stage pixels. */
const At: React.FC<{ x: number; y: number; center?: number; opacity?: number; scale?: number; children: React.ReactNode }> = ({ x, y, center = 0, opacity = 1, scale = 1, children }) => (
  <div style={{ position: "absolute", left: x, top: y, opacity, transform: `translateX(${-50 * center}%) scale(${scale})`, transformOrigin: "center", whiteSpace: "nowrap" }}>{children}</div>
);

/** What `<Text size={..}>` draws, in stage pixels. */
const Label: React.FC<{ size?: number; color?: string; children: React.ReactNode }> = ({ size = 72, color = C.ink, children }) => (
  <div style={{ fontSize: size, fontWeight: 600, color }}>{children}</div>
);

/** One line of code; `at` makes it appear (typed) at that frame. */
type Ln = { s: string; at?: number; id?: string; gone?: number };

/** The visible lines at frame `f`, and the index of each line by id. */
const build = (f: number, spec: Ln[]) => {
  const shown = spec.filter((l) => (l.at === undefined || f >= l.at) && (l.gone === undefined || f < l.gone));
  const lines = shown.map((l) => (l.at === undefined ? l.s : typedBetween(l.s, f, l.at, l.at + Math.max(6, Math.round(l.s.trim().length / 2.5)))));
  const idx = (id: string) => shown.findIndex((l) => l.id === id);
  return { lines, idx };
};

const Editor: React.FC<{ f: number; lines: string[]; marks?: LineMark[]; saved?: number; title?: string; opacity?: number }> = ({
  f,
  lines,
  marks = [],
  saved = 0,
  title = "src/my-video/MyVideo.tsx",
  opacity = 1,
}) => (
  <Window rect={EDITOR} title={title} opacity={opacity}>
    <CodeView area={{ x: 0, y: 0, w: EDITOR.w, h: EDITOR.h - TITLE_H }} lines={lines} frame={f} fontSize={CODE_FS} lineH={CODE_LH} marks={marks.filter((m) => m.line >= 0)} />
    <div style={{ position: "absolute", right: 24, bottom: 20, opacity: saved }}>
      <Badge tone="good" label="Saved" />
    </div>
  </Window>
);

// The code the video builds, a piece at a time.
const HEAD: Ln[] = [{ s: "const Hook = ({ text, voFrames }) => {", id: "head" }, { s: "  return (" }];
const FOOT: Ln[] = [{ s: "  );" }, { s: "};" }];
/** The label's code; before `anchorAt` (if given) it has no anchor line yet. */
const TEXT = (f: number, anchorAt?: number): Ln[] => [
  { s: anchorAt !== undefined && f < anchorAt ? "      <Text x={960} y={160} size={72}>" : "      <Text x={960} y={160} size={72}", id: "text" },
  { s: '            anchor="center">', at: anchorAt, id: "anchor" },
  { s: "        Slow server" },
  { s: "      </Text>" },
];
const SERVER: Ln[] = [
  { s: '      <div style={{ position: "absolute",', id: "box" },
  { s: "                    left: 1500, top: 380 }}>", id: "pos" },
  { s: "        <Server size={200} />", id: "icon" },
  { s: "      </div>" },
];
const at = (lines: Ln[], t: number): Ln[] => lines.map((l) => ({ ...l, at: t }));

/** The label, the icon and the arrow the small stage shows once they're built. */
const SlowServer: React.FC<{ o?: number; center?: number }> = ({ o = 1, center = 1 }) => (
  <At x={960} y={160} center={center} opacity={o}>
    <Label>Slow server</Label>
  </At>
);
const ServerAt: React.FC<{ o?: number; size?: number; x?: number }> = ({ o = 1, size = 200, x = 1500 }) => (
  <At x={x} y={380} opacity={o}>
    <Server size={size} />
  </At>
);

// ---------------------------------------------------------------- 1. hook

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [titleAt] = beats(text, voFrames);
  const piece = P("one piece at a time");
  const stepAt = [P("put pieces on the stage"), P("make them appear on time"), P("add the scene to the video")];
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt}>
        Build the pictures
      </TaskBanner>
      <MiniStage r={{ x: 560, y: 180, w: 800, h: 375 }} opacity={pop(f, piece - 10)}>
        <At x={960} y={110} center={1} opacity={pop(f, piece)} scale={lerp(0.7, 1, pop(f, piece))}>
          <Label>Slow server</Label>
        </At>
        <At x={260} y={360} opacity={pop(f, piece + 8)}>
          <Person size={180} />
        </At>
        <At x={760} y={430} opacity={pop(f, piece + 16)}>
          <Arrow size={300} />
        </At>
        <At x={1480} y={360} opacity={pop(f, piece + 24)}>
          <Server size={200} />
        </At>
      </MiniStage>
      <div style={{ position: "absolute", left: 0, top: 650, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 24 }}>
        {STEPS.map((s, i) => {
          const p = pop(f, stepAt[i] - 4);
          return (
            <React.Fragment key={s}>
              {i > 0 && <ChevronGap size={44} opacity={p} />}
              <StepChip label={s} on={1} size={40} opacity={p} scale={0.9 + 0.1 * p} />
            </React.Fragment>
          );
        })}
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 3-8. the stage

const SceneScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const comp = P("small React component");
  const stage = P("It returns a Stage");
  const dims = P("nineteen twenty pixels");
  const inside = P("goes inside the Stage");
  const { lines, idx } = build(f, [...HEAD, { s: "    <Stage>", at: stage, id: "open" }, { s: "", at: stage, id: "in" }, { s: "    </Stage>", at: stage + 4 }, ...FOOT]);
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <SlideIn t={pop(f, first - 4)} dx={-60} dy={0}>
        <Editor
          f={f}
          lines={lines}
          marks={[
            { line: idx("head"), tone: "info", at: comp, until: stage - 2 },
            { line: idx("open"), tone: "info", at: stage + 4, until: inside - 4 },
            { line: idx("in"), tone: "good", at: inside },
          ]}
        />
      </SlideIn>
      <MiniStage opacity={pop(f, stage + 4)}>
        <div style={{ position: "absolute", inset: 30, border: `10px dashed ${C.accent}`, borderRadius: 20, opacity: ramp(f, inside, 8) }} />
      </MiniStage>
      <div style={{ position: "absolute", left: MINI.x, top: MINI.y + MINI.h + 24, width: MINI.w, textAlign: "center", fontSize: 34, fontWeight: 700, color: C.accent, opacity: pop(f, dims) }}>
        1920 x 900 pixels
      </div>
    </Stage>
  );
};

/** The code at the end of part one's first scene: an empty Stage. */
const EMPTY_STAGE: Ln[] = [...HEAD, { s: "    <Stage>" }, { s: "" }, { s: "    </Stage>" }, ...FOOT];

const Coords: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const xAt = P("X counts pixels");
  const yAt = P("y counts pixels");
  const zero = P("Zero, zero");
  const mid = P("the middle is nine sixty");
  const { lines } = build(f, EMPTY_STAGE);
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <Editor f={f} lines={lines} />
      <MiniStage>
        {[240, 480, 720, 960, 1200, 1440, 1680].map((x) => (
          <div key={`v${x}`} style={{ position: "absolute", left: x, top: 0, width: 4, height: 900, background: C.line }} />
        ))}
        {[225, 450, 675].map((y) => (
          <div key={`h${y}`} style={{ position: "absolute", left: 0, top: y, width: 1920, height: 4, background: C.line }} />
        ))}
        <div style={{ opacity: ramp(f, xAt, 10) }}>
          <div style={{ position: "absolute", left: 60, top: 26, width: 1700 * ramp(f, xAt, 20), height: 12, borderRadius: 6, background: C.accent }} />
          <At x={1500} y={60}>
            <Label size={90} color={C.accent}>
              x
            </Label>
          </At>
        </div>
        <div style={{ opacity: ramp(f, yAt, 10) }}>
          <div style={{ position: "absolute", left: 26, top: 60, width: 12, height: 780 * ramp(f, yAt, 20), borderRadius: 6, background: C.accent }} />
          <At x={70} y={440}>
            <Label size={90} color={C.accent}>
              y
            </Label>
          </At>
        </div>
        <div style={{ opacity: pop(f, zero) }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: 64, height: 64, borderRadius: 99, background: C.bad }} />
          <At x={90} y={70}>
            <Label size={80} color={C.bad}>
              0, 0
            </Label>
          </At>
        </div>
        <div style={{ opacity: ramp(f, mid, 10) }}>
          <div style={{ position: "absolute", left: 956, top: 0, width: 0, height: 900, borderLeft: `10px dashed ${C.good}` }} />
          <At x={990} y={760}>
            <Label size={80} color={C.good}>
              960
            </Label>
          </At>
        </div>
      </MiniStage>
    </Stage>
  );
};

const TextScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const anchor = P("Anchor center");
  const keep = P("twenty eight or more");
  const { lines, idx } = build(f, [...HEAD, { s: "    <Stage>" }, ...TEXT(f, anchor + 6).map((l) => (l.id === "anchor" ? l : { ...l, at: first + 4 })), { s: "    </Stage>" }, ...FOOT]);
  const landed = first + 22;
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <Editor
        f={f}
        lines={lines}
        marks={[
          { line: idx("text"), tone: "info", at: first + 4, until: anchor - 2 },
          { line: idx("anchor"), tone: "info", at: anchor + 6, until: keep - 2 },
          { line: idx("text"), tone: "good", at: keep },
        ]}
      />
      <MiniStage>
        <div style={{ position: "absolute", left: 960 - 16, top: 160 - 16, width: 32, height: 32, borderRadius: 99, background: C.accent, opacity: pop(f, landed - 6) }} />
        <SlowServer o={pop(f, landed)} center={ramp(f, anchor + 16, 12)} />
      </MiniStage>
      <div style={{ position: "absolute", left: BELOW.x, top: BELOW.y + 20, width: BELOW.w, display: "flex", flexDirection: "column", gap: 22, opacity: pop(f, keep - 4) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <CheckCircle size={52} />
          <span style={{ fontSize: 34, fontWeight: 700, color: C.good }}>size 28 or more</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <CrossCircle size={52} />
          <span style={{ fontSize: 34, fontWeight: 700, color: C.bad, textDecoration: "line-through" }}>size 16</span>
        </div>
      </div>
    </Stage>
  );
};

const GALLERY = [Envelope, ChatBubble, Phone, Bell, Person, Doc, Cloud, Server, Database, Globe, Clock, Folder, Gear, Lightbulb, Search, Key, Warning, CheckCircle, Laptop, Star];

const Icons: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const named = [P("like Server"), P("Person"), P("or Cloud")];
  const box = P("Put it in a box");
  const size = P("give it a size");
  const gallery = P("The icon gallery");
  const { lines, idx } = build(f, [...HEAD, { s: "    <Stage>" }, ...TEXT(f), ...at(SERVER, box + 4), { s: "    </Stage>" }, ...FOOT]);
  const three = [
    { el: <Server size={110} />, label: "Server" },
    { el: <Person size={80} />, label: "Person" },
    { el: <Cloud size={130} />, label: "Cloud" },
  ];
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <Editor
        f={f}
        lines={lines}
        marks={[
          { line: idx("pos"), tone: "info", at: box + 12, until: size - 2 },
          { line: idx("icon"), tone: "info", at: size },
        ]}
      />
      <MiniStage>
        <SlowServer />
        <ServerAt o={pop(f, size + 4)} />
      </MiniStage>
      <div style={{ position: "absolute", left: BELOW.x, top: BELOW.y + 10, width: BELOW.w, display: "flex", justifyContent: "space-around", opacity: 1 - ramp(f, gallery - 6, 8) }}>
        {three.map((t, i) => (
          <div key={t.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: pop(f, named[i] - 2) }}>
            <div style={{ height: 150, display: "flex", alignItems: "center" }}>{t.el}</div>
            <span style={{ fontSize: 32, fontWeight: 600 }}>{t.label}</span>
          </div>
        ))}
      </div>
      <Card style={{ position: "absolute", left: BELOW.x, top: BELOW.y, width: BELOW.w, height: BELOW.h, padding: "18px 30px", opacity: pop(f, gallery) }}>
        <div style={{ fontSize: 30, fontWeight: 700, color: C.accent, marginBottom: 12 }}>Icon gallery</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 14, alignItems: "center", justifyItems: "center" }}>
          {GALLERY.map((I, i) => (
            <div key={i} style={{ opacity: pop(f, gallery + 2 + i) }}>
              <I size={50} />
            </div>
          ))}
        </div>
      </Card>
    </Stage>
  );
};

const Shapes: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const card = P("use a Card");
  const chip = P("use a Chip");
  const arrow = P("use Arrow");
  const turn = P("turn it with its angle") + 8;
  const angle = f >= turn ? 90 : 0;
  const { lines, idx } = build(f, [
    ...HEAD,
    { s: "    <Stage>" },
    { s: '      <Card style={{ position: "absolute",', at: card, id: "card" },
    { s: "        left: 760, top: 300, width: 400, height: 260 }}>", at: card + 4 },
    { s: "        <Chip bg={C.goodSoft} fg={C.good}>", at: chip, id: "chip" },
    { s: "          Saved copy", at: chip + 4 },
    { s: "        </Chip>", at: chip + 6 },
    { s: "      </Card>", at: card + 8 },
    { s: `      <Arrow size={240} angle={${angle}}`, at: arrow, id: "arrow" },
    { s: '        style={{ position: "absolute", left: 1300, top: 330 }} />', at: arrow + 4 },
    { s: "    </Stage>" },
    ...FOOT,
  ]);
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <Editor
        f={f}
        lines={lines}
        marks={[
          { line: idx("card"), tone: "info", at: card + 4, until: chip },
          { line: idx("chip"), tone: "info", at: chip + 4, until: arrow },
          { line: idx("arrow"), tone: "info", at: arrow + 4 },
        ]}
      />
      <MiniStage>
        <div style={{ opacity: pop(f, card + 10) }}>
          <Card style={{ position: "absolute", left: 760, top: 300, width: 400, height: 260, display: "flex", alignItems: "center", justifyContent: "center", border: `6px solid ${C.line}` }}>
            <Chip bg={C.goodSoft} fg={C.good} style={{ fontSize: 66, padding: "14px 40px", opacity: pop(f, chip + 8) }}>
              Saved copy
            </Chip>
          </Card>
        </div>
        <div style={{ position: "absolute", left: 1300, top: 330, opacity: pop(f, arrow + 8) }}>
          <Arrow size={240} angle={lerp(0, 90, ramp(f, turn + 4, 12))} />
        </div>
      </MiniStage>
    </Stage>
  );
};

const Colors: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const ac = P("Accent is for");
  const gd = P("good is green");
  const bd = P("bad is red");
  const own = P("Never type a color");
  const { lines, idx } = build(f, [
    ...HEAD,
    { s: "    <Stage>" },
    { s: "      <Text x={300} y={160} color={C.accent}>", at: ac, id: "ac" },
    { s: "        Cache</Text>", at: ac + 4 },
    { s: "      <Text x={300} y={380} color={C.good}>", at: gd, id: "gd" },
    { s: "        Saved</Text>", at: gd + 4 },
    { s: "      <Text x={300} y={600} color={C.bad}>", at: bd, id: "bd" },
    { s: "        Expired</Text>", at: bd + 4 },
    { s: '      <Text color="#ff00aa">Mine</Text>', at: own, id: "own" },
    { s: "    </Stage>" },
    ...FOOT,
  ]);
  const swatch = (k: "accent" | "good" | "bad", t: number) => (
    <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, opacity: lerp(0.35, 1, ramp(f, t - 2, 8)), transform: `translateY(${-14 * pop(f, t) * (1 - ramp(f, t + 20, 10))}px)` }}>
      <div style={{ width: 100, height: 100, borderRadius: 99, background: C[k] }} />
      <span style={{ fontSize: 32, fontWeight: 700, fontFamily: mono }}>C.{k}</span>
    </div>
  );
  return (
    <Stage>
      <StepRow steps={STEPS} current={0} />
      <Editor
        f={f}
        lines={lines}
        marks={[
          { line: idx("ac"), tone: "info", at: ac + 4, until: gd },
          { line: idx("gd"), tone: "good", at: gd + 4, until: bd },
          { line: idx("bd"), tone: "bad", at: bd + 4, until: own },
          { line: idx("own"), tone: "bad", at: own + 4 },
        ]}
      />
      <MiniStage>
        <At x={300} y={160} opacity={pop(f, ac + 8)}>
          <Label color={C.accent}>Cache</Label>
        </At>
        <At x={300} y={380} opacity={pop(f, gd + 8)}>
          <Label color={C.good}>Saved</Label>
        </At>
        <At x={300} y={600} opacity={pop(f, bd + 8)}>
          <Label color={C.bad}>Expired</Label>
        </At>
      </MiniStage>
      <div style={{ position: "absolute", left: BELOW.x, top: BELOW.y, width: BELOW.w, display: "flex", justifyContent: "space-around", opacity: pop(f, first - 4) }}>
        {swatch("accent", ac)}
        {swatch("good", gd)}
        {swatch("bad", bd)}
      </div>
      <div style={{ position: "absolute", left: BELOW.x + 40, top: BELOW.y + 190, display: "flex", alignItems: "center", gap: 18, opacity: pop(f, own + 6) }}>
        <CrossCircle size={52} />
        <span style={{ fontFamily: mono, fontSize: 32, textDecoration: "line-through" }}>"#ff00aa"</span>
        <span style={{ fontSize: 32, fontWeight: 700, color: C.bad }}>not from C</span>
      </div>
    </Stage>
  );
};

// ---------------------------------------------------------------- 10-13. the timing

const TIMING_HEAD = (frameAt?: number, phraseLine?: number): Ln[] => [
  { s: "const Hook = ({ text, voFrames }) => {", id: "head" },
  { s: "  const f = useCurrentFrame();", at: frameAt, id: "frame" },
  ...(phraseLine === undefined
    ? []
    : [
        { s: "  const at = phraseAt(text,", at: phraseLine, id: "phrase" },
        { s: '    "slow server", voFrames);', at: phraseLine + 4, id: "words" },
      ]),
  { s: "  return (" },
  { s: "    <Stage>" },
];
const TIMING_FOOT: Ln[] = [{ s: "    </Stage>" }, ...FOOT];

/** The scene's words, monospace so the playhead can sit on a letter. */
const STRIP: Rect = { x: 1060, y: 540, w: 800, h: 80 };
const STRIP_FS = 30;
const SAMPLE_LONG = "First you ask. The slow server answers.";
const SAMPLE_SHORT = "The slow server answers.";

const WordStrip: React.FC<{ sample: string; hi: number; head?: number; opacity?: number }> = ({ sample, hi, head, opacity = 1 }) => {
  const i = sample.indexOf("slow server");
  const cw = charW(STRIP_FS);
  return (
    <Box r={STRIP} style={{ background: L.bg, border: `2px solid ${L.border}`, borderRadius: 14, opacity }}>
      <div style={{ position: "absolute", left: 24, top: 18, fontFamily: mono, fontSize: STRIP_FS, whiteSpace: "pre", color: L.fg }}>
        {sample.slice(0, i)}
        <span style={{ background: hi > 0.5 ? C.accentSoft : "transparent", color: hi > 0.5 ? C.accent : L.fg, fontWeight: hi > 0.5 ? 700 : 400, borderRadius: 6 }}>slow server</span>
        {sample.slice(i + 11)}
      </div>
      {head !== undefined && <div style={{ position: "absolute", left: 24 + head * sample.length * cw, top: 8, width: 5, height: STRIP.h - 20, borderRadius: 3, background: C.bad }} />}
    </Box>
  );
};

/** Playhead across the strip, from `start` for `dur` frames; the frame it reaches the phrase. */
const playhead = (f: number, start: number, dur: number, sample = SAMPLE_SHORT) => {
  const frac = sample.indexOf("slow server") / sample.length;
  return { head: ramp(f, start, dur), reach: Math.round(start + dur * frac) };
};

const FILM_N = 30;

const Frames: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const use = P("Use current frame");
  const again = P("drawn again on every frame");
  const { lines, idx } = build(f, [...TIMING_HEAD(use + 4), { s: "      <Person size={200} ... />" }, ...TIMING_FOOT]);
  const n = Math.max(0, f - use - 4);
  const lit = Math.max(0, f - first) % (FILM_N + 10);
  const cw = BELOW.w / FILM_N;
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <SlideIn t={pop(f, first - 6)} dx={-60} dy={0}>
        <Editor f={f} lines={lines} marks={[{ line: idx("frame"), tone: "info", at: use + 8 }]} />
      </SlideIn>
      <MiniStage opacity={pop(f, first - 6)} flash={f >= again && (f - again) % 6 < 2 ? 1 : 0}>
        <At x={200 + 6 * Math.max(0, f - again)} y={340}>
          <Person size={200} />
        </At>
      </MiniStage>
      <div style={{ opacity: pop(f, first) }}>
        {Array.from({ length: FILM_N }, (_, i) => (
          <div key={i} style={{ position: "absolute", left: BELOW.x + i * cw, top: BELOW.y, width: cw - 4, height: 50, borderRadius: 4, background: i < lit ? C.accent : C.line }} />
        ))}
        <div style={{ position: "absolute", left: BELOW.x, top: BELOW.y + 66, width: BELOW.w, textAlign: "center", fontSize: 32, fontWeight: 600, color: C.muted }}>
          30 frames = 1 second
        </div>
      </div>
      <div style={{ position: "absolute", left: BELOW.x, top: BELOW.y + 150, width: BELOW.w, textAlign: "center", fontFamily: mono, fontSize: 40, fontWeight: 700, color: C.accent, opacity: pop(f, use + 6) }}>
        f = {n}
      </div>
    </Stage>
  );
};

const PhraseScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const ask = P("ask phrase at");
  const exact = P("exactly as they are");
  const follows = P("the timing follows") + 6;
  const short = f >= follows;
  const sample = short ? SAMPLE_SHORT : SAMPLE_LONG;
  const frameOf = short ? 12 : 48;
  const { lines, idx } = build(f, [...TIMING_HEAD(undefined, ask + 4), { s: "      ..." }, ...TIMING_FOOT]);
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <Editor
        f={f}
        lines={lines}
        marks={[
          { line: idx("phrase"), tone: "info", at: ask + 8, until: exact - 2 },
          { line: idx("words"), tone: "info", at: exact },
        ]}
      />
      <MiniStage>
        <SlowServer o={0} />
      </MiniStage>
      <WordStrip sample={sample} hi={ramp(f, exact, 6)} opacity={pop(f, first)} />
      <div style={{ position: "absolute", left: BELOW.x, top: STRIP.y + STRIP.h + 30, width: BELOW.w, textAlign: "center", fontFamily: mono, fontSize: 36, fontWeight: 700, color: C.accent, opacity: pop(f, ask + 10) }}>
        at = frame {frameOf}
      </div>
      <div style={{ position: "absolute", left: BELOW.x, top: STRIP.y + STRIP.h + 100, width: BELOW.w, textAlign: "center", fontSize: 30, fontWeight: 600, color: C.good, opacity: pop(f, follows + 4) }}>
        Words changed, timing followed
      </div>
    </Stage>
  );
};

/** A small curve card: `overshoot` bends it past 1 before settling (pop); otherwise a plain rise (ramp). */
const CurveCard: React.FC<{ x: number; label: string; overshoot: boolean; opacity: number; draw: number }> = ({ x, label, overshoot, opacity, draw }) => {
  const d = overshoot ? "M10 90 C 50 90, 60 -10, 100 14 S 150 20, 190 20" : "M10 90 L 190 20";
  return (
    <Card style={{ position: "absolute", left: x, top: STRIP.y + STRIP.h + 24, width: 380, height: 170, padding: "16px 22px", display: "flex", alignItems: "center", gap: 20, opacity }}>
      <svg width={200} height={110} viewBox="0 0 200 110">
        <path d="M10 100 H 195 M10 100 V 5" stroke={C.line} strokeWidth={4} fill="none" />
        <path d={d} stroke={C.accent} strokeWidth={8} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
      </svg>
      <span style={{ fontFamily: mono, fontSize: 36, fontWeight: 700 }}>{label}</span>
    </Card>
  );
};

const PopScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const bounce = P("small bounce");
  const rampAt = P("Ramp is a plain fade");
  const { head, reach } = playhead(f, bounce - 24, 40);
  const { lines, idx } = build(f, [
    ...TIMING_HEAD(undefined, -100),
    { s: "      <Text x={960} y={160} size={72}" },
    { s: '        anchor="center" opacity={pop(f, at)}>', at: first + 4, id: "op" },
    { s: "        Slow server" },
    { s: "      </Text>" },
    ...TIMING_FOOT,
  ]);
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <Editor f={f} lines={lines} marks={[{ line: idx("op"), tone: "info", at: first + 10 }]} />
      <MiniStage>
        <At x={960} y={160} center={1} opacity={pop(f, reach)} scale={lerp(0.6, 1, pop(f, reach))}>
          <Label>Slow server</Label>
        </At>
        <At x={960} y={500} center={1} opacity={ramp(f, rampAt + 10, 20)}>
          <Label color={C.muted}>A plain fade</Label>
        </At>
      </MiniStage>
      <WordStrip sample={SAMPLE_SHORT} hi={1} head={head} />
      <CurveCard x={BELOW.x} label="pop" overshoot opacity={pop(f, bounce - 4)} draw={ramp(f, bounce, 16)} />
      <CurveCard x={BELOW.x + 420} label="ramp" overshoot={false} opacity={pop(f, rampAt - 4)} draw={ramp(f, rampAt, 16)} />
    </Stage>
  );
};

const Slide: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const mult = P("Multiply it by a distance");
  const slides = P("slides across");
  const x = 300 + 1000 * ramp(f, slides, 20);
  const { lines, idx } = build(f, [
    ...TIMING_HEAD(undefined, -100),
    { s: f < mult + 4 ? "      <Text x={300} y={420}" : "      <Text x={300 + 1000 * ramp(f, at, 20)}", id: "x" },
    { s: "        y={420} size={72}>", at: mult + 4 },
    { s: "        Request" },
    { s: "      </Text>" },
    ...TIMING_FOOT,
  ]);
  return (
    <Stage>
      <StepRow steps={STEPS} current={1} />
      <Editor f={f} lines={lines} marks={[{ line: idx("x"), tone: "info", at: first + 4 }]} />
      <MiniStage>
        <At x={40} y={360}>
          <Person size={180} />
        </At>
        <At x={1620} y={340}>
          <Server size={200} />
        </At>
        <At x={x} y={420}>
          <Label color={C.accent}>Request</Label>
        </At>
      </MiniStage>
      <WordStrip sample={SAMPLE_SHORT} hi={1} head={ramp(f, slides - 20, 40)} />
    </Stage>
  );
};

// ---------------------------------------------------------------- 15-18. add it and change it

const JSON_WIN: Rect = { x: 1060, y: 110, w: 800, h: 250 };
const MAP_STAGE: Rect = { x: 1110, y: 390, w: 700, h: 328 };

const MapScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const joins = P("joins each key");
  const add = P("Add your component there");
  const instead = P("instead of its words");
  const { lines, idx } = build(f, [
    { s: "export const MyVideo = () => (" },
    { s: "  <ExplainerVideo" },
    { s: "    script={script}" },
    { s: "    durations={durations}" },
    { s: "    scenes={{", id: "list" },
    { s: "      hook: Hook,", id: "hook" },
    { s: "      cache: Cache,", at: add + 4, id: "cache" },
    { s: "    }}" },
    { s: "  />" },
    { s: ");" },
  ]);
  const picture = ramp(f, instead, 10);
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <SlideIn t={pop(f, first - 6)} dx={-60} dy={0}>
        <Editor
          f={f}
          lines={lines}
          marks={[
            { line: idx("list"), tone: "info", at: first + 4, until: joins - 2 },
            { line: idx("hook"), tone: "info", at: joins, until: add - 2 },
            { line: idx("cache"), tone: "good", at: add + 8 },
          ]}
        />
      </SlideIn>
      <SlideIn t={pop(f, joins - 4)} dx={60} dy={0}>
        <Window rect={JSON_WIN} title="voiceover.json" theme="light">
          <CodeView
            area={{ x: 0, y: 0, w: JSON_WIN.w, h: JSON_WIN.h - TITLE_H }}
            lines={['{ "key": "hook", "text": "..." },', '{ "key": "cache", "text": "..." },', '{ "key": "closing", "text": "..." }']}
            frame={f}
            theme="light"
            fontSize={CODE_FS}
            lineH={CODE_LH}
            marks={[
              { line: 0, tone: "info", at: joins, until: add - 2 },
              { line: 1, tone: "good", at: add + 8 },
            ]}
          />
        </Window>
      </SlideIn>
      <MiniStage r={MAP_STAGE} opacity={pop(f, add - 4)}>
        <div style={{ position: "absolute", left: 160, right: 160, top: 360, textAlign: "center", fontSize: 76, color: C.muted, opacity: 1 - picture }}>A cache keeps a copy close by.</div>
        <div style={{ opacity: picture }}>
          <SlowServer />
          <At x={260} y={380}>
            <Person size={180} />
          </At>
          <At x={760} y={440}>
            <Arrow size={300} />
          </At>
          <ServerAt />
        </div>
      </MiniStage>
      <div style={{ position: "absolute", left: MAP_STAGE.x, top: MAP_STAGE.y + MAP_STAGE.h + 20, width: MAP_STAGE.w, display: "flex", justifyContent: "center", opacity: pop(f, add) }}>
        <Badge tone={picture > 0.5 ? "good" : "accent"} label={picture > 0.5 ? "cache: picture" : "cache: words only"} />
      </div>
    </Stage>
  );
};

/** The scene with a label, an arrow and an icon, as changed in the "change" scene. */
const changeCode = (f: number, a: { move: number; size: number; del: number; copy: number }) => {
  const moved = f >= a.move + 6;
  const big = f >= a.size + 6;
  return build(f, [
    ...HEAD,
    { s: "    <Stage>" },
    { s: moved ? '      <Text x={700} y={220} size={72} anchor="center">' : '      <Text x={960} y={160} size={72} anchor="center">', id: "text" },
    { s: "        Slow server" },
    { s: "      </Text>" },
    { s: "      <Arrow size={300} style={{ position: \"absolute\",", id: "arrow", gone: a.del + 14 },
    { s: "        left: 760, top: 440 }} />", id: "arrow2", gone: a.del + 14 },
    { s: '      <div style={{ position: "absolute",' },
    { s: "                    left: 1500, top: 380 }}>" },
    { s: `        <Server size={${big ? 280 : 200}} />`, id: "server" },
    { s: "      </div>" },
    { s: '      <div style={{ position: "absolute",', at: a.copy + 6, id: "copy" },
    { s: "                    left: 1150, top: 380 }}>", at: a.copy + 10, id: "copy2" },
    { s: "        <Database size={200} />", at: a.copy + 14, id: "copy3" },
    { s: "      </div>", at: a.copy + 16 },
    { s: "    </Stage>" },
    ...FOOT,
  ]);
};

const ChangePictures: React.FC<{ f: number; a: { move: number; size: number; del: number; copy: number }; flash?: number; r?: Rect }> = ({ f, a, flash = 0, r }) => {
  const mv = ramp(f, a.move + 8, 12);
  const sz = ramp(f, a.size + 8, 12);
  return (
    <MiniStage r={r} flash={flash}>
      <At x={lerp(960, 700, mv)} y={lerp(160, 220, mv)} center={1}>
        <Label>Slow server</Label>
      </At>
      <At x={760} y={440} opacity={1 - ramp(f, a.del + 10, 8)}>
        <Arrow size={300} />
      </At>
      <At x={1500} y={380}>
        <Server size={lerp(200, 280, sz)} />
      </At>
      <At x={1150} y={380} opacity={pop(f, a.copy + 18)}>
        <Database size={200} />
      </At>
    </MiniStage>
  );
};

const Change: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const a = { move: P("change its x and y"), size: P("raise its size"), del: P("delete its line"), copy: P("copy a line") };
  const { lines, idx } = changeCode(f, a);
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <Editor
        f={f}
        lines={lines}
        marks={[
          { line: idx("text"), tone: "info", at: a.move, until: a.size - 2 },
          { line: idx("server"), tone: "info", at: a.size, until: a.del - 2 },
          { line: idx("arrow"), tone: "bad", at: a.del },
          { line: idx("arrow2"), tone: "bad", at: a.del },
          { line: idx("copy"), tone: "good", at: a.copy + 6 },
          { line: idx("copy2"), tone: "good", at: a.copy + 10 },
          { line: idx("copy3"), tone: "good", at: a.copy + 14 },
        ]}
      />
      <ChangePictures f={f} a={a} flash={flashAt(f, [a.move + 6, a.size + 6, a.del + 14, a.copy + 18])} />
    </Stage>
  );
};

const STUDIO: Rect = { x: 1060, y: 110, w: 800, h: 560 };
const STUDIO_STAGE: Rect = { x: 20, y: 16, w: 760, h: 356 };
const MARKS = [
  { label: "hook", x: 0.0 },
  { label: "cache", x: 0.38 },
  { label: "closing", x: 0.78 },
];

const StudioScene: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const [first] = beats(text, voFrames);
  const save = P("Each time you save") + 10;
  const pg = P("Page Up and Page Down");
  const arrows = P("the arrow keys");
  const done = { move: -100, size: -100, del: -100, copy: -100 };
  const { lines } = changeCode(f, done);
  // The playhead: jumps to the next scene mark (PgDn), back (PgUp), then steps (arrows).
  const jumps = [
    { at: pg + 4, to: MARKS[1].x, key: "PgDn" },
    { at: pg + 18, to: MARKS[2].x, key: "PgDn" },
    { at: pg + 32, to: MARKS[1].x, key: "PgUp" },
    { at: arrows + 4, to: MARKS[1].x + 0.02, key: "→" },
    { at: arrows + 12, to: MARKS[1].x + 0.04, key: "→" },
    { at: arrows + 20, to: MARKS[1].x + 0.02, key: "←" },
  ];
  const last = [...jumps].reverse().find((j) => f >= j.at);
  const pos = last ? last.to : 0.12;
  const pressed = (k: string) => (jumps.some((j) => j.key === k && f >= j.at && f < j.at + 8) ? 1 : 0);
  const TRACK = { x: 20, y: 410, w: 760 };
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <Editor f={f} lines={lines} saved={f >= save ? Math.max(0.7, flashAt(f, [save])) : 0} />
      <SlideIn t={pop(f, first - 4)} dx={60} dy={0}>
        <Window rect={STUDIO} title="Studio: my-video" theme="light">
          <ChangePictures f={f} a={done} flash={flashAt(f, [save])} r={STUDIO_STAGE} />
          <div style={{ position: "absolute", left: TRACK.x, top: TRACK.y, width: TRACK.w, height: 8, borderRadius: 4, background: C.line }} />
          <div style={{ position: "absolute", left: TRACK.x + pos * TRACK.w - 12, top: TRACK.y - 8, width: 24, height: 24, borderRadius: 99, background: C.accent }} />
          {MARKS.map((m) => (
            <div key={m.label} style={{ position: "absolute", left: TRACK.x + m.x * TRACK.w, top: TRACK.y + 26, paddingLeft: 8, borderLeft: `3px solid ${Math.abs(pos - m.x) < 0.05 ? C.accent : C.line}`, fontSize: 28, color: Math.abs(pos - m.x) < 0.05 ? C.accent : L.muted, fontWeight: 600 }}>
              {m.label}
            </div>
          ))}
        </Window>
      </SlideIn>
      <div style={{ position: "absolute", left: STUDIO.x, top: STUDIO.y + STUDIO.h + 40, width: STUDIO.w, display: "flex", justifyContent: "center", gap: 18 }}>
        <div style={{ display: "flex", gap: 12, opacity: pop(f, pg - 4) }}>
          <KeyCap label="PgUp" on={pressed("PgUp")} />
          <KeyCap label="PgDn" on={pressed("PgDn")} />
        </div>
        <div style={{ display: "flex", gap: 12, marginLeft: 30, opacity: pop(f, arrows - 4) }}>
          <KeyCap label="←" on={pressed("←")} />
          <KeyCap label="→" on={pressed("→")} />
        </div>
      </div>
    </Stage>
  );
};

const CHECK_TERM: Rect = { x: 160, y: 140, w: 1600, h: 560 };

const Check: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const run = P("Then run N P M run check");
  const problems = [
    { at: P("text off the stage"), text: "hook @ 2.1 s: text past the right edge" },
    { at: P("pieces on top of each other"), text: "cache @ 3.4 s: two labels overlap" },
    { at: P("text that is too small"), text: "cache @ 5.0 s: text 16px, under 24" },
  ];
  const cmd = "npm run check -- my-video";
  const lines: TermLine[] = [{ text: `$ ${typedBetween(cmd, f, run + 4, run + 4 + Math.round(cmd.length * 1.2))}` }, ...problems.filter((p) => f >= p.at).map((p) => ({ text: p.text, tone: "bad" as const }))];
  return (
    <Stage>
      <StepRow steps={STEPS} current={2} />
      <SlideIn t={pop(f, run - 4)}>
        <Window rect={CHECK_TERM} title="Terminal">
          <Terminal area={{ x: 0, y: 0, w: CHECK_TERM.w, h: CHECK_TERM.h - TITLE_H }} lines={lines} caret fontSize={32} lineH={56} />
        </Window>
      </SlideIn>
    </Stage>
  );
};

// ---------------------------------------------------------------- closing

const Closing: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = usePhrase(text, voFrames);
  const on = [P("Stage,"), P("timing,"), P("scenes list.")];
  const card = P("That's how");
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 380, width: 1920, display: "flex", justifyContent: "center", alignItems: "center", gap: 24, opacity: 1 - ramp(f, card - 10, 10) }}>
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            {i > 0 && <ChevronGap size={44} />}
            <StepChip label={s} on={f >= on[i] ? 1 : 0} size={40} scale={lerp(1, 1.06, pop(f, on[i]) * (f < on[i] + 12 ? 1 : 0))} />
          </React.Fragment>
        ))}
      </div>
      <Sequence from={card}>
        <ClosingCard title="Build the pictures" subtitle="Details: docs/guide.md" />
      </Sequence>
    </Stage>
  );
};

const chapter = (n: number, title: string): React.FC<SceneProps> => () => <ChapterCard n={n} total={3} title={title} />;

export const BuildingAScene: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    joined={["coords", "text", "icons", "shapes", "colors", "phrase", "pop", "slide", "studio"]}
    scenes={{
      hook: Hook,
      ch1: chapter(1, "The stage"),
      scene: SceneScene,
      coords: Coords,
      text: TextScene,
      icons: Icons,
      shapes: Shapes,
      colors: Colors,
      ch2: chapter(2, "The timing"),
      frames: Frames,
      phrase: PhraseScene,
      pop: PopScene,
      slide: Slide,
      ch3: chapter(3, "Add it and change it"),
      map: MapScene,
      change: Change,
      studio: StudioScene,
      check: Check,
      closing: Closing,
    }}
  />
);
