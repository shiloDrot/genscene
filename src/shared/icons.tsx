import React from "react";
import { C, fontFamily } from "./theme";

type P = { size: number; color?: string; style?: React.CSSProperties };

export const Envelope: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Envelope" width={size} viewBox="0 0 100 72" style={style}>
    <rect x={3} y={3} width={94} height={66} rx={8} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M8 10 L50 42 L92 10" stroke={color} strokeWidth={6} fill="none" strokeLinejoin="round" />
  </svg>
);

export const ChatBubble: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="ChatBubble" width={size} viewBox="0 0 100 86" style={style}>
    <path d="M12 4 H88 Q96 4 96 12 V56 Q96 64 88 64 H40 L18 82 L22 64 H12 Q4 64 4 56 V12 Q4 4 12 4 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <path d="M24 26 H76 M24 42 H60" stroke={color} strokeWidth={6} strokeLinecap="round" />
  </svg>
);

export const Phone: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Phone" width={size * 0.62} viewBox="0 0 62 100" style={style}>
    <rect x={3} y={3} width={56} height={94} rx={10} fill={C.card} stroke={color} strokeWidth={6} />
    <rect x={12} y={16} width={38} height={22} rx={4} fill={color} />
    <circle cx={31} cy={82} r={5} fill={color} />
  </svg>
);

export const Bell: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Bell" width={size} viewBox="0 0 100 100" style={style}>
    <path d="M50 10 Q76 10 78 40 L80 64 L90 76 H10 L20 64 L22 40 Q24 10 50 10 Z" fill={color} />
    <circle cx={50} cy={86} r={9} fill={color} />
  </svg>
);

export const ListIcon: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="ListIcon" width={size} viewBox="0 0 100 100" style={style}>
    {[20, 45, 70].map((y) => (
      <React.Fragment key={y}>
        <circle cx={16} cy={y} r={7} fill={color} />
        <rect x={32} y={y - 5} width={60} height={10} rx={5} fill={color} />
      </React.Fragment>
    ))}
  </svg>
);

export const GridIcon: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="GridIcon" width={size} viewBox="0 0 100 100" style={style}>
    {[8, 54].map((x) => [8, 54].map((y) => <rect key={`${x}${y}`} x={x} y={y} width={38} height={38} rx={8} fill={color} />))}
  </svg>
);

export const Thermometer: React.FC<P> = ({ size, color = C.bad, style }) => (
  <svg data-icon="Thermometer" width={size * 0.5} viewBox="0 0 50 100" style={style}>
    <rect x={15} y={4} width={20} height={64} rx={10} fill={C.card} stroke={C.ink} strokeWidth={5} />
    <circle cx={25} cy={78} r={17} fill={color} stroke={C.ink} strokeWidth={5} />
    <rect x={21} y={30} width={8} height={44} rx={4} fill={color} />
  </svg>
);

export const Person: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Person" width={size * 0.7} viewBox="0 0 70 100" style={style}>
    <circle cx={35} cy={22} r={17} fill={color} />
    <path d="M6 96 Q6 46 35 46 Q64 46 64 96 Z" fill={color} />
  </svg>
);

/** `open` swings the door (0 shut - 1 open); `locked` hangs a padlock on the shut door. */
export const Door: React.FC<P & { open?: number; locked?: boolean }> = ({ size, color = C.ink, style, open = 0, locked = false }) => (
  <svg data-icon="Door" width={size * 0.7} viewBox="0 0 70 100" style={style}>
    <rect x={4} y={4} width={62} height={92} rx={4} fill={C.line} stroke={color} strokeWidth={5} />
    <path d={`M8 8 L${8 + 54 * (1 - open * 0.55)} ${8 + open * 8} L${8 + 54 * (1 - open * 0.55)} ${92 - open * 8} L8 92 Z`} fill={C.card} stroke={color} strokeWidth={5} strokeLinejoin="round" />
    <circle cx={8 + 54 * (1 - open * 0.55) - 10} cy={52} r={4} fill={color} />
    {locked && (
      <g>
        <path d="M27 50 V42 Q27 32 35 32 Q43 32 43 42 V50" stroke={C.accent} strokeWidth={4} fill="none" />
        <rect x={22} y={48} width={26} height={22} rx={4} fill={C.accent} />
        <circle cx={35} cy={58} r={3} fill={C.card} />
      </g>
    )}
  </svg>
);

export const Padlock: React.FC<P & { weight?: number }> = ({ size, color = C.ink, style, weight = 1 }) => (
  <svg data-icon="Padlock" width={size} viewBox="0 0 80 100" style={style}>
    <path d="M20 46 V30 Q20 8 40 8 Q60 8 60 30 V46" stroke={color} strokeWidth={4 + weight * 3} fill="none" />
    <rect x={8} y={44} width={64} height={50} rx={10} fill={color} opacity={0.25 + weight * 0.25} />
    <circle cx={40} cy={66} r={7} fill={C.card} />
  </svg>
);

export const Doc: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Doc" width={size * 0.8} viewBox="0 0 80 100" style={style}>
    <path d="M6 4 H52 L74 26 V96 H6 Z" fill={C.card} stroke={color} strokeWidth={5} strokeLinejoin="round" />
    <path d="M52 4 V26 H74" stroke={color} strokeWidth={5} fill="none" strokeLinejoin="round" />
    <path d="M18 46 H62 M18 62 H62 M18 78 H46" stroke={color} strokeWidth={5} strokeLinecap="round" />
  </svg>
);

export const Cloud: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Cloud" width={size} viewBox="0 0 120 80" style={style}>
    <path d="M30 74 Q6 74 6 52 Q6 32 28 30 Q32 6 58 6 Q84 6 90 28 Q114 28 114 52 Q114 74 90 74 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
  </svg>
);

export const Server: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Server" width={size} viewBox="0 0 100 100" style={style}>
    {[6, 38, 70].map((y) => (
      <React.Fragment key={y}>
        <rect x={6} y={y} width={88} height={26} rx={6} fill={C.card} stroke={color} strokeWidth={5} />
        <circle cx={80} cy={y + 13} r={4} fill={C.good} />
      </React.Fragment>
    ))}
  </svg>
);

export const BusIcon: React.FC<P & { label?: string }> = ({ size, color = C.accent, style, label }) => (
  <svg data-icon="BusIcon" width={size} viewBox="0 0 80 56" style={style}>
    <rect x={2} y={2} width={76} height={44} rx={10} fill={color} />
    <rect x={10} y={10} width={18} height={14} rx={3} fill={C.bg} opacity={0.9} />
    <rect x={32} y={10} width={18} height={14} rx={3} fill={C.bg} opacity={0.9} />
    <rect x={54} y={10} width={16} height={14} rx={3} fill={C.bg} opacity={0.9} />
    <circle cx={20} cy={48} r={7} fill={C.ink} />
    <circle cx={60} cy={48} r={7} fill={C.ink} />
    {label && (
      <text x={40} y={40} textAnchor="middle" fontSize={13} fontWeight={700} fill={C.bg} fontFamily={fontFamily}>
        {label}
      </text>
    )}
  </svg>
);

// ---------------------------------------------------------------- general-purpose
// Same rules as above: one colour plus white fill, ~6px strokes, rounded joins.

export const Database: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Database" width={size * 0.8} viewBox="0 0 80 100" style={style}>
    <path d="M6 18 V82 Q6 94 40 94 Q74 94 74 82 V18" fill={C.card} stroke={color} strokeWidth={6} />
    <ellipse cx={40} cy={18} rx={34} ry={12} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M6 40 Q6 52 40 52 Q74 52 74 40 M6 62 Q6 74 40 74 Q74 74 74 62" fill="none" stroke={color} strokeWidth={6} />
  </svg>
);

/** Object storage: an open bucket of files. */
export const Bucket: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Bucket" width={size} viewBox="0 0 100 100" style={style}>
    <rect x={26} y={8} width={22} height={28} rx={3} fill={C.accentSoft} stroke={C.accent} strokeWidth={5} />
    <rect x={52} y={14} width={22} height={22} rx={3} fill={C.accentSoft} stroke={C.accent} strokeWidth={5} />
    <path d="M10 34 L20 92 H80 L90 34" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <ellipse cx={50} cy={34} rx={40} ry={9} fill="none" stroke={color} strokeWidth={6} />
  </svg>
);

/** A network router: a round box with arrows both ways. */
export const Router: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Router" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={50} cy={50} r={44} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M24 50 H76 M65 38 L77 50 L65 62 M35 38 L23 50 L35 62" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Globe: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Globe" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={50} cy={50} r={44} fill={C.card} stroke={color} strokeWidth={6} />
    <ellipse cx={50} cy={50} rx={18} ry={44} fill="none" stroke={color} strokeWidth={5} />
    <path d="M8 50 H92 M16 28 H84 M16 72 H84" stroke={color} strokeWidth={5} />
  </svg>
);

/** `hours` turns the hour hand (0-12) - animate it to show time passing. */
export const Clock: React.FC<P & { hours?: number }> = ({ size, color = C.ink, style, hours = 2 }) => (
  <svg data-icon="Clock" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={50} cy={50} r={44} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M50 22 V50" stroke={color} strokeWidth={6} strokeLinecap="round" transform={"rotate(" + hours * 30 + " 50 50)"} />
    <path d="M50 50 L70 50" stroke={C.accent} strokeWidth={6} strokeLinecap="round" />
    <circle cx={50} cy={50} r={5} fill={color} />
  </svg>
);

export const Folder: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Folder" width={size} viewBox="0 0 100 84" style={style}>
    <path d="M6 14 Q6 6 14 6 H38 L46 16 H86 Q94 16 94 24 V70 Q94 78 86 78 H14 Q6 78 6 70 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <path d="M6 30 H94" stroke={color} strokeWidth={6} />
  </svg>
);

/** `turn` rotates it, in degrees - animate it to show work happening. */
export const Gear: React.FC<P & { turn?: number }> = ({ size, color = C.ink, style, turn = 0 }) => (
  <svg data-icon="Gear" width={size} viewBox="0 0 100 100" style={style}>
    <g transform={"rotate(" + turn + " 50 50)"}>
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={43} y={4} width={14} height={20} rx={3} fill={color} transform={"rotate(" + i * 45 + " 50 50)"} />
      ))}
      <circle cx={50} cy={50} r={30} fill={C.card} stroke={color} strokeWidth={8} />
      <circle cx={50} cy={50} r={11} fill={color} />
    </g>
  </svg>
);

export const Lightbulb: React.FC<P & { on?: boolean }> = ({ size, color = C.accent, style, on = true }) => (
  <svg data-icon="Lightbulb" width={size * 0.75} viewBox="0 0 75 100" style={style}>
    <path d="M37 6 Q68 6 68 38 Q68 54 54 66 V74 H20 V66 Q6 54 6 38 Q6 6 37 6 Z" fill={on ? C.accentSoft : C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <path d="M22 84 H52 M27 94 H47" stroke={color} strokeWidth={6} strokeLinecap="round" />
  </svg>
);

export const Search: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Search" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={42} cy={42} r={30} fill={C.card} stroke={color} strokeWidth={8} />
    <path d="M64 64 L92 92" stroke={color} strokeWidth={12} strokeLinecap="round" />
  </svg>
);

export const Key: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Key" width={size} viewBox="0 0 100 60" style={style}>
    <circle cx={24} cy={30} r={18} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M42 30 H94 M80 30 V46 M66 30 V42" stroke={color} strokeWidth={6} strokeLinecap="round" />
  </svg>
);

export const Warning: React.FC<P> = ({ size, color = C.bad, style }) => (
  <svg data-icon="Warning" width={size} viewBox="0 0 100 90" style={style}>
    <path d="M50 6 L94 84 H6 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <path d="M50 34 V58" stroke={color} strokeWidth={8} strokeLinecap="round" />
    <circle cx={50} cy={71} r={5} fill={color} />
  </svg>
);

export const CheckCircle: React.FC<P> = ({ size, color = C.good, style }) => (
  <svg data-icon="CheckCircle" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={50} cy={50} r={44} fill={color} />
    <path d="M30 52 L44 66 L72 36" fill="none" stroke={C.card} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CrossCircle: React.FC<P> = ({ size, color = C.bad, style }) => (
  <svg data-icon="CrossCircle" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={50} cy={50} r={44} fill={color} />
    <path d="M34 34 L66 66 M66 34 L34 66" stroke={C.card} strokeWidth={9} strokeLinecap="round" />
  </svg>
);

export const Laptop: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Laptop" width={size} viewBox="0 0 120 80" style={style}>
    <rect x={18} y={6} width={84} height={54} rx={6} fill={C.card} stroke={color} strokeWidth={6} />
    <rect x={28} y={16} width={64} height={34} rx={2} fill={C.accentSoft} />
    <path d="M4 70 H116 L110 76 H10 Z" fill={color} />
  </svg>
);

export const CodeIcon: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="CodeIcon" width={size} viewBox="0 0 100 80" style={style}>
    <path d="M30 14 L6 40 L30 66 M70 14 L94 40 L70 66 M58 8 L42 72" fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** `values` (0-1) set the bar heights - animate them to grow a chart. */
export const BarChart: React.FC<P & { values?: number[] }> = ({ size, color = C.accent, style, values = [0.4, 0.7, 0.55, 0.9] }) => (
  <svg data-icon="BarChart" width={size} viewBox="0 0 100 100" style={style}>
    <path d="M8 6 V92 H96" fill="none" stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
    {values.map((v, i) => (
      <rect key={i} x={20 + i * 19} y={86 - v * 76} width={13} height={v * 76} rx={3} fill={color} />
    ))}
  </svg>
);

export const People: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="People" width={size} viewBox="0 0 120 100" style={style}>
    <circle cx={82} cy={26} r={15} fill={C.accentSoft} />
    <path d="M56 94 Q56 50 82 50 Q108 50 108 94 Z" fill={C.accentSoft} />
    <circle cx={44} cy={24} r={17} fill={color} />
    <path d="M14 96 Q14 48 44 48 Q74 48 74 96 Z" fill={color} />
  </svg>
);

export const Star: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Star" width={size} viewBox="0 0 100 96" style={style}>
    <path d="M50 6 L62 36 L94 38 L69 59 L78 90 L50 72 L22 90 L31 59 L6 38 L38 36 Z" fill={color} strokeLinejoin="round" />
  </svg>
);

export const Calendar: React.FC<P & { day?: string }> = ({ size, color = C.ink, style, day = "12" }) => (
  <svg data-icon="Calendar" width={size} viewBox="0 0 100 100" style={style}>
    <rect x={6} y={14} width={88} height={80} rx={10} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M6 36 H94" stroke={color} strokeWidth={6} />
    <path d="M28 6 V22 M72 6 V22" stroke={color} strokeWidth={6} strokeLinecap="round" />
    <text x={50} y={80} textAnchor="middle" fontSize={34} fontWeight={700} fill={C.accent} fontFamily={fontFamily}>
      {day}
    </text>
  </svg>
);

export const Coin: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Coin" width={size} viewBox="0 0 100 100" style={style}>
    <circle cx={50} cy={50} r={44} fill={C.card} stroke={color} strokeWidth={6} />
    <text x={50} y={66} textAnchor="middle" fontSize={46} fontWeight={700} fill={color} fontFamily={fontFamily}>
      $
    </text>
  </svg>
);

export const TerminalIcon: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="TerminalIcon" width={size} viewBox="0 0 100 80" style={style}>
    <rect x={4} y={4} width={92} height={72} rx={8} fill={color} />
    <path d="M18 26 L32 38 L18 50 M40 54 H62" fill="none" stroke={C.card} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** `angle` in degrees, 0 = pointing right. */
export const Arrow: React.FC<P & { angle?: number }> = ({ size, color = C.accent, style, angle = 0 }) => (
  <svg data-icon="Arrow" width={size} viewBox="0 0 100 60" style={{ transform: "rotate(" + angle + "deg)", ...style }}>
    <path d="M6 30 H84 M62 10 L88 30 L62 50" fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * A circle cut into `n` equal slices, clockwise from the top. `cut` (0-1)
 * fades in the cut lines; `fill[i]` (0-1) colours slice i; `lift[i]` (0-1)
 * pulls slice i out from the centre.
 */
export const Pie: React.FC<P & { n?: number; cut?: number; fill?: number[]; lift?: number[] }> = ({
  size,
  color = C.accent,
  style,
  n = 4,
  cut = 1,
  fill = [1, 1, 1],
  lift = [],
}) => {
  const r = 44;
  const pt = (deg: number) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)];
  return (
    <svg data-icon="Pie" width={size} viewBox="-10 -10 120 120" style={style}>
      {Array.from({ length: n }, (_, i) => {
        const a0 = -90 + (360 / n) * i;
        const a1 = a0 + 360 / n;
        const mid = ((a0 + a1) / 2) * (Math.PI / 180);
        const d = 8 * (lift[i] ?? 0);
        const [x0, y0] = pt(a0);
        const [x1, y1] = pt(a1);
        const large = 360 / n > 180 ? 1 : 0;
        const arc = n === 1 ? `M50 6 A44 44 0 1 1 49.99 6` : `M${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
        return (
          <g key={i} transform={`translate(${d * Math.cos(mid)} ${d * Math.sin(mid)})`}>
            <path d={n === 1 ? arc : `M50 50 L${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`} fill={C.card} />
            <path d={n === 1 ? arc : `M50 50 L${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`} fill={color} opacity={fill[i] ?? 0} />
            <path d={arc} fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
            {n > 1 && <path d={`M${x0} ${y0} L50 50 L${x1} ${y1}`} fill="none" stroke={C.ink} strokeWidth={4} strokeLinejoin="round" opacity={cut} />}
          </g>
        );
      })}
    </svg>
  );
};

export const VideoCam: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="VideoCam" width={size} viewBox="0 0 120 80" style={style}>
    <rect x={4} y={12} width={78} height={56} rx={10} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M82 32 L114 14 V66 L82 48 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
  </svg>
);

export const Gamepad: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Gamepad" width={size} viewBox="0 0 120 80" style={style}>
    <path d="M30 8 H90 Q114 8 116 44 Q118 76 98 74 Q86 72 78 56 H42 Q34 72 22 74 Q2 76 4 44 Q6 8 30 8 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <path d="M30 26 V46 M20 36 H40" stroke={color} strokeWidth={6} strokeLinecap="round" />
    <circle cx={86} cy={30} r={5} fill={C.accent} />
    <circle cx={96} cy={42} r={5} fill={C.accent} />
  </svg>
);

export const Mic: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Mic" width={size * 0.7} viewBox="0 0 70 100" style={style}>
    <rect x={20} y={4} width={30} height={56} rx={15} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M8 44 Q8 74 35 74 Q62 74 62 44 M35 74 V94 M20 94 H50" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" />
  </svg>
);

/** `closed` draws a line through it (nobody can see). */
export const Eye: React.FC<P & { closed?: boolean }> = ({ size, color = C.ink, style, closed = false }) => (
  <svg data-icon="Eye" width={size} viewBox="0 0 120 80" style={style}>
    <path d="M6 40 Q60 -14 114 40 Q60 94 6 40 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <circle cx={60} cy={40} r={15} fill={color} />
    {closed && <path d="M18 72 L102 8" stroke={C.bad} strokeWidth={8} strokeLinecap="round" />}
  </svg>
);

/** A certificate: a page with a seal. */
export const Certificate: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Certificate" width={size} viewBox="0 0 120 90" style={style}>
    <rect x={4} y={4} width={112} height={72} rx={8} fill={C.card} stroke={color} strokeWidth={6} />
    <path d="M20 24 H74 M20 40 H64 M20 56 H50" stroke={color} strokeWidth={6} strokeLinecap="round" />
    <path d="M86 58 L80 86 L92 78 L104 86 L98 58" fill={C.accent} />
    <circle cx={92} cy={48} r={16} fill={C.accentSoft} stroke={C.accent} strokeWidth={6} />
  </svg>
);

/** A fingerprint (a hash of some data). */
export const Fingerprint: React.FC<P> = ({ size, color = C.accent, style }) => (
  <svg data-icon="Fingerprint" width={size * 0.8} viewBox="0 0 80 100" style={style}>
    {[10, 20, 30].map((r) => (
      <path key={r} d={`M${40 - r} ${60} Q${40 - r} ${50 - r * 1.6} 40 ${50 - r * 1.6} Q${40 + r} ${50 - r * 1.6} ${40 + r} ${60} V${70 + r / 3}`} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" />
    ))}
    <path d="M40 46 V92" stroke={color} strokeWidth={6} strokeLinecap="round" />
  </svg>
);

/** A pen, for signing. */
export const Pen: React.FC<P> = ({ size, color = C.ink, style }) => (
  <svg data-icon="Pen" width={size} viewBox="0 0 100 100" style={style}>
    <path d="M70 8 L92 30 L36 86 L10 92 L16 66 Z" fill={C.card} stroke={color} strokeWidth={6} strokeLinejoin="round" />
    <path d="M60 18 L82 40 M16 66 L36 86" stroke={color} strokeWidth={6} />
  </svg>
);
