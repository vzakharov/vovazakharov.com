import type { Ground, Limb } from '@/cube/shared/lib/acoustics';

import type { ShrinkMoment } from './look';

/**
 * One thing that happened to the body in a frame, for whoever makes its
 * sounds and speaks for it. A `step` is a footfall, its `strength` from 0 to 1
 * a run's, on the floor's own footing unless it names the island's `ground`;
 * `pill` is the pill leaving its shelf or coming back to it; a `landing`'s
 * `speed` is in the room sides a second of the floor landed on; a `rung` is a
 * `limb` coming down on the ladder; a `splash` is the body entering or moving
 * through water, its `strength` from 0 (a hand trailed) to 1 (falling in); a
 * `slip` is the foot of the step beside it sliding away, its `strength` up to
 * the worst there is; `matchbox` is one slid open, `cap` a pen's pulled off it,
 * `sheet` one of paper brought up; a `match` comes up from where it lay, rasps
 * along the striker, flares, burns down to its end, or goes out before that,
 * and, thrown, lands; `say` is a moment the body has something to say about.
 */
export type Cue =
  | { cue: 'step'; strength: number; ground?: Ground }
  | { cue: 'pill' }
  | { cue: 'matchbox' }
  | { cue: 'cap' }
  | { cue: 'sheet' }
  | {
      cue: 'match';
      does:
        | 'comes up'
        | 'rasps'
        | 'flares'
        | 'burns down'
        | 'goes out'
        | 'lands';
    }
  | { cue: 'swallow' }
  | { cue: 'rung'; limb: Limb }
  | { cue: 'splash' | 'slip'; strength: number }
  | { cue: 'shrink' }
  | { cue: 'jump' }
  | { cue: 'landing'; speed: number }
  | { cue: 'say'; moment: ShrinkMoment | 'landing' | 'waking' | 'wonder' };

/** What happened to a body in the frame that made it. */
export type Cued = { cues: readonly Cue[] };

export const NO_CUES: readonly Cue[] = [];
