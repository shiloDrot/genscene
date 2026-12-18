# Visual style

The look is deliberately quiet: flat shapes, lots of whitespace, one accent
colour, smooth motion. It reads at small sizes, ages well, and keeps
attention on the idea instead of the effects.

## Frame

- 16:9, 1920x1080, 30 fps (`WIDTH`, `HEIGHT`, `FPS` in `theme.ts`).
- The top 900 px are the stage (`STAGE_HEIGHT`); the bottom 180 px are
  reserved for burned-in captions. Keep everything on the stage.
- Must still read when embedded ~640 px wide: nothing below ~28 px font
  size, no thin lines.

## Colour

Defined once in `C` in `src/shared/colors.ts` (import it from `theme.ts`). Use only these:

| Token | Hex | Use |
|---|---|---|
| `bg` | #F7F7F5 | background |
| `ink` | #1F2328 | text, outlines |
| `muted` | #8B9096 | labels, secondary text |
| `line` | #D9DADC | borders, empty states |
| `card` | #FFFFFF | panels |
| `accent` / `accentSoft` | #4F46E5 / #E0DEFB | "the thing to look at" |
| `good` / `goodSoft` | #16A34A / #DCF2E3 | correct, allowed, success |
| `bad` / `badSoft` | #DC2626 / #FBE1E1 | wrong, alarm, failure |
| `CALLOUT` (screen/palette.ts) | #FACC15 | callouts and clicks on screens only |

Drawn app screens have their own palette (`SCREEN.dark` / `SCREEN.light` in
`src/shared/screen/palette.ts`) so they look like real apps; everything
around them stays on the video palette.

To re-brand every video, change the values in `theme.ts` - not in scenes.
Never use red and green for anything other than bad and good.

## Type

- One sans-serif (Inter, loaded in `theme.ts`), weights 400 / 600 / 700.
  Hebrew letters fall back to Heebo, same weights.
- Hebrew videos are right to left: lay rows out with flex (they flip) and
  point "forward" arrows left; `Text anchor="right"` for labels that hang
  from `x`. See [hebrew.md](hebrew.md).
- On-screen text: at most ~6 words per label, large, high contrast.
- The narrator carries the detail; on-screen text is a headline, not a
  transcript.

## Motion

- Ease-in-out, 300-500 ms (`ramp(frame, start, 10-15)` at 30 fps).
- Entrances with `pop` (a damped spring - no bounce).
- Stagger related items by 4-6 frames.
- Every movement starts on a spoken beat (`beats()` / `phraseAt()`), never on
  a hard-coded frame.
- Keep a stable layout across scenes: if the same objects appear in several
  scenes, keep them in the same place so the fade between scenes feels
  continuous.

## Don't

- No 3D, stock footage, photos or faces. Screenshots of the product you are
  explaining are fine (see [screens.md](screens.md)); other brands' logos
  are not.
- No code, file names or API names on screen unless the video is about them.
- On screens: one callout at a time, and zoom in rather than shrinking the
  label text.
- No more than one thing moving at a time unless they move together.
- No text that isn't also said (captions excepted).
