/**
 * The flowers as one instrument: the melody a child's taps and a parent's keys
 * share, what each key does and plants, the voices of the notes and drums, and
 * the long press that opens the flower picker. The canvas it is played on, and
 * the fingers past the first, are `input`'s; which note follows the last is
 * `flower`'s.
 */

export { FlowerHold, LONG_PRESS } from './ui/flower-hold';
export { FLOWER_TOUCH_ACTIONS, type FlowerTouch } from './ui/flower-touch';
export { Instrument, type Keyed, type Waking } from './ui/instrument';
export { drumVoice, noteVoice } from './ui/instrument-voices';
export { listenForKeys, type PlayedKey } from './ui/keyboard';
export {
  type Answers,
  type FlowerInView,
  keyedFlowers,
  type KeyedPlay,
  keyPlanting,
  playKey,
  sowingTuft,
} from './ui/keyed-flowers';
