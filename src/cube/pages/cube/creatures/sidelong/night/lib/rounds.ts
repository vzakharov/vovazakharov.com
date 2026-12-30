import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged } from '@/kernel/shared/typings';

import type { Setting } from '@/cube/entities/world';
import type { Climber } from '@/cube/features/creatures';
import { type Fitted, fittedIn, pinSpotIn } from '@/cube/features/decor';

import type { Wanting } from '../../../roam';
import { type During, eachNight } from '../../../scene';
import {
  type Bared,
  baredIn,
  type Dash,
  dashOver,
  type End,
  type Ended,
  type Perch,
  type Track,
  trackOver,
  wantsFor,
} from '../../surfaces';
import { landedBy } from './places';
import {
  chancesOf,
  type Deed,
  deedOf,
  nextDeed,
  type OfDeeds,
  standingUp,
} from './plan';
import { sillOf } from './sills';

/** How far out of the front of the stalls it lands, in room sides. */
const LANDS_OUT = 0.13;

/** How far a step takes it with its head up, in room sides, and how fast it goes then, in those a second. */
const STRUTS = { striding: 0.05, speed: 0.075 } as const;

/** Told whether it has its head up out of the sack. */
export type Upright = { isUp: boolean };

/** The same, and whether it has had by then on that night. */
export type Headed = Upright & { isContent: boolean };

/** A stretch of its stay in a room, in seconds since dusk: something it does where it stands, or the way there. */
export type Stretch = Ranged &
  Headed &
  ({ does: 'go'; dash: Dash } | (Deed & { does: 'do' }));

/** A room on its way as it goes about it: one stretch after another, without a gap. */
export type Round = readonly Stretch[];

/** How far from the wall its sheet hangs on it comes down, in room sides. */
export const landsOffIn = ({ stallsDeep }: Fitted): number =>
  stallsDeep + LANDS_OUT;

/** Where it comes down from its sheet, before the stall that hangs in; null in any room it has none in. */
function landingIn(setting: Setting): Perch | null {
  const [spot, fitted] = [pinSpotIn(setting), fittedIn(setting)];
  return spot && fitted && landedBy(spot, landsOffIn(fitted));
}

/** The way from one thing to the next, and the seconds it would like for that. */
type Way = Wanting & Ended & { track: Track };

/** The rolls of a stay its ways have, past those of any deed. */
const OF_WAYS = 1000;

/** The ways between the ends there are in a room, each found once. */
function waysIn(bared: Bared, of: OfDeeds) {
  const found = new Map<End, Map<End, Way>>();
  return (from: End, to: End, isUp: boolean): Way => {
    const known = found.get(from) ?? new Map<End, Way>();
    found.set(from, known);
    const told = known.get(to);
    if (told !== undefined) return told;
    const track = trackOver(bared, from, to);
    const { luck } = chancesOf(of, OF_WAYS + known.size);
    const way: Way = {
      track,
      ends: [from, to],
      wants: isUp ? track.footage / STRUTS.speed + 1 : wantsFor(track, luck),
    };
    known.set(to, way);
    return way;
  };
}

/** A way, then what it is to: none to what is done where it stands already, and nothing at the end of the last. */
type Leg = Headed & { way: Way | null; errand: Deed | null };

const wantedBy = (legs: readonly Leg[]) => ({
  onTheWay: legs.reduce((sum, { way }) => sum + (way?.wants ?? 0), 0),
  toDo: legs.reduce((sum, { errand }) => sum + (errand?.wants ?? 0), 0),
});

/** Whose room of which night it is, and when it is there. */
type StayParams = OfDeeds & Climber & During;

/** What it does in a room in the `lasts` seconds it has there, and the ways between. */
function legsIn(
  setting: Setting,
  { during: { enters, leaves, isErrand }, ...of }: StayParams,
  lasts: number,
): Leg[] {
  const landing = landingIn(setting);
  const [comes, goes] = [
    enters === null ? landing : sillOf(enters, true, of.night),
    leaves === null ? landing : sillOf(leaves, false, of.night),
  ];
  if (comes === null || goes === null) {
    throw new Error('A creature out of no drawing');
  }
  const wayTo = waysIn(baredIn(setting), of);
  const legsBy = (deeds: readonly Deed[]): Leg[] => {
    let isContent = false;
    return [...deeds, null].map((deed, nth) => {
      const last = deeds[nth - 1];
      const isUp = last?.doing === 'undo' || last?.doing === 'admire';
      isContent ||= isUp;
      const from = last?.where ?? comes;
      const to = deed?.where ?? goes;
      const way = from === to ? null : wayTo(from, to, isUp);
      return { way, errand: deed, isUp, isContent };
    });
  };
  // Out of its sheet, it first goes to see who is in there.
  const greets =
    enters === null ? deedOf('mirror', setting, chancesOf(of, 0)) : null;
  const tail = leaves === null ? standingUp(setting, chancesOf(of, 1)) : [];
  let own: readonly Deed[] = greets === null ? [] : [greets];
  let legs = legsBy([...own, ...tail]);
  if (!isErrand) return legs;
  for (let nth = 2; ; nth += 1) {
    const next = nextDeed(
      own.at(-1)?.doing ?? null,
      setting,
      chancesOf(of, nth),
    );
    if (next === null) break;
    own = [...own, next];
    const more = legsBy([...own, ...tail]);
    const { onTheWay, toDo } = wantedBy(more);
    if (legs.length > 1 && onTheWay + toDo > lasts) break;
    legs = more;
  }
  return legs;
}

/** The least of what it would like a thing it does may get, where there is no time. */
const SKIMPED = 0.3;

function roundIn(setting: Setting, params: StayParams): Round {
  const { during, climbTakes, ...of } = params;
  const { enters, leaves } = during;
  const from = during.from + (enters === null ? climbTakes : 0);
  const to = during.to - (leaves === null ? climbTakes : 0);
  const lasts = to - from;
  const legs = legsIn(setting, params, lasts);
  const { onTheWay, toDo } = wantedBy(legs);
  // Its ways take what they would like, and what it does the rest of the time.
  const share = toDo === 0 ? 0 : Math.max(SKIMPED, (lasts - onTheWay) / toDo);
  const hurry = (lasts - share * toDo) / onTheWay;
  let now = from;
  const next = (seconds: number): Ranged => {
    const range = { from: now, to: now + seconds };
    now = range.to;
    return range;
  };
  return legs.flatMap(({ way, errand, ...headed }, nth): Stretch[] => {
    const seconds = (way?.wants ?? 0) * hurry;
    const goes = way && {
      ...headed,
      does: 'go' as const,
      dash: dashOver(way.track, {
        ...pick(way, 'ends'),
        seconds,
        chance: (i) => chancesOf(of, OF_WAYS + nth).part.at({ i }),
        ...(headed.isUp ? pick(STRUTS, 'striding') : {}),
      }),
      ...next(seconds),
    };
    const does = errand && {
      ...headed,
      ...errand,
      does: 'do' as const,
      ...next(errand.wants * share),
    };
    return [goes, does].filter((stretch) => stretch !== null);
  });
}

/** One night of it, each room of that as it is gone about. */
export const sidelongsNight = eachNight(({ climbTakes }, night, stays) => [
  {},
  (setting, nthStay): Round => {
    const during = stays[nthStay];
    if (during === undefined) throw new Error('A stay of another night');
    return roundIn(setting, { during, climbTakes, night, nthStay });
  },
]);

/** The stretch of a round that `t` falls in. */
export function stretchAt(round: Round, t: number): Stretch {
  const found = round.findLast(({ from }) => t >= from) ?? round[0];
  if (found === undefined) throw new Error('A room with nothing done in it');
  return found;
}
