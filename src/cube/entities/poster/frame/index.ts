/**
 * A poster's sheet before anything is on it: where the title, the drawing, the
 * ruler and the caption go, in room sides, and how long a real metre is there
 * for a visitor of each floor.
 */

export { clipped } from './model/clip';
export {
  CAPTION_CAP,
  DRAWING_FRAME,
  FRAME_TALL,
  FRAME_WIDE,
  LEADING,
  MARGIN,
  POSTER_TALL,
  POSTER_WIDE,
  RULE_UNDER,
  RULER_BASE,
  RULER_CAP,
  TITLE_BASE,
  TITLE_CAP,
} from './model/layout';
export {
  lengthLabel,
  rounded,
  roundLength,
  sidesPerMetre,
  visitorMetres,
} from './model/scale';
