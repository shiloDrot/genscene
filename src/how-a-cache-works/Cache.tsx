import React from "react";
import { useCurrentFrame } from "../engine";
import { Card, MovingDot } from "../shared/blocks";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import { Person, Server } from "../shared/icons";
import { C, beats, phraseAt, pop, ramp } from "../shared/theme";
import { Chip, Stage, TaskBanner, Text } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// The same three boxes in every scene: you -> cache -> server. Keeping one
// layout across scenes is what makes the fades feel like one continuous story.
const Y = 470;
const YOU = { x: 300, y: Y };
const CACHE = { x: 960, y: Y };
const SERVER = { x: 1620, y: Y };
const ICON = 140;

const Diagram: React.FC<{ frame: number; appearAt?: number; stored?: number; stale?: number; serverGlow?: number }> = ({
  frame,
  appearAt = 0,
  stored = 0,
  stale = 0,
  serverGlow = 0,
}) => {
  const expired = stale > 0.5;
  return (
    <>
      {/* Person is 0.7 as wide as it is tall. */}
      <div style={{ position: "absolute", left: YOU.x - ICON * 0.35, top: Y - 90, opacity: pop(frame, appearAt) }}>
        <Person size={ICON} />
      </div>
      <Text x={YOU.x} y={Y + 80} anchor="center" size={36} color={C.muted} opacity={pop(frame, appearAt)}>
        You
      </Text>

      <Card
        style={{
          position: "absolute",
          left: CACHE.x - 170,
          top: Y - 110,
          width: 340,
          height: 220,
          border: `4px solid ${C.accent}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: pop(frame, appearAt + 6),
        }}
      >
        <Chip
          bg={expired ? C.badSoft : C.goodSoft}
          fg={expired ? C.bad : C.good}
          style={{ fontSize: 40, opacity: stored, transform: `scale(${0.6 + 0.4 * stored})` }}
        >
          {expired ? "Expired" : "Saved copy"}
        </Chip>
      </Card>
      <Text x={CACHE.x} y={Y + 130} anchor="center" size={36} color={C.accent} opacity={pop(frame, appearAt + 6)}>
        Cache
      </Text>

      <div
        style={{
          position: "absolute",
          left: SERVER.x - ICON / 2,
          top: Y - 90,
          opacity: pop(frame, appearAt + 12),
          filter: serverGlow > 0 ? `drop-shadow(0 0 ${24 * serverGlow}px ${C.accent})` : undefined,
        }}
      >
        <Server size={ICON} />
      </div>
      <Text x={SERVER.x} y={Y + 80} anchor="center" size={36} color={C.muted} opacity={pop(frame, appearAt + 12)}>
        Slow server
      </Text>
    </>
  );
};

// ---------------------------------------------------------------- scenes
// Each scene gets its voiceover `text` and length `voFrames`. `beats()` gives
// the frame each sentence starts at; `phraseAt()` the frame a phrase is
// spoken. Key every animation to one of those, never to a hard-coded frame,
// so a new voice or new wording re-times the picture automatically.

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [titleAt, b1] = beats(text, voFrames);
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt} label="The idea">
        How a cache works
      </TaskBanner>
      <Diagram frame={f} appearAt={b1 - 6} />
    </Stage>
  );
};

const Miss: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [, goes] = beats(text, voFrames);
  const savedAt = phraseAt(text, "saved", voFrames);
  const leg = Math.max(12, Math.round((savedAt - goes) / 2));
  const glow = ramp(f, goes + leg, 6) * (1 - ramp(f, goes + leg + 20, 10));
  return (
    <Stage>
      <Diagram frame={f} appearAt={-30} stored={ramp(f, savedAt, 10)} serverGlow={glow} />
      <Text x={CACHE.x} y={170} anchor="center" size={56} opacity={ramp(f, 6, 10)}>
        First time: not in the cache
      </Text>
      <MovingDot frame={f} start={goes} dur={leg} from={YOU} to={SERVER} />
      <MovingDot frame={f} start={goes + leg + 4} dur={leg} from={SERVER} to={YOU} color={C.good} />
    </Stage>
  );
};

const Hit: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [ask, back] = beats(text, voFrames);
  return (
    <Stage>
      <Diagram frame={f} appearAt={-30} stored={1} />
      <Text x={CACHE.x} y={170} anchor="center" size={56} color={C.good} opacity={ramp(f, back, 10)}>
        Second time: straight back
      </Text>
      <MovingDot frame={f} start={ask + 10} dur={14} from={YOU} to={CACHE} />
      <MovingDot frame={f} start={back} dur={14} from={CACHE} to={YOU} color={C.good} />
      <div
        style={{
          position: "absolute",
          left: (CACHE.x + SERVER.x) / 2 - 30,
          top: Y - 60,
          fontSize: 90,
          fontWeight: 700,
          color: C.muted,
          opacity: ramp(f, back + 10, 10),
        }}
      >
        ✕
      </div>
    </Stage>
  );
};

const Expiry: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [, limitAt] = beats(text, voFrames);
  const runsOut = phraseAt(text, "runs out", voFrames);
  const asksAgain = phraseAt(text, "asks the server again", voFrames);
  // A countdown ring that empties between "time limit" and "runs out".
  const left = 1 - ramp(f, limitAt + 10, Math.max(12, runsOut - limitAt - 10));
  const r = 46;
  const ring = 2 * Math.PI * r;
  return (
    <Stage>
      <Diagram frame={f} appearAt={-30} stored={1} stale={ramp(f, runsOut, 4)} serverGlow={ramp(f, asksAgain + 14, 6)} />
      <svg width={120} height={120} style={{ position: "absolute", left: CACHE.x - 60, top: Y - 260, opacity: ramp(f, limitAt, 10) }}>
        <circle cx={60} cy={60} r={r} fill="none" stroke={C.line} strokeWidth={12} />
        <circle
          cx={60}
          cy={60}
          r={r}
          fill="none"
          stroke={left > 0 ? C.accent : C.bad}
          strokeWidth={12}
          strokeDasharray={ring}
          strokeDashoffset={ring * (1 - left)}
          transform="rotate(-90 60 60)"
          strokeLinecap="round"
        />
      </svg>
      <MovingDot frame={f} start={asksAgain} dur={14} from={CACHE} to={SERVER} />
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = () => <ClosingCard title="That's a cache" subtitle="Read the docs for the details" />;

export const HowACacheWorks: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    scenes={{ hook: Hook, miss: Miss, hit: Hit, expiry: Expiry, closing: Closing }}
  />
);
