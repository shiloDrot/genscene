import React from "react";
import { useCurrentFrame } from "../engine";
import { ClosingCard } from "../shared/ClosingCard";
import { ExplainerVideo, SceneProps } from "../shared/ExplainerVideo";
import { Callout, Camera, CaptureMeta, contentRect, Cursor, placeCapture, Rect, Screenshot, Window } from "../shared/screen";
import { beats, phraseAt, pop, ramp } from "../shared/theme";
import { Stage, TaskBanner } from "../shared/ui";
import durations from "./durations.json";
import script from "./voiceover.json";
// Written by `npm run capture -- site-tour` from captures.json: the
// screenshots' sizes and where each marked element is on the page.
import addedMeta from "../../public/screens/site-tour/added.json";
import boardMeta from "../../public/screens/site-tour/board.json";
import searchedMeta from "../../public/screens/site-tour/searched.json";

// The browser window, the same in every scene after the opening one, so
// the cuts between scenes feel like one continuous screen.
const WIN: Rect = { x: 240, y: 40, w: 1440, h: 822 };
const AREA = contentRect(WIN);
const board = placeCapture(boardMeta as CaptureMeta, AREA);
const searched = placeCapture(searchedMeta as CaptureMeta, AREA);
const added = placeCapture(addedMeta as CaptureMeta, AREA);
const URL_TEXT = "taskboard.example/board";

/** The browser showing one capture, cross-fading to `next` from frame `nextAt`. */
const Browser: React.FC<{ f: number; rect?: Rect; img: string; next?: string; nextAt?: number; opacity?: number }> = ({
  f,
  rect = WIN,
  img,
  next,
  nextAt = Infinity,
  opacity = 1,
}) => {
  const area = contentRect(rect);
  const inner = { x: 0, y: 0, w: area.w, h: area.h };
  return (
    <Window rect={rect} url={URL_TEXT} theme="light" opacity={opacity}>
      <Screenshot src={`screens/site-tour/${img}.png`} rect={inner} />
      {next && <Screenshot src={`screens/site-tour/${next}.png`} rect={inner} style={{ opacity: ramp(f, nextAt, 8) }} />}
    </Window>
  );
};

// ---------------------------------------------------------------- scenes

const Hook: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const [titleAt, b1] = beats(text, voFrames);
  const s = pop(f, b1 - 8);
  // Smaller here, to leave room for the banner; full size from the next scene.
  const small: Rect = { x: 400, y: 170 + (1 - s) * 40, w: 1120, h: 1120 * (WIN.h / WIN.w) };
  return (
    <Stage>
      <TaskBanner frame={f} at={titleAt} label="Tour">
        A task board
      </TaskBanner>
      <Browser f={f} rect={small} img="board" opacity={s} />
    </Stage>
  );
};

const Columns: React.FC<SceneProps> = ({ text, voFrames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  return (
    <Stage>
      <Browser f={f} img="board" />
      <Callout f={f} at={P("To do")} until={P("in progress")} rect={board.mark("todo")} label="To do" side="below" />
      <Callout f={f} at={P("in progress")} until={P("and done")} rect={board.mark("doing")} label="In progress" side="below" />
      <Callout f={f} at={P("and done")} rect={board.mark("done")} label="Done" side="below" />
    </Stage>
  );
};

const Search: React.FC<SceneProps> = ({ text, voFrames, frames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  const box = board.mark("search");
  const click = P("type in");
  const results = P("Only the matching");
  return (
    <Stage>
      <Camera f={f} shots={[{ at: P("search box") - 10, rect: box, margin: 220 }, { at: results }]}>
        <Browser f={f} img="board" next="searched" nextAt={click + 14} />
        <Callout f={f} at={P("search box")} until={results} rect={searched.mark("search")} />
        <Cursor f={f} path={[{ at: 10, x: 1200, y: 500 }, { at: click - 4, ...board.markCenter("search") }]} clicks={[click]} />
        <Callout f={f} at={results + 16} until={frames} rect={board.mark("todo")} label="Only matches stay" side="above" />
      </Camera>
    </Stage>
  );
};

const Add: React.FC<SceneProps> = ({ text, voFrames, frames }) => {
  const f = useCurrentFrame();
  const P = (p: string) => phraseAt(text, p, voFrames);
  const click = P("New task") + 6;
  const appears = P("The new card");
  return (
    <Stage>
      <Browser f={f} img="board" next="added" nextAt={click + 6} />
      <Callout f={f} at={P("click")} until={click + 10} rect={board.mark("newButton")} label="New task" side="below" />
      <Cursor f={f} path={[{ at: 6, x: 1300, y: 600 }, { at: click - 4, ...board.markCenter("newButton") }]} clicks={[click]} />
      <Callout f={f} at={appears} until={frames} rect={added.mark("newCard")} label="Your new card" side="right" />
    </Stage>
  );
};

const Closing: React.FC<SceneProps> = () => <ClosingCard title="That's the board" subtitle="Capture your own site with npm run capture" />;

export const SiteTour: React.FC = () => (
  <ExplainerVideo
    script={script}
    durations={durations}
    // The browser stays put from "columns" on: cut, don't fade, between those scenes.
    joined={["search", "add"]}
    scenes={{ hook: Hook, columns: Columns, search: Search, add: Add, closing: Closing }}
  />
);
