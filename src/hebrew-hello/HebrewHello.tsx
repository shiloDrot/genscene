import React from "react";
import { useCurrentFrame } from "../engine";
import { Card } from "../shared/blocks";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import { Arrow, Database, Person, Server } from "../shared/icons";
import { C, phraseAt, pop, ramp } from "../shared/theme";
import { Chip, Stage } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// A Hebrew video ("lang": "he" in voiceover.json): the whole video is
// right to left, so this flex row reads You -> Cache -> Server from the
// right, and the arrows between them point left.
const ICON = 150;

const Node: React.FC<{ label: string; color?: string; appear: number; children: React.ReactNode }> = ({ label, color = C.ink, appear, children }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22, opacity: appear, transform: `translateY(${(1 - appear) * 20}px)` }}>
    {children}
    <div style={{ fontSize: 44, fontWeight: 700, color }}>{label}</div>
  </div>
);

const Row: React.FC<{ frame: number; at: number; saved?: number; serverDim?: number }> = ({ frame, at, saved = 0, serverDim = 0 }) => (
  <div style={{ position: "absolute", top: 260, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 70 }}>
    <Node label="אתה" appear={pop(frame, at)}>
      <Person size={ICON * 0.7} />
    </Node>
    <Arrow size={130} angle={180} style={{ opacity: pop(frame, at + 8) }} />
    <Node label="מטמון" color={C.accent} appear={pop(frame, at + 12)}>
      <Card style={{ width: 300, height: 190, border: `4px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
        <Database size={90} color={C.accent} />
        <Chip bg={C.goodSoft} fg={C.good} style={{ position: "absolute", bottom: -26, fontSize: 32, opacity: saved, transform: `scale(${0.6 + 0.4 * saved})` }}>
          עותק שמור
        </Chip>
      </Card>
    </Node>
    <Arrow size={130} angle={180} style={{ opacity: pop(frame, at + 20) * (1 - 0.75 * serverDim) }} />
    <Node label="שרת איטי" appear={pop(frame, at + 24) * (1 - 0.6 * serverDim)}>
      <Server size={ICON} />
    </Node>
  </div>
);

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const frame = useCurrentFrame();
  return (
    <Stage>
      <div style={{ position: "absolute", top: 90, left: 0, right: 0, textAlign: "center", fontSize: 72, fontWeight: 700, opacity: ramp(frame, 4, 12) }}>
        ככה עובד מטמון
      </div>
      <Row frame={frame} at={phraseAt(text, "מטמון שומר", voFrames)} saved={ramp(frame, phraseAt(text, "עותק", voFrames))} />
    </Stage>
  );
};

const Hit: React.FC<SceneProps> = ({ text, voFrames }) => {
  const frame = useCurrentFrame();
  return (
    <Stage>
      <Row frame={frame} at={0} saved={1} serverDim={ramp(frame, phraseAt(text, "בלי לתשאל", voFrames))} />
      <div style={{ position: "absolute", top: 650, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Chip bg={C.accentSoft} fg={C.accent} style={{ fontSize: 40, opacity: pop(frame, phraseAt(text, "חוזרת מיד", voFrames)) }}>
          מיד, בלי השרת
        </Chip>
      </div>
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = () => <ClosingCard title="זה מטמון, בפחות מדקה" subtitle="תודה שצפיתם" />;

export const HebrewHello: React.FC = () => <ExplainerVideo script={script} durations={durations} scenes={{ hook: Hook, hit: Hit, closing: Closing }} />;
