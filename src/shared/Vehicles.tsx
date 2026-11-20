import React from "react";
import { C } from "./theme";

type Props = { width: number; style?: React.CSSProperties; wheelSpin?: number };

const Wheel: React.FC<{ cx: number; cy: number; r: number; spin: number }> = ({ cx, cy, r, spin }) => (
  <g transform={`rotate(${spin} ${cx} ${cy})`}>
    <circle cx={cx} cy={cy} r={r} fill={C.ink} />
    <circle cx={cx} cy={cy} r={r * 0.45} fill={C.line} />
    <rect x={cx - 1.5} y={cy - r * 0.45} width={3} height={r * 0.9} fill={C.ink} />
  </g>
);

/** Side view, facing right. */
export const Car: React.FC<Props> = ({ width, style, wheelSpin = 0 }) => (
  <svg data-icon="Car" width={width} viewBox="0 0 220 110" style={style}>
    <path d="M20 78 L20 58 Q22 50 34 48 L62 44 L88 22 Q94 18 104 18 L150 18 Q160 18 166 26 L184 46 L200 50 Q210 53 210 64 L210 78 Z" fill={C.accent} />
    <path d="M96 28 L120 28 L120 46 L76 46 Z" fill={C.bg} opacity={0.9} />
    <path d="M128 28 L150 28 Q156 28 160 34 L170 46 L128 46 Z" fill={C.bg} opacity={0.9} />
    <rect x={196} y={56} width={10} height={6} rx={2} fill={C.bg} />
    <Wheel cx={60} cy={80} r={18} spin={wheelSpin} />
    <Wheel cx={168} cy={80} r={18} spin={wheelSpin} />
  </svg>
);

export const Motorcycle: React.FC<Props> = ({ width, style, wheelSpin = 0 }) => (
  <svg data-icon="Motorcycle" width={width} viewBox="0 0 220 110" style={style}>
    <path d="M58 76 L96 48 L140 48 L166 76" stroke={C.ink} strokeWidth={7} fill="none" strokeLinejoin="round" />
    <path d="M90 40 L132 40 Q140 40 140 48 L96 48 Z" fill={C.accent} />
    <path d="M140 48 L158 30 L172 30" stroke={C.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
    <rect x={104} y={50} width={30} height={18} rx={4} fill={C.accent} />
    <Wheel cx={56} cy={80} r={22} spin={wheelSpin} />
    <Wheel cx={168} cy={80} r={22} spin={wheelSpin} />
  </svg>
);

export const Truck: React.FC<Props> = ({ width, style, wheelSpin = 0 }) => (
  <svg data-icon="Truck" width={width} viewBox="0 0 300 120" style={style}>
    <rect x={10} y={14} width={190} height={74} rx={6} fill={C.ink} />
    <path d="M206 34 L250 34 Q258 34 262 42 L282 66 Q286 70 286 76 L286 88 L206 88 Z" fill={C.accent} />
    <path d="M220 42 L248 42 L264 64 L220 64 Z" fill={C.bg} opacity={0.9} />
    <Wheel cx={52} cy={92} r={17} spin={wheelSpin} />
    <Wheel cx={92} cy={92} r={17} spin={wheelSpin} />
    <Wheel cx={250} cy={92} r={17} spin={wheelSpin} />
  </svg>
);
