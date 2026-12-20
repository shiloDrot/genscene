// The tools' own palette - the dashboard and the studio around the video (the
// videos themselves keep src/shared/colors.ts). After film lighting gels:
// daylight blue for action (buttons, links, the current step, the playhead,
// focus) and tungsten amber for attention (out of date, unsaved). Night blue
// frames the work: the header, the clip track, the output log.
// The fonts are in ./fonts.ts: import it only where the tools run, never in
// the render page (its CSS is part of every render-cache key).

export const UI = {
  night: "#0E1E33",
  nightRaised: "#17304F",
  nightLine: "#2A4468",
  nightInk: "#DCE6F2",
  nightMuted: "#8EA2BB",
  live: "#5FD39A",
  bg: "#EDF0F4",
  card: "#FFFFFF",
  ink: "#13213A",
  muted: "#5A6A80",
  line: "#D4DCE7",
  quiet: "#E7ECF2",
  accent: "#1D5FD1",
  accentDeep: "#164BA8",
  accentSoft: "#E2ECFB",
  amber: "#E9A23B",
  warn: "#8A5A0B",
  warnSoft: "#FCEFD8",
  good: "#1E7A4C",
  goodSoft: "#DFF2E7",
  bad: "#B83227",
  badSoft: "#FBE4E1",
  font: "'IBM Plex Sans', system-ui, sans-serif",
  /** Headings, step names, scene numbers - condensed, like the lettering on a slate. */
  display: "'IBM Plex Sans Condensed', 'IBM Plex Sans', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, Consolas, monospace",
};
