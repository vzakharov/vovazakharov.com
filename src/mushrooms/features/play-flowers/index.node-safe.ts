<<<<<<< HEAD
/**
 * The voices the notes and drums sound in, what a key plants while the flower
 * picker is open or when no flower in view makes its sound, and the long press
 * that opens the picker.
 */

export { FlowerHold } from './ui/flower-hold';
export { FLOWER_TOUCH_ACTIONS, type FlowerTouch } from './ui/flower-touch';
export type { Keyed, Waking } from './ui/instrument';
export type { SoundPlanting } from './ui/instrument-input';
export { drumVoice, noteVoice } from './ui/instrument-voices';
export { type FlowerInView, keyPlanting, sowingTuft } from './ui/keyed-flowers';
=======
export type { SoundPlanting } from './input';
export {
  drumVoice,
  FLOWER_TOUCH_ACTIONS,
  FlowerHold,
  type FlowerInView,
  type FlowerTouch,
  type Keyed,
  keyPlanting,
  noteVoice,
  sowingTuft,
  type Waking,
} from './instrument';
>>>>>>> origin/main
