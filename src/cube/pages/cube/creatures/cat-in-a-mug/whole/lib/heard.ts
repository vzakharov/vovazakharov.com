import type { RoomCue } from '@/cube/shared/lib/acoustics';
import type { Vec3 } from '@/cube/entities/world';
import type { RoomSound } from '@/cube/features/happenings';

import { soundsOf } from '../../acts';
import type { Round } from '../../night';
import { CLIMB_SOUNDS } from './climb';

/** A sound of the night: what, at what second since dusk, and how loud. */
type Cried = readonly [cue: RoomCue, at: number, loudness: number];

/** Everything it is heard doing in a room, by when. */
export const doingHeard = ({ stretches }: Round): Cried[] =>
  stretches.flatMap(({ does, from }) =>
    does === 'walk'
      ? []
      : soundsOf(does).map(
          ([cue, after, loud]): Cried => [cue, from + after, loud],
        ),
  );

/** Climbing out at dusk, and at dawn, the night `lasts` so long, back in. */
export const climbHeard = (lasts: number): Cried[] => [
  ...CLIMB_SOUNDS,
  ...CLIMB_SOUNDS.map(
    ([cue, at, loud]): Cried => [cue, lasts - at - 0.2, loud],
  ),
];

/** Those of `cries` that sound at `t` of a night that fell at second `fell` of the epoch, all from `source`. */
export const soundingAt = (
  cries: readonly Cried[],
  t: number,
  fell: number,
  source: Vec3,
): RoomSound[] =>
  cries
    .filter(([, at]) => t >= at && t < at + 2)
    .map(([cue, at, loudness]) => ({
      cue,
      source,
      loudness,
      // Told to the tenth, so that every frame of it names the same second.
      sinceEpoch: Math.round((fell + at) * 10) / 10,
    }));
