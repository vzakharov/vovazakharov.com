/**
 * The inks a machine paints with, 32 rows of eight: what each is for, and the
 * colour it comes to on that machine. A picture laid in another row is the same
 * thing in another state. How an ink is lit on the glass is `hardware`'s.
 */

export { type GunName, GUNS } from './lib/guns';
export {
  type Hour,
  type Inks,
  lent,
  type Paints,
  paintsIn,
  paletteOf,
} from './lib/palette';
export {
  FACE,
  INK,
  INK_ROWS,
  inkOf,
  isBehind,
  isGround,
  OUTERS,
  ROW,
  SKY,
  SLOT,
  type Slot,
  WRITTEN,
} from './model/inks';
export { blend, contrast, lightOf, type Rgb } from './model/rgb';
