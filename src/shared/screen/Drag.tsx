import React from "react";
import { lerp, pop, ramp } from "../theme";
import { Rect } from "./palette";
import { Screenshot } from "./Screenshot";

/** A piece of a screenshot: the part of `src` (drawn at `area`) that lies under `piece`, shown at `at`. */
const Cutout: React.FC<{ src: string; area: Rect; piece: Rect; at?: { x: number; y: number }; style?: React.CSSProperties }> = ({ src, area, piece, at = piece, style }) => (
  <div style={{ position: "absolute", left: at.x, top: at.y, width: piece.w, height: piece.h, overflow: "hidden", ...style }}>
    <Screenshot src={src} rect={{ x: area.x - piece.x, y: area.y - piece.y, w: area.w, h: area.h }} />
  </div>
);

/**
 * Drags something on a captured page. A screenshot is flat, so this fakes it
 * from two captures of the same page - `before` and `after` the move (capture
 * `after` with a `{ "drag": [from, to] }` action):
 *
 * - at `at` the element under `from` lifts out of the `before` picture, and the
 *   same spot in the `after` picture shows through behind it;
 * - it follows the mouse to `to` (its place in `after`) by `until`;
 * - from `until` it fades out - cross-fade the `after` screenshot in there.
 *
 * `area` is where the screenshots are drawn, and `from` / `to` come from
 * `placeCapture(...).mark(name)` - all in stage pixels, like Callout and
 * Cursor, so put it next to them (outside the Window). Move the Cursor from
 * the centre of `from` at `at` to the centre of `to` at `until`, with
 * `down={[[at, until]]}`, and the two move together:
 *
 *   <Browser f={f} img="board" next="moved" nextAt={drop} />
 *   <Drag f={f} area={AREA} before="screens/<id>/board.png" after="screens/<id>/moved.png"
 *     from={board.mark("card")} to={moved.mark("card")} at={press} until={drop} />
 *   <Cursor f={f} path={[{ at: 0, x: 900, y: 500 }, { at: press, ...board.markCenter("card") },
 *     { at: drop, ...moved.markCenter("card") }]} down={[[press, drop]]} />
 */
export const Drag: React.FC<{ f: number; area: Rect; before: string; after: string; from: Rect; to: Rect; at: number; until: number }> = ({
  f,
  area,
  before,
  after,
  from,
  to,
  at,
  until,
}) => {
  if (f < at) return null;
  const gone = 1 - ramp(f, until, 8);
  if (gone <= 0) return null;
  const t = ramp(f, at, until - at);
  const lift = pop(f, at) * (1 - ramp(f, until - 6, 6));
  // Centre to centre, so the cursor (moving between the marks' centres) keeps its grip.
  const x = lerp(from.x + from.w / 2, to.x + to.w / 2, t) - from.w / 2;
  const y = lerp(from.y + from.h / 2, to.y + to.h / 2, t) - from.h / 2;
  return (
    <div style={{ opacity: gone }}>
      <Cutout src={after} area={area} piece={from} />
      <Cutout
        src={before}
        area={area}
        piece={from}
        at={{ x, y }}
        style={{
          borderRadius: 8,
          transform: `scale(${1 + 0.04 * lift}) rotate(${2 * lift}deg)`,
          boxShadow: `0 ${4 + 14 * lift}px ${8 + 26 * lift}px rgba(0,0,0,${0.12 + 0.18 * lift})`,
        }}
      />
    </div>
  );
};
