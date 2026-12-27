/**
 * The flowers as an instrument, played by several fingers at once or from the
 * keyboard, the two kept to one melody, and the long press that opens the
 * flower picker. Which sound a flower makes is `flower`'s.
 */

export { FlowerHold } from './ui/flower-hold';
export { FLOWER_TOUCH_ACTIONS, type FlowerTouch } from './ui/flower-touch';
export { Instrument, type Waking } from './ui/instrument';
export {
  type Answering,
  type ChordTapped,
  playTheMeadow,
} from './ui/instrument-input';
export type { FlowerInView } from './ui/keyed-flowers';
