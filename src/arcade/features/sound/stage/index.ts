/**
 * A machine's sound as it is performed: the tune that follows the game, the
 * effects that cut into it, and the call to whoever passes, on a loudspeaker or
 * a tape. The notes are `score`'s and the hardware `board`'s.
 */

export type { Voice } from './model/conduct';
export {
  type Composed,
  composedOf,
  type Composer,
  onTape,
  type SoundOf,
} from './model/making';
export { soundOf, type Soundtrack } from './ui/sound';
