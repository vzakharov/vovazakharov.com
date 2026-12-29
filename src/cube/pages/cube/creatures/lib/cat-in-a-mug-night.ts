import { pick } from '@/kernel/shared/lib/collections';

import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

type Point = { u: number; v: number };

/** Where it stands, and the way it looks: 0 east, π/2 south. */
export type Standing = Point & { yaw: number };

/** Where things are in its restroom, in room sides. */
export const MUG_PLACES = {
  /** The middle of each basin, the knob of its tap and the end of its spout, the water in it at its fullest, and its front lip. */
  basins: [0.639, 0.795],
  tap: { v: 0.026, up: 0.194 },
  spout: { v: 0.0505, up: 0.178 },
  pool: { v: 0.063, up: 0.1695 },
  lip: { v: 0.099, up: 0.171 },
  drain: { u: 0.717, v: 0.17 },
  dryer: { u: 0.705, v: 0.97, up: 0.212 },
  /** The middle of the way into two of the stalls, their doors ajar. */
  ajar: [0.5, 0.3048],
  /** The pan under its sheet: the top of its seat. */
  pan: { u: 0.107, up: 0.0846 },
} as const;

/** What it does where it stands. */
export type Doing =
  | 'fill'
  | 'knock'
  | 'offer'
  | 'drink'
  | 'pour'
  | 'dry'
  | 'peek'
  | 'escape'
  | 'nap'
  | 'wait';

const { PI } = Math;
/** Facing each way. */
const [EAST, SOUTH, WEST, NORTH] = [0, PI / 2, PI, -PI / 2] as const;

/** Where it does a thing, and where it turns to it before sidling up. */
type Spot = { at: Standing; from: Point };

/** One thing to do, for how many seconds, and how full it is at its end. */
type Errand = { does: Doing; spot: Spot; lasts: number; full: number };

/** A stretch of its night, `from` and `to` in seconds since dark, and how full it is at either end. */
export type Stretch = {
  from: number;
  to: number;
  /** How full it is as it starts and once it is over. */
  full: readonly [number, number];
  /** Which stretch of the night it is. */
  nth: number;
} & (
  | { does: Doing; at: Standing }
  | { does: 'walk'; path: readonly [Standing, Standing] }
);

/** Just outside its stall, looking south: where its night in the room begins and ends. */
export const OUTSIDE: Standing = { u: 0.43, v: 0.7025, yaw: SOUTH };
/** Seconds it takes from dark until it stands there, and as many from there back onto the paper. */
export const COMING_TAKES = 47;

/** Room sides a second, empty and full. */
const SPEED = { empty: 0.055, full: 0.036 };

/** What one round of a night turns on. */
const Round = {
  basin: roll.pick(2),
  first: roll.uniform(0, 1),
  poured: roll.uniform(0, 1),
  nap: roll.pick(3),
  slack: roll.uniform(0, 1),
  stall: roll.pick(2),
};
type Round = Record<keyof typeof Round, number>;

const Rolls = roll.over(
  roll.key({ night: roll.int }),
  roll.struct({
    round: roll.over(roll.key({ nth: roll.int }), roll.struct(Round)),
  }),
);

const NAPS: readonly Spot[] = [
  { u: 0.47, v: 0.3, yaw: 0.6 },
  { u: 0.75, v: 0.44, yaw: 1.3 },
  { u: 0.48, v: 0.7, yaw: 0.2 },
].map(({ u, v, yaw }) => ({ at: { u, v, yaw }, from: { u, v } }));

/** Where it does what it does that has one place. */
const HAUNTS = {
  knock: {
    at: { u: 0.435, v: 0.885, yaw: NORTH },
    from: { u: 0.48, v: 0.85 },
  },
  offer: { at: { u: 0.7, v: 0.64, yaw: 0.6 }, from: { u: 0.68, v: 0.62 } },
  drink: { at: { u: 0.66, v: 0.42, yaw: 0.9 }, from: { u: 0.66, v: 0.42 } },
  pour: {
    at: { ...pick(MUG_PLACES.drain, 'u'), v: 0.29, yaw: NORTH },
    from: { ...pick(MUG_PLACES.drain, 'u'), v: 0.35 },
  },
  dry: {
    at: { ...pick(MUG_PLACES.dryer, 'u'), v: 0.892, yaw: NORTH },
    from: { u: 0.72, v: 0.79 },
  },
} as const satisfies Partial<Record<Doing, Spot>>;

/** Before basin `nth`, its handle to the tap. */
export const beforeBasin = (nth: number): Spot => {
  const u = MUG_PLACES.basins[nth % 2 === 0 ? 0 : 1];
  return { at: { u, v: 0.167, yaw: EAST }, from: { u, v: 0.27 } };
};

const atStall = (nth: number): Spot => {
  const v = MUG_PLACES.ajar[nth % 2 === 0 ? 0 : 1];
  return { at: { u: 0.4, v, yaw: WEST }, from: { u: 0.47, v } };
};

/** What the walk from `a` to `b` takes, `full` as it is. */
function walkTakes(a: Standing, b: Standing, full: number): number {
  const way = Math.hypot(b.u - a.u, b.v - a.v);
  const turns = Math.abs(b.yaw - a.yaw);
  if (way < 1e-6 && turns < 1e-6) return 0;
  return Math.max(
    1.5,
    way / lerp(SPEED.empty, SPEED.full, full) + 1,
    1.2 * turns,
  );
}

/** `yaw` told by the number nearest to `to` that means it. */
const nearest = (yaw: number, to: number): number =>
  yaw + 2 * PI * Math.round((to - yaw) / (2 * PI));

/** The legs of the way from `a` to stand at `spot`: turned there, walked, turned to it, sidled up. */
function wayTo(a: Standing, { at, from }: Spot): Standing[] {
  const [east, south] = [from.u - a.u, from.v - a.v];
  const isFar = Math.hypot(east, south) > 0.12;
  const ahead = isFar ? nearest(Math.atan2(south, east), a.yaw) : a.yaw;
  const yaw = nearest(at.yaw, ahead);
  return [
    ...(isFar ? [{ ...a, yaw: ahead }] : []),
    { ...from, yaw: ahead },
    { ...from, yaw },
    { ...at, yaw },
  ];
}

/** A plan being laid: what of it there is, and where and when that leaves it. */
type Laid = {
  stretches: Stretch[];
  at: Standing;
  /** The place it sidles back to before it goes anywhere. */
  back: Point;
  now: number;
  full: number;
};

function walked(laid: Laid, stops: readonly Standing[]): Laid {
  const { full } = laid;
  const stretches = [...laid.stretches];
  let { at, now } = laid;
  for (const stop of stops) {
    const takes = walkTakes(at, stop, full);
    if (takes === 0) continue;
    stretches.push({
      does: 'walk',
      path: [at, stop],
      from: now,
      to: now + takes,
      full: [full, full],
      nth: stretches.length,
    });
    now += takes;
    at = stop;
  }
  return { ...laid, stretches, at, now };
}

const withdrawn = (laid: Laid): Laid =>
  walked(laid, [{ ...laid.at, ...laid.back }]);

function done(laid: Laid, { does, spot, lasts, full }: Errand): Laid {
  const off = withdrawn(laid);
  const { stretches, at, now } = walked(off, wayTo(off.at, spot));
  const to = now + lasts;
  const nth = stretches.length;
  return {
    stretches: [
      ...stretches,
      { does, at, from: now, to, full: [laid.full, full], nth },
    ],
    at,
    back: spot.from,
    now: to,
    full,
  };
}

const STALL_SPOT: Spot = { at: OUTSIDE, from: pick(OUTSIDE, 'u', 'v') };

/** `laid` and the walk back to its stall. */
const homeward = (laid: Laid): Laid => ({
  ...walked(withdrawn(laid), wayTo({ ...laid.at, ...laid.back }, STALL_SPOT)),
  back: STALL_SPOT.from,
});

/** What it does in the one place there is for it. */
const of = (
  does: keyof typeof HAUNTS,
  lasts: number,
  full: number,
): Errand => ({ does, spot: HAUNTS[does], lasts, full });

/** Round `nth` of a night: it looks about, fills up, looks for somebody to drink it, and what comes of that. */
function roundOf(
  nth: number,
  { basin, first, poured, nap, slack, stall }: Round,
  isShutFirst: boolean,
): Errand[] {
  const rest: Errand = {
    does: 'nap',
    spot: NAPS[nap] ?? STALL_SPOT,
    lasts: 80 + 40 * slack,
    full: 0,
  };
  const peek: Errand = {
    does: 'peek',
    spot: atStall(stall),
    lasts: 24,
    full: 0,
  };
  const fill: Errand = {
    does: 'fill',
    spot: beforeBasin(basin),
    lasts: 86,
    full: 1,
  };
  // Every third time nobody else is asked: the cat has it.
  if (nth % 3 === 2) return [peek, fill, of('drink', 84, 0), rest];
  const asked =
    (nth % 3 === 0) === isShutFirst ? of('knock', 98, 1) : of('offer', 92, 1);
  const ends =
    poured < 0.7 ? [of('pour', 48, 0), of('dry', 66, 0)] : [of('drink', 84, 0)];
  const sequel: Errand = { ...rest, does: 'escape', lasts: 62 };
  return [
    ...(first < 0.6 ? [peek] : []),
    fill,
    asked,
    ...ends,
    ...(nth % 3 === 0 ? [sequel] : [rest]),
  ];
}

/**
 * Everything it does on `night`, which is `lasts` seconds long, between coming
 * out of its stall and going back in: one stretch after another without a gap.
 */
export function nightOf(night: number, lasts: number): Stretch[] {
  const rolled = rollWith(Rolls, (path) =>
    pathHash('0')(`cube/creatures/cat-in-a-mug/${path}`),
  ).at({ night });
  const until = lasts - COMING_TAKES;
  let laid: Laid = {
    stretches: [],
    at: OUTSIDE,
    back: STALL_SPOT.from,
    now: COMING_TAKES,
    full: 0,
  };
  const isShutFirst = rolled.round.at({ nth: 0 }).first < 0.5;
  const hasTime = (next: Laid) => homeward(next).now <= until;
  for (let nth = 0; ; nth += 1) {
    const errands = roundOf(nth, rolled.round.at({ nth }), isShutFirst);
    let next = laid;
    for (const errand of errands) next = done(next, errand);
    if (!hasTime(next)) break;
    laid = next;
  }
  // What is left of the night is too short for another round.
  for (let nth = 0; ; nth += 1) {
    const does = nth % 2 === 0 ? 'escape' : 'nap';
    const { nap } = rolled.round.at({ nth: 40 + nth });
    const spot = NAPS[nap] ?? STALL_SPOT;
    const next = done(laid, {
      does,
      spot,
      lasts: does === 'escape' ? 62 : 110,
      full: 0,
    });
    if (!hasTime(next)) break;
    laid = next;
  }
  const home = homeward(laid);
  if (home.now >= until) return home.stretches;
  return done(home, {
    does: 'wait',
    spot: STALL_SPOT,
    lasts: until - home.now,
    full: 0,
  }).stretches;
}

/** Where it stands at `t` of a walk, how far it has come, and how much of the walk's own speed it is at. */
export function strolled(
  { path, from, to }: Stretch & { does: 'walk' },
  t: number,
): Standing & { gone: number; turned: number; pace: number } {
  const [a, b] = path;
  const share = clamp01((t - from) / (to - from));
  const eased = smooth(share);
  return {
    u: lerp(a.u, b.u, eased),
    v: lerp(a.v, b.v, eased),
    yaw: lerp(a.yaw, b.yaw, eased),
    gone: eased * Math.hypot(b.u - a.u, b.v - a.v),
    turned: eased * Math.abs(b.yaw - a.yaw),
    pace: 4 * share * (1 - share),
  };
}
