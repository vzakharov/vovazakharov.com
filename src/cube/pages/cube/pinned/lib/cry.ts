import type { Timed } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  type InRoomOf,
  type RestroomPace,
  restroomTime,
} from '@/cube/entities/world';
import type { FromRoom, Sounded } from '@/cube/features/happenings';
import { type Heaving, heavingAt } from '@/cube/features/voice';

/** How many hours before its night, by its restroom's clock, a drawing first stirs. */
export const STIRS_BEFORE = 2;
/** How often a cry may come, in ms, and between which lengths, in ms, one lasts. */
const CRY_EVERY = 11_000;
const CRY_LASTS = [2500, 7500] as const;
/** How loud the loudest cry is, given in the night. */
const LOUDEST_CRY = 0.8;

/** A drawing's cry, told of before it begins, as making its sound takes a while: `voice` is what that is rolled from. */
type Given = Sounded & Timed & { voice: number };

/** A cry, and where it comes from. */
export type Cry = Given & FromRoom<'cry'> & InRoomOf;

/** The heave of its cry a drawing is at, the seconds into that cry, and how loud the cry is, as a share of the loudest there are. */
export type Straining = Heaving & {
  cry: Given;
  intoCry: number;
  fierce: number;
};

const Cries = roll.struct({
  cry: roll.over(
    roll.key({ slot: roll.int }),
    roll.struct({
      comes: roll.uniform(0, 1),
      from: roll.uniform(0, 1),
      lasts: roll.uniform(...CRY_LASTS),
      loud: roll.uniform(0.6, 1),
      voice: roll.word(),
    }),
  ),
});

const word = pathHash('0');

/** How far a drawing is stirred by a clock that runs at `pace`: 0 or less by day, 1 through the night. */
export const stirAt = (pace: RestroomPace, at: AtEpoch): number =>
  1 - restroomTime(pace, at).untilNight / STIRS_BEFORE;

/** The cry the drawing of id `sheet` gives in `slot`, if it gives one. */
function cryIn(sheet: string, pace: RestroomPace, slot: number): Given | null {
  const opens = slot * CRY_EVERY;
  const stir = stirAt(pace, { epochMs: opens });
  if (stir <= 0) return null;
  const { comes, from, lasts, loud, voice } = rollWith(Cries, (path) =>
    word(`cube/twitch/${sheet}/${path}`),
  ).cry.at({ slot });
  if (comes > lerp(0.1, 0.8, stir ** 2)) return null;
  return {
    sinceEpoch: (opens + from * (CRY_EVERY - lasts)) / 1000,
    seconds: lasts / 1000,
    loudness: loud * lerp(0.25, LOUDEST_CRY, stir),
    voice,
  };
}

/**
 * The cry the drawing of id `sheet` is at, or is to give next, in a restroom
 * whose clock runs at `pace`; null where none is near. It is silent by day, and
 * the nearer the night, the more often it cries, and the louder.
 */
export function cryAt(
  sheet: string,
  pace: RestroomPace,
  { epochMs }: AtEpoch,
): Given | null {
  const slot = Math.floor(epochMs / CRY_EVERY);
  const now = cryIn(sheet, pace, slot);
  const isOver = now === null || epochMs / 1000 >= now.sinceEpoch + now.seconds;
  return isOver ? cryIn(sheet, pace, slot + 1) : now;
}

/**
 * How the drawing of id `sheet` strains in a restroom whose clock runs at
 * `pace`, null while it does not. All that is seen of a drawing that wants out
 * goes by it — its lines, its paper, the lamps over it — so that it keeps time
 * with what is heard.
 */
export function strainingAt(
  sheet: string,
  pace: RestroomPace,
  at: AtEpoch,
): Straining | null {
  const cry = cryAt(sheet, pace, at);
  if (cry === null) return null;
  const intoCry = at.epochMs / 1000 - cry.sinceEpoch;
  const heaving = heavingAt(cry.voice, cry.seconds, intoCry);
  if (heaving === null) return null;
  return { ...heaving, cry, intoCry, fierce: cry.loudness / LOUDEST_CRY };
}
