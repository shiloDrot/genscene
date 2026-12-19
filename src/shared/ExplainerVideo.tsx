import React from "react";
import { AbsoluteFill, Audio, Sequence, Series, staticFile, useCurrentFrame } from "../engine";
import { Caption } from "./Caption";
import { DraftScene } from "./DraftScene";
import { C, FPS, HEIGHT, isRtl, LEAD, ramp, STAGE_HEIGHT, TAIL } from "./theme";

export type SceneProps = { text: string; voFrames: number; frames: number };
// `caption`, when set, is what the subtitles show instead of `text` - for a
// word spelled out for the voice (e.g. voice "sequel" while the caption shows "SQL").
// `starts`, when set, is each sentence's measured start in the audio, in
// seconds - for a scene whose pauses throw the character-count estimate off.
// `say`, when set, is what the voice reads instead of `text` (Hebrew: a word
// respelled, or its sounds in [[IPA]], to fix a misreading); captions,
// beats and phraseAt() still use `text`.
// `lang` is the video's language ("en" when missing; "he" = Hebrew): it picks
// the voice in `npm run voice` and, for Hebrew, makes the video right to left.
// `voice` / `speed`, when set, are the voice and speed (0.5-2) this scene is
// read with, instead of the video's default (`npm run voice -- --voice --speed`).
// `hold`, when set, keeps the scene's picture on screen for that many seconds
// after the voice ends, in silence - e.g. the closing card under a YouTube end
// screen (its elements sit over the last 5-20 s of the video).
// `captions: false` leaves out the subtitles (and the empty band they leave
// at the bottom: the picture moves down to the middle of the frame).
export type VoiceoverScript = {
  id: string;
  title?: string;
  /** Where the dashboard and the studio list it ("Series/Part"); not shown in the video. */
  folder?: string;
  lang?: string;
  captions?: boolean;
  scenes: { key: string; text: string; caption?: string; say?: string; starts?: number[]; hold?: number; voice?: string; speed?: number }[];
};
/** A scene's measured sentence starts as scene frames, or undefined to estimate. */
export const sentenceFrames = (starts?: number[]) => starts?.map((t) => LEAD + Math.round(t * FPS));
export type Durations = Record<string, number>;

/**
 * A scene's length. A scene not voiced yet (new, or just added to
 * voiceover.json) gets an estimate from its text - about 15 characters a
 * second - so the studio still plays it; `npm run voice` makes it exact.
 */
export const sceneFrames = (seconds: number | undefined, text = "", hold = 0) => {
  const voFrames = Math.ceil((seconds ?? Math.max(2, text.length / 15)) * FPS);
  return { voFrames, frames: LEAD + voFrames + TAIL + Math.round(hold * FPS) };
};

/** Where each scene starts, labelled by its key - the studio shows these under the scrub bar. */
export const sceneMarkers = (script: VoiceoverScript, durations: Durations) => {
  let frame = 0;
  return script.scenes.map(({ key, text, hold }) => {
    const m = { frame, label: key };
    frame += sceneFrames(durations[key], text, hold).frames;
    return m;
  });
};

export const totalFrames = (script: VoiceoverScript, durations: Durations) =>
  script.scenes.reduce((n, s) => n + sceneFrames(durations[s.key], s.text, s.hold).frames, 0);

const Fade: React.FC<{ frames: number; fadeIn?: boolean; fadeOut?: boolean; children: React.ReactNode }> = ({ frames, fadeIn = true, fadeOut = true, children }) => {
  const frame = useCurrentFrame();
  const opacity = Math.min(fadeIn ? ramp(frame, 0, 8) : 1, fadeOut ? 1 - ramp(frame, frames - 8, 8) : 1);
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

/**
 * Plays each scene for its voiceover's length, with its audio and caption.
 * `fade={false}` cuts between scenes instead (the walkthrough keeps one
 * session screen on stage across them); `joined` lists scenes that continue
 * the previous one's picture, so neither fades at that boundary (no blink
 * of the same screen); `muted` drops the voiceover, for a
 * video shown inside another one; `captions={false}` leaves out the subtitles
 * (default: the script's `captions`, on unless it is false) and moves the
 * picture down by half the caption band, so it sits in the middle of the frame.
 * A scene key with no entry in `scenes` shows its words (DraftScene) until
 * it gets a picture.
 */
export const ExplainerVideo: React.FC<{
  script: VoiceoverScript;
  durations: Durations;
  scenes: Partial<Record<string, React.FC<SceneProps>>>;
  fade?: boolean;
  joined?: string[];
  muted?: boolean;
  captions?: boolean;
}> = ({ script, durations, scenes, fade = true, joined = [], muted = false, captions = script.captions !== false }) => (
  // dir/lang reach every scene: in a Hebrew video, text and flex rows run right
  // to left (absolute left/top positions don't flip - see docs/style-guide.md).
  <AbsoluteFill style={{ backgroundColor: C.bg }} dir={isRtl(script.lang) ? "rtl" : "ltr"} lang={script.lang ?? "en"}>
    <AbsoluteFill style={{ transform: captions ? undefined : `translateY(${(HEIGHT - STAGE_HEIGHT) / 2}px)` }}>
    <Series>
      {script.scenes.map(({ key, text, caption, starts, hold }, i) => {
        const { voFrames, frames } = sceneFrames(durations[key], text, hold);
        const Scene = scenes[key] ?? ((p: SceneProps) => <DraftScene {...p} name={key} />);
        return (
          <Series.Sequence key={key} durationInFrames={frames} name={key}>
            {fade ? (
              <Fade frames={frames} fadeIn={!joined.includes(key)} fadeOut={!joined.includes(script.scenes[i + 1]?.key)}>
                <Scene text={text} voFrames={voFrames} frames={frames} />
              </Fade>
            ) : (
              <Scene text={text} voFrames={voFrames} frames={frames} />
            )}
            {captions && <Caption text={caption ?? text} voFrames={voFrames} starts={sentenceFrames(starts)} />}
            {!muted && durations[key] !== undefined && (
              <Sequence from={LEAD}>
                <Audio src={staticFile(`vo/${script.id}/${key}.wav`)} />
              </Sequence>
            )}
          </Series.Sequence>
        );
      })}
    </Series>
    </AbsoluteFill>
  </AbsoluteFill>
);
