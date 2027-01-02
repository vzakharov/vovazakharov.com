import type { Timed } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { OfNight } from '@/cube/entities/world';
import type { Floor } from '@/cube/features/decor';

import { gapBetween, movedBy, walkable, wayOver } from '../../../roam';
import {
  isAllInRoom,
  ringAt,
  shortOf,
  type Stance,
  type Standing,
  type Step,
  stepsOver,
} from '../../gait';
import { KICK_TAKES } from '../../temper';
import type { Front, Keeper } from './fronts';

/** A kick to come: of which front, and how high. */
export type Aim = { front: Front; hitsAt: number };

/** What or whom she waits for: what she stands before, somebody who never turns up, or the night to be over. */
export type Awaited = Keeper | 'door' | 'somebody' | 'dawn';

/** Told of what that is. */
export type WithAwaited = { awaits: Awaited };

/** Where she stops in a room, `least` seconds at least and once she has gone her `rings` on the spot, for nothing or to kick something in the end. */
export type Stop = Standing &
  WithAwaited & {
    rings: readonly Step[];
    least: number;
    kicks: Aim | null;
  };

/** Which room of a night it is, and how many times she has been in that one before. */
export type OfRoom = OfNight & { visit: number; been: number };

const rolls = rollWith(
  roll.over(
    roll.key({ night: roll.int, nth: roll.int }),
    roll.struct({
      /** Where a room is no more than gone through, what she stops in it for, if for anything. */
      whim: roll.uniform(0, 1),
      kicks: roll.uniform(0, 1),
      step: roll.over(roll.key({ step: roll.int }), roll.uniform(0, 1)),
      call: roll.over(
        roll.key({ call: roll.int }),
        roll.struct({
          which: roll.uniform(0, 1),
          patience: roll.uniform(0.75, 1.25),
          rings: roll.uniform(0, 1),
        }),
      ),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/karen/rooms/${path}`),
);

/** One step of so many is the other way round, for her to see who is behind her. */
const LOOKS_BACK = 0.09;

/** More times over than there is time in any room to go through it. */
const MOST_ROUNDS = 40;

/** How much room she would like on either side of her on a way. */
const GIRTH = 0.13;

/** The steps from one stance to another, the same ones whenever they are asked for. */
export type Walks = (from: Stance, to: Stance) => readonly Step[];

/** How she walks a room's `floor`. */
export function walkedOver({ night, visit }: OfRoom, floor: Floor): Walks {
  const { step } = rolls.at({ night, nth: visit });
  const known = new Map<Stance, Map<Stance, readonly Step[]>>();
  let legs = 0;
  return (from, to) => {
    if (from === to) return [];
    const others = known.get(from) ?? new Map<Stance, readonly Step[]>();
    known.set(from, others);
    const found = others.get(to);
    if (found !== undefined) return found;
    const leg = legs;
    legs += 1;
    const way = walkable(wayOver(floor, from, to, GIRTH));
    const steps = stepsOver(way, [from, to], {
      floor,
      looksBack: (each) => step.at({ step: 100 * leg + each }) < LOOKS_BACK,
    });
    others.set(to, steps);
    return steps;
  };
}

/** Seconds a step takes her at nightfall, and by dawn. */
export const stepTakes = (spent: number): number => lerp(0.78, 0.62, spent);

/** Seconds she waits for anything at nightfall, and by dawn. */
const patienceOf = (spent: number): number => lerp(24, 4.5, spent ** 0.7);

/** A floor, from where to where on it she is to get. */
type Crossed = { ground: Floor; ends: readonly [Stance, Stance] };

/** How she gets there. */
type Paced = Crossed & { walked: Walks };

/** A room as it is to be gone about: in how many seconds, and how much of the night is gone by then. */
export type Visited = OfRoom & Paced & Timed & { nightGone: number };

/** The ways she goes for those `stops`, one before each of them and one after the last. */
export const waysBy = (
  { walked, ends: [from, to] }: Paced,
  stops: readonly Stop[],
): Array<readonly Step[]> =>
  [...stops, { stands: to, rings: [] }].map(({ stands, rings }, nth) => [
    ...walked(stops[nth - 1]?.stands ?? from, stands),
    ...rings,
  ]);

/** The seconds those `stops` leave her: less than none where there is no time for them. */
export const spareOf = (visited: Visited, stops: readonly Stop[]): number =>
  visited.seconds -
  waysBy(visited, stops).reduce((sum, { length }) => sum + length, 0) *
    stepTakes(visited.nightGone) -
  stops.reduce(
    (sum, { least, kicks }) => sum + least + (kicks ? KICK_TAKES : 0),
    0,
  );

const fits = (visited: Visited, stops: readonly Stop[]): boolean =>
  spareOf(visited, stops) >= 0;

/** How often she is not done with waiting before she has gone round on the spot. */
const RINGS = 0.3;

/** In an order `which` rolls for each place of it. */
function shuffled<T>(all: readonly T[], which: (nth: number) => number): T[] {
  const left = [...all];
  return all.flatMap((_, nth) =>
    left.splice(Math.floor(which(nth) * left.length), 1),
  );
}

/** How high she kicks a `front` that she has kicked so many `times` since she came in, having `been` there before as often; undefined once her tick is on it at every height. */
const highAt = ({ highs }: Front, times: number, been: number) =>
  times < highs.length ? highs[(times + been) % highs.length] : undefined;

const isBareWall = ({ keeper }: Front): boolean => keeper === 'wall';

/** What there is to wait for in a room: what stands in it and its bare walls, and the places to look from who else is coming. */
type Keeping = { fronts: readonly Front[]; lookouts: readonly Stance[] };

/**
 * The stops of a room she came to for what is in it, and then the `last`, for as
 * long as there is time: one thing after another, its bare walls after that,
 * somebody who never turns up, and all of them again, with her tick at another
 * height.
 */
export function callsIn(
  visited: Visited,
  { fronts, lookouts }: Keeping,
  last: readonly Stop[],
): Stop[] {
  const { night, visit, been, nightGone, ground } = visited;
  const { call } = rolls.at({ night, nth: visit });
  const waits = (stands: Stance, kicks: Aim | null, each: number): Stop => {
    const { rings, patience } = call.at({ call: each });
    return {
      stands,
      rings: rings < RINGS ? ringAt(stands, 'left', ground) : [],
      least: patienceOf(nightGone) * patience,
      awaits: kicks?.front.keeper ?? 'somebody',
      kicks,
    };
  };
  const stops: Stop[] = [];
  /** Adds what there is still time for of a few `more`, and says whether that is all of them. */
  const isAdding = (more: ReadonlyArray<readonly [Stance, Aim | null]>) => {
    const first = stops.length;
    const order = shuffled(
      more,
      (place) => call.at({ call: 100 + first + place }).which,
    );
    return order.every(([stands, kicks]) => {
      const stop = waits(stands, kicks, stops.length);
      const isIn = fits(visited, [...stops, stop, ...last]);
      if (isIn) stops.push(stop);
      return isIn;
    });
  };
  const aimed = (again: number, walls: boolean) =>
    fronts
      .filter((front) => isBareWall(front) === walls)
      .flatMap((front): Array<readonly [Stance, Aim]> => {
        const hitsAt = highAt(front, again, been);
        return hitsAt === undefined ? [] : [[front.stands, { front, hitsAt }]];
      });
  for (let again = 0; again < MOST_ROUNDS; again += 1) {
    const isOn =
      isAdding(aimed(again, false)) &&
      isAdding(aimed(again, true)) &&
      isAdding(lookouts.map((stance) => [stance, null]));
    if (!isOn) break;
  }
  return [...stops, ...last];
}

/** Seconds she taps before something she only comes by, and before a door nobody opens her. */
const IN_PASSING = 1.9;
const AT_A_DOOR = 2.2;
const LOOKING_BACK = 2.6;

/** How often she kicks something on her way, at nightfall and by dawn, and else waits before a door, and goes round on the spot before she looks who comes after her. */
const KICKS = [0.35, 0.9] as const;
const WAITS = 0.4;
const TURNS = 0.75;

/** What a room she only goes through keeps her by: whatever is nearest her way, the door out of it, or whoever is behind her. */
export function passingIn(
  visited: Visited,
  fronts: readonly Front[],
  door: Stance | null,
): Stop[] {
  const { night, visit, been, nightGone, ends } = visited;
  const [from, to] = ends;
  const { whim, kicks } = rolls.at({ night, nth: visit });
  const offWay = ({ stands }: Front) =>
    gapBetween(from, stands) + gapBetween(stands, to);
  const nearest = fronts.toSorted((a, b) => offWay(a) - offWay(b)).slice(0, 3);
  const kicked = nearest.flatMap((front): Stop[][] => {
    const hitsAt = highAt(front, 0, been);
    if (hitsAt === undefined) return [];
    const { stands, keeper: awaits } = front;
    return [
      [
        {
          stands,
          awaits,
          rings: [],
          least: IN_PASSING,
          kicks: { front, hitsAt },
        },
      ],
    ];
  });
  const waited =
    door === null
      ? []
      : [
          [
            {
              stands: door,
              awaits: 'door' as const,
              rings: [],
              least: AT_A_DOOR,
              kicks: null,
            },
          ],
        ];
  const round = [turnedRound(visited, true), turnedRound(visited, false)];
  const tries = [
    ...(kicks < lerp(...KICKS, nightGone) ? kicked : []),
    ...(whim < WAITS ? waited : []),
    ...(whim < TURNS ? round : round.toReversed()),
    ...waited,
    ...kicked,
  ];
  return tries.find((stops) => stops.length > 0 && fits(visited, stops)) ?? [];
}

/** How far off her way she goes for room to look round her in, and how little less of it than she wants she makes do with. */
const ASIDE = [0, 0.045, -0.045, 0.09, -0.09, 0.135, -0.135];
const MAKES_DO = -0.01;

/** About half way through a room, and round to whoever comes after her, once about on the spot before that where she `rings`; nothing where there is no room for it. */
export function turnedRound(
  { ground: floor, ends }: Crossed,
  isRinging: boolean,
): Stop[] {
  const way = walkable(wayOver(floor, ...ends, GIRTH));
  const shares = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];
  const places = shares.flatMap((share) => {
    const { yaw, ...on } = way.at(share * way.measures);
    const off = (by: number) => movedBy(on, by, yaw + Math.PI / 2);
    // Nothing stands between such a place and the way either.
    return ASIDE.filter(
      (by) =>
        isAllInRoom(off(by)) &&
        [by / 3, (2 * by) / 3].every((each) => floor.clearAt(off(each)) > 0.03),
    ).map((by) => ({ ...off(by), yaw }));
  });
  const most = Math.max(
    MAKES_DO,
    ...places.map((each) => shortOf(floor, each)),
  );
  const at = places.find((each) => shortOf(floor, each) >= most - 1e-9);
  if (at === undefined) return [];
  const yaw = at.yaw + Math.PI;
  const stands = { ...at, yaw, headYaw: yaw };
  const rings = isRinging ? ringAt(stands, 'right', floor) : [];
  return isRinging && rings.length === 0
    ? []
    : [{ stands, awaits: 'somebody', rings, least: LOOKING_BACK, kicks: null }];
}
