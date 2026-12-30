import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { InRoom, Setting, WallMounted } from '@/cube/entities/world';
import {
  type Basin,
  type Fitted,
  fittedIn,
  type Floor,
  freePlace,
  groundIn,
  type PinSpot,
} from '@/cube/features/decor';

import {
  facingYaw,
  type Spot,
  spotBy,
  type Threshold,
  waysOut,
} from '../../../roam';
import type { Deed, Doing } from './doings';

const { PI } = Math;

/** How far from the front edge of a basin its middle is as it uses one, in room sides: the mug's rim is under that edge. */
export const BASIN_OFF = 0.068;

/** How much room it takes and how high it reaches, in room sides. */
export const SIZE = { elbows: 0.09, tall: 0.22 };

/** Room to fall about in, on every side. */
const ELBOW_ROOM = 0.11;
/** Less than this about the place it turns at, and it would rather go elsewhere; and as much as it wants there. */
const CRAMPED = 0.05;
const AT_EASE = 0.078;
/** How far along a wall it moves over to be less in the way of what is beside. */
const MOVES_OVER = 0.05;

/** How it stands to what it uses: with its left side to it, where the handle is, or its face. */
const TURNED = { back: 0, left: -PI / 2, face: PI } as const;

/** Where a thing is done, with whatever it is done to. */
export type Errand = { spot: Spot } & (
  | { does: 'fill'; basin: Basin }
  | { does: 'pour'; drain: WallMounted }
  | { does: 'dry'; dryer: NonNullable<Fitted['dryer']> }
  | { does: Exclude<Doing, 'fill' | 'pour' | 'dry'> }
);

/** Where it finds a place for each of what it does on a night. */
const placed = rollWith(
  roll.over(
    roll.key({ night: roll.int, inOrder: roll.int }),
    roll.struct({
      which: roll.uniform(0, 1),
      where: roll.uniform(0, 1),
      yaw: roll.uniform(-PI, PI),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/cat-in-a-mug/place/${path}`),
);

/** One of `spots`, whichever `share` of the way through them is, the cramped ones only where there is no other. */
function oneOf<S extends Spot>(
  floor: Floor,
  spots: readonly S[],
  share: number,
): S | null {
  const roomy = spots.filter(({ via }) => floor.clearAt(via) > CRAMPED);
  const all = roomy.length > 0 ? roomy : spots;
  return all[Math.floor(share * all.length)] ?? null;
}

/** `from` moved `off` towards the yaw `way`. */
const movedBy = ({ u, v }: InRoom, off: number, way: number): InRoom => ({
  u: u + off * Math.cos(way),
  v: v + off * Math.sin(way),
});

/** The first of `places` with enough room about it, or the roomiest. */
function easiest<P extends InRoom>(
  { clearAt }: Floor,
  places: readonly [P, ...P[]],
): P {
  let best = places[0];
  for (const place of places) {
    const clear = clearAt(place);
    if (clear >= AT_EASE) return place;
    if (clear > clearAt(best) + 1e-3) best = place;
  }
  return best;
}

/** `spot` sidled up to from whichever side there is room to turn on, as straight as may be. */
function sidledTo(floor: Floor, { at, via }: Spot): Spot {
  const [east, south] = [via.u - at.u, via.v - at.v];
  const [off, out] = [Math.hypot(east, south), Math.atan2(south, east)];
  const others = [0.5, -0.5, 1, -1, 1.5, -1.5].map((aside) =>
    movedBy(at, off, out + aside),
  );
  return { at, via: easiest(floor, [via, ...others]) };
}

/** `spot` moved over along its wall, off what stands beside it. */
function movedOver(floor: Floor, { at, via }: Spot): Spot {
  const along = Math.atan2(via.v - at.v, via.u - at.u) + PI / 2;
  const over = [0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1].map((share) => {
    const by = share * MOVES_OVER;
    return { ...at, ...movedBy(at, by, along), by };
  });
  const { by, ...moved } = easiest(floor, [{ ...at, by: 0 }, ...over]);
  return { at: moved, via: movedBy(via, by, along) };
}

/** A way out as what one stands before. */
const mountedAs = ({ on, inwards }: Threshold): WallMounted => ({
  at: on,
  facing: inwards,
});

/** At what in a restroom it does each thing there is something for, and how far off. */
const HAUNTS = {
  stall: {
    knock: { standsOff: 0.1125, sidles: 0.1, veers: TURNED.left },
    peek: { standsOff: 0.078, sidles: 0.07, veers: TURNED.face },
  },
  way: {
    knock: { standsOff: 0.108, sidles: 0.1, veers: TURNED.left },
    peek: { standsOff: 0.11, sidles: 0.07, veers: TURNED.face },
  },
  drain: { standsOff: 0.12, sidles: 0.06, veers: TURNED.face },
  dryer: { standsOff: 0.096, sidles: 0.104, veers: TURNED.back },
  basin: { sidles: 0.103, veers: TURNED.left },
} as const;

/** The doors it knocks on or looks round: a stall's, or a room's. */
function doorsFor(
  does: 'knock' | 'peek',
  setting: Setting,
  fitted: Fitted | null,
): Spot[] {
  const stalls = (fitted?.stalls ?? []).filter(
    ({ angle }) => (angle === 0) === (does === 'knock'),
  );
  if (stalls.length > 0) {
    return stalls.map((stall) => spotBy(stall, HAUNTS.stall[does]));
  }
  const ways = waysOut(setting);
  const fit = ways.filter(({ hasLeaf }) => hasLeaf === (does === 'knock'));
  return fit.map((way) => spotBy(mountedAs(way), HAUNTS.way[does]));
}

/** Where on `night` it does `deed` in a room, coming from `from`; what it does there in its stead where there is nothing to do it to. */
export function errandIn(
  setting: Setting,
  { does, inOrder }: Deed,
  night: number,
  from: Spot | Threshold,
): Errand {
  const floor = groundIn(setting, SIZE);
  const fitted = fittedIn(setting);
  const { which, where, yaw } = placed.at({ night, inOrder });
  /** Somewhere in the middle of nothing, looking whichever way. */
  const about = (looking = yaw): Spot => {
    const start = 'inside' in from ? from.inside : from.via;
    const room = { ...pick(SIZE, 'elbows'), roomy: ELBOW_ROOM };
    const at = freePlace(floor, start, room, where);
    return { at: { ...at, yaw: looking }, via: at };
  };
  if (does === 'fill') {
    const { basins = [] } = fitted ?? {};
    const spots = basins.map((basin) => {
      const standsOff = basin.lip.offWall + BASIN_OFF;
      return { ...spotBy(basin, { ...HAUNTS.basin, standsOff }), basin };
    });
    const chosen = oneOf(floor, spots, which);
    if (chosen === null) throw new Error('Water drawn where there is none');
    const { basin, ...spot } = chosen;
    return { does, basin, spot: sidledTo(floor, spot) };
  }
  if (does === 'pour') {
    if (fitted === null) throw new Error('Water poured where it cannot run');
    const { drain } = fitted;
    const spot = spotBy(drain, HAUNTS.drain);
    return { does, drain, spot: sidledTo(floor, spot) };
  }
  if (does === 'dry') {
    const dryer = fitted?.dryer ?? null;
    if (dryer !== null) {
      const spot = movedOver(floor, spotBy(dryer, HAUNTS.dryer));
      if (floor.clearAt(spot.at) > CRAMPED) {
        return { does, dryer, spot: sidledTo(floor, spot) };
      }
    }
    return { does: 'nap', spot: about() };
  }
  if (does === 'knock' || does === 'peek') {
    const spot = oneOf(floor, doorsFor(does, setting, fitted), which);
    if (spot !== null) return { does, spot: sidledTo(floor, spot) };
    if (does === 'peek') return { does, spot: about() };
  }
  if (does === 'knock' || does === 'offer') {
    // To whoever comes in.
    const spot = about();
    const nearest = waysOut(setting).toSorted(
      (a, b) =>
        Math.hypot(a.on.u - spot.at.u, a.on.v - spot.at.v) -
        Math.hypot(b.on.u - spot.at.u, b.on.v - spot.at.v),
    )[0];
    if (nearest === undefined) return { does: 'offer', spot };
    const { u, v } = nearest.on;
    const looking = Math.atan2(v - spot.at.v, u - spot.at.u);
    return {
      does: 'offer',
      spot: { ...spot, at: { ...spot.at, yaw: looking } },
    };
  }
  return { does, spot: about() };
}

/** Just outside its stall, with its left side to it: where its nights in the room begin and end. */
export const besideStall = (pinned: PinSpot, stallsDeep: number): Spot => {
  const { at } = spotBy(pinned, {
    standsOff: stallsDeep + 0.108,
    sidles: 0,
    veers: 0,
  });
  return { at: { ...at, yaw: facingYaw(pinned) + PI / 2 }, via: at };
};
