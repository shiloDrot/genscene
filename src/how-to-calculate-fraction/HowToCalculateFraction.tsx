import React from "react";
import { useCurrentFrame } from "../engine";
import { Card } from "../shared/blocks";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import { Arrow, Pie } from "../shared/icons";
import { C, beats, phraseAt, pop, ramp } from "../shared/theme";
import { Chip, Stage, TaskBanner, Text } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";

// One layout in every scene: the pie on the left, the fraction on the right,
// with "top" / "bottom" pointers beside its numbers.
const Y = 470;
const PIE = { x: 560, y: Y, size: 440 };
const FRAC = { x: 1300, y: Y };
const DIGIT = 170;
const TOP_Y = FRAC.y - 115;
const BOTTOM_Y = FRAC.y + 115;

const Fraction: React.FC<{ opacity?: number; hiTop?: number; hiBottom?: number; bar?: number }> = ({
  opacity = 1,
  hiTop = 0,
  hiBottom = 0,
  bar = 0,
}) => {
  const digit = (value: string, y: number, hi: number) => (
    <div
      style={{
        position: "absolute",
        left: FRAC.x,
        top: y,
        transform: `translate(-50%, -50%) scale(${1 + 0.1 * hi})`,
        fontSize: DIGIT,
        fontWeight: 700,
        lineHeight: 1,
        color: hi > 0.5 ? C.accent : C.ink,
      }}
    >
      {value}
    </div>
  );
  return (
    <div style={{ opacity }}>
      {digit("3", TOP_Y, hiTop)}
      <div
        style={{
          position: "absolute",
          left: FRAC.x - 90,
          top: FRAC.y - 7,
          width: 180,
          height: 14,
          borderRadius: 7,
          background: bar > 0.5 ? C.accent : C.ink,
          transform: `scaleY(${1 + 0.6 * bar})`,
        }}
      />
      {digit("4", BOTTOM_Y, hiBottom)}
    </div>
  );
};

/** An arrow pointing left at the fraction's number at height `y`, with a label after it. */
const Pointer: React.FC<{ y: number; label: string; opacity: number }> = ({ y, label, opacity }) => (
  <div style={{ opacity }}>
    <Arrow size={90} angle={180} style={{ position: "absolute", left: 1390, top: y - 27 }} />
    <Text x={1500} y={y - 28} size={44} color={C.accent}>
      {label}
    </Text>
  </div>
);

const PieAt: React.FC<{ opacity?: number; cut?: number; fill?: number[]; lift?: number[] }> = ({ opacity = 1, ...rest }) => (
  <div style={{ position: "absolute", left: PIE.x - PIE.size / 2, top: PIE.y - PIE.size / 2, opacity, transform: `scale(${0.85 + 0.15 * opacity})` }}>
    <Pie size={PIE.size} n={4} {...rest} />
  </div>
);

/** 0-1 for each of the first three slices, staggered by 6 frames from `at`. */
const three = (f: number, at: number) => [0, 1, 2].map((i) => ramp(f, at + i * 6, 10));

// ---------------------------------------------------------------- scenes

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [titleAt] = beats(text, voFrames);
  const partAt = phraseAt(text, "a part of a whole", voFrames);
  const numbersAt = phraseAt(text, "its two numbers", voFrames);
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt} label="The idea">
        How to calculate a fraction
      </TaskBanner>
      <PieAt opacity={pop(f, partAt)} fill={three(f, partAt + 10)} />
      <Text x={PIE.x} y={PIE.y + 200} anchor="center" size={40} color={C.muted} opacity={ramp(f, partAt + 10, 10)}>
        A part of a whole
      </Text>
      <Fraction opacity={pop(f, numbersAt)} />
    </Stage>
  );
};

const Parts: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const topAt = phraseAt(text, "a top number", voFrames);
  const bottomAt = phraseAt(text, "a bottom number", voFrames);
  const lineAt = phraseAt(text, "a line between them", voFrames);
  const cutAt = phraseAt(text, "how many equal parts", voFrames);
  const haveAt = phraseAt(text, "how many of those parts", voFrames);
  const bar = ramp(f, lineAt, 8) * (1 - ramp(f, lineAt + 24, 10));
  return (
    <Stage>
      <Fraction hiTop={ramp(f, topAt, 8) * (1 - ramp(f, bottomAt, 8)) + ramp(f, haveAt, 8)} hiBottom={ramp(f, bottomAt, 8) * (1 - ramp(f, lineAt, 8)) + ramp(f, cutAt, 8) * (1 - ramp(f, haveAt, 8))} bar={bar} />
      <Pointer y={TOP_Y} label="top" opacity={ramp(f, topAt, 10)} />
      <Pointer y={BOTTOM_Y} label="bottom" opacity={ramp(f, bottomAt, 10)} />
      <PieAt opacity={pop(f, cutAt)} cut={ramp(f, cutAt + 8, 14)} fill={three(f, haveAt)} />
      <Text x={PIE.x} y={PIE.y + 200} anchor="center" size={40} color={C.muted} opacity={ramp(f, cutAt + 8, 10)}>
        4 equal parts
      </Text>
      <Text x={PIE.x} y={PIE.y + 260} anchor="center" size={40} color={C.accent} opacity={ramp(f, haveAt + 10, 10)}>
        3 parts you have
      </Text>
    </Stage>
  );
};

const Pizza: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [pizzaAt] = beats(text, voFrames);
  const slicesAt = phraseAt(text, "four equal slices", voFrames);
  const takeAt = phraseAt(text, "Take three", voFrames);
  const writtenAt = phraseAt(text, "written as three over four", voFrames);
  const taken = three(f, takeAt);
  return (
    <Stage>
      <PieAt opacity={pop(f, pizzaAt)} cut={ramp(f, slicesAt, 14)} fill={taken} lift={taken} />
      <Text x={PIE.x} y={PIE.y + 200} anchor="center" size={40} color={C.muted} opacity={ramp(f, pizzaAt, 10)}>
        Pizza
      </Text>
      <Arrow size={140} style={{ position: "absolute", left: 890, top: Y - 42, opacity: ramp(f, writtenAt, 10) }} />
      <Fraction opacity={pop(f, writtenAt + 4)} />
      <Text x={FRAC.x} y={BOTTOM_Y + 120} anchor="center" size={40} color={C.muted} opacity={ramp(f, writtenAt + 10, 10)}>
        Three quarters
      </Text>
    </Stage>
  );
};

const StepCard: React.FC<{ n: number; y: number; label: string; opacity: number }> = ({ n, y, label, opacity }) => (
  <Card
    style={{
      position: "absolute",
      left: 160,
      top: y - 75,
      width: 800,
      height: 150,
      display: "flex",
      alignItems: "center",
      gap: 32,
      padding: "0 40px",
      opacity,
      transform: `translateX(${(1 - opacity) * -30}px)`,
    }}
  >
    <div
      style={{
        width: 80,
        height: 80,
        borderRadius: 40,
        background: C.accent,
        color: C.card,
        fontSize: 44,
        fontWeight: 700,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {n}
    </div>
    <div style={{ fontSize: 48, fontWeight: 600 }}>{label}</div>
  </Card>
);

const Steps: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const ofAt = phraseAt(text, "find a fraction of a number", voFrames);
  const divideAt = phraseAt(text, "divide the number", voFrames);
  const multiplyAt = phraseAt(text, "multiply the answer", voFrames);
  return (
    <Stage>
      <Text x={960} y={80} anchor="center" size={56} opacity={ramp(f, ofAt, 10)}>
        A fraction of a number
      </Text>
      <Fraction opacity={pop(f, ofAt)} hiBottom={ramp(f, divideAt, 8) * (1 - ramp(f, multiplyAt, 8))} hiTop={ramp(f, multiplyAt, 8)} />
      <StepCard n={1} y={TOP_Y} label="Divide by the bottom" opacity={pop(f, divideAt)} />
      <Pointer y={BOTTOM_Y} label="bottom" opacity={ramp(f, divideAt, 10) * (1 - ramp(f, multiplyAt, 8))} />
      <StepCard n={2} y={BOTTOM_Y} label="Multiply by the top" opacity={pop(f, multiplyAt)} />
      <Pointer y={TOP_Y} label="top" opacity={ramp(f, multiplyAt, 10)} />
    </Stage>
  );
};

const Example: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const findAt = phraseAt(text, "Find three quarters", voFrames);
  const divideAt = phraseAt(text, "Twelve divided by four", voFrames);
  const timesAt = phraseAt(text, "Three times three", voFrames);
  const soAt = phraseAt(text, "So three quarters", voFrames);
  const DOT = 64;
  const STEP = 90;
  const gap = 70 * ramp(f, divideAt, 14);
  const width = 11 * STEP + 3 * gap + DOT;
  const left = 960 - width / 2;
  return (
    <Stage>
      <Text x={960} y={80} anchor="center" size={56} opacity={ramp(f, findAt, 10)}>
        3/4 of 12
      </Text>
      {Array.from({ length: 12 }, (_, i) => {
        const g = Math.floor(i / 3);
        const on = g < 3 ? ramp(f, timesAt + g * 6, 10) : 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: left + i * STEP + g * gap,
              top: 380 - DOT / 2,
              width: DOT,
              height: DOT,
              borderRadius: DOT / 2,
              boxSizing: "border-box",
              border: `6px solid ${on > 0.5 ? C.accent : C.ink}`,
              background: on > 0.5 ? C.accent : C.card,
              opacity: pop(f, findAt + 4 + i * 2),
            }}
          />
        );
      })}
      <Text x={960} y={500} anchor="center" size={48} opacity={ramp(f, divideAt + 6, 10)}>
        12 ÷ 4 = 3
      </Text>
      <Text x={960} y={590} anchor="center" size={48} color={C.accent} opacity={ramp(f, timesAt + 6, 10)}>
        3 × 3 = 9
      </Text>
      <div style={{ position: "absolute", left: 960, top: 700, transform: `translateX(-50%) scale(${0.8 + 0.2 * pop(f, soAt)})`, opacity: ramp(f, soAt, 10) }}>
        <Chip bg={C.goodSoft} fg={C.good} style={{ fontSize: 52, padding: "14px 36px" }}>
          3/4 of 12 = 9
        </Chip>
      </div>
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [titleAt] = beats(text, voFrames);
  const cutsAt = phraseAt(text, "cuts the whole", voFrames);
  const countsAt = phraseAt(text, "counts the parts", voFrames);
  return (
    <Stage>
      <Text x={960} y={80} anchor="center" size={64} weight={700} opacity={ramp(f, titleAt, 12)}>
        How a fraction works
      </Text>
      <PieAt opacity={pop(f, titleAt + 6)} cut={ramp(f, cutsAt, 14)} fill={three(f, countsAt)} />
      <Fraction opacity={pop(f, titleAt + 12)} hiBottom={ramp(f, cutsAt, 8) * (1 - ramp(f, countsAt, 8))} hiTop={ramp(f, countsAt, 8)} />
      <Pointer y={BOTTOM_Y} label="cuts the whole" opacity={ramp(f, cutsAt, 10)} />
      <Pointer y={TOP_Y} label="counts the parts" opacity={ramp(f, countsAt, 10)} />
    </Stage>
  );
};

export const HowToCalculateFraction: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    scenes={{ hook: Hook, parts: Parts, pizza: Pizza, steps: Steps, example: Example, closing: Closing }}
  />
);
