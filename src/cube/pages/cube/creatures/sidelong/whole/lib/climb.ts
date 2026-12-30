import { lerp, ramp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import {
  blended,
  plus,
  times,
  UP,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';
import type { Creature, Outing } from '@/cube/features/creatures';
import { about } from '@/cube/features/happenings';

import {
  type Cried,
  offSheet,
  type OnSheet,
  PAPER_PIXEL,
} from '../../../scene';
import type { Manner } from '../../acts';
import {
  DRAWN_LEGS,
  FOOT_OF_IT,
  type Footed,
  type Frame,
  type Grown,
  legEnd,
  type Part,
  type Peeling,
  PICTURE,
  PIXEL_OUT,
  type Reach,
  turnedFrame,
} from '../../figure';
import { feetOffGround } from '../../surfaces';
import type { Stood } from './holding';

/** A climb out of its sheet, or the one back in, which is the same backwards, and how far from the wall it lands, in room sides. */
type Climb = Outing & OnSheet & { landsOff: number };

/** The line of its drawing each part of it leaves the sheet with. */
const LINES: Readonly<Record<Part, string>> = {
  strings: 'right-fingers',
  sack: 'right-hand',
  head: 'face',
  trunk: 'belly',
  'left-arm': 'left-arm',
  'right-arm': 'right-arm',
  'left-side': 'left-side',
  'right-side': 'right-side',
  'left-under': 'left-under',
  'right-under': 'right-under',
};

/** The seconds of it: hauled out over the top of the sheet and stood up on the tiles, all of it; shaken; crouched; sprung; and down. */
const BY = {
  turns: 7,
  stands: 15.5,
  settled: 17.5,
  crouches: 19.6,
  springs: 20.4,
  lands: 21.5,
} as const;

/** How long a point of it is on the way from the paper to where it is on the whole. */
const PEELS_IN = 2.4;

/** How far over its sheet's middle it stands on the tiles, in room sides. */
const OVER_SHEET = 0.045;

/** How far off the wall what still lies on the paper is, in room sides. */
const ON_PAPER = 0.0025;

/** When the points so far down the picture come off the paper: what is higher sooner, so that it is all of a piece. */
function leavesAt({ leaves }: Creature, down: number): number {
  const at = (part: Part): number => leaves[LINES[part]] ?? 0;
  const knots = [
    [35, at('strings')],
    [170, at('sack')],
    [320, at('head')],
    [750, at('trunk')],
    [1050, at('left-under')],
    [1490, at('left-under') + 3],
  ] as const;
  const nth = Math.max(
    1,
    knots.findIndex(([to]) => down <= to),
  );
  const [from, to] = [knots[nth - 1], knots[nth]];
  if (from === undefined || to === undefined) return 0;
  return lerp(from[1], to[1], ramp(down, from[0], to[0]));
}

/** As it comes off the paper: which of its parts have, and how far each point has. */
export function peelingBy({ spot, creature, climbedFor: t }: Climb): Peeling {
  const [middle, down] = PICTURE.middle;
  const comeOf = ([, y]: Vec3): number => {
    const from = leavesAt(creature, y);
    return smoothstep(from, from + PEELS_IN, t);
  };
  return {
    hasLeft: (part) => t >= (creature.leaves[LINES[part]] ?? 0),
    isOff: (point) => comeOf(point) > 0.02,
    comeTo: (point, out) => {
      const [x, y, z] = point;
      const lies = offSheet(spot, [
        ON_PAPER + 0.04 * Math.max(0, z) * PAPER_PIXEL,
        spot.hungAt + (down - y) * PAPER_PIXEL,
        // Its picture is as whoever faces the sheet has it.
        (middle - x) * PAPER_PIXEL,
      ]);
      return blended(lies, out, comeOf(point));
    },
  };
}

/** Straight out of the tiles `up` them, its crown up. */
const onTiles = ({ at, facing }: WallMounted, up: number): Frame => ({
  at: [at.u, up, at.v],
  rightwards: UP,
  upwards: [facing.u, 0, facing.v],
  facewards: [facing.v, 0, -facing.u],
});

/** From where it is drawn, flat and upright, up over the top of the sheet and onto its feet above. */
function hauledOut(climb: Climb): Stood {
  const { spot, climbedFor: t, sinceDusk: since } = climb;
  const above = onTiles(spot, spot.hungAt + OVER_SHEET);
  const drawn = PAPER_PIXEL / PIXEL_OUT;
  const swells = smoothstep(1.5, BY.turns, t);
  const turned = smoothstep(BY.turns, BY.stands, t);
  const grown: Grown = {
    bigness: lerp(lerp(drawn, 0.42, swells), 1, turned),
    solidity: lerp(0.05, 1, swells),
  };
  const footDrawn =
    spot.hungAt - (FOOT_OF_IT[1] - PICTURE.middle[1]) * PAPER_PIXEL;
  // Clear of the tiles by how deep it is, and by the corner it turns on.
  const off =
    0.036 * grown.bigness * grown.solidity * (1 - turned) +
    0.05 * Math.sin(Math.PI * turned);
  const at = plus(
    [
      spot.at.u,
      lerp(footDrawn, above.at[1], smoothstep(2, BY.stands - 1, t)),
      spot.at.v,
    ],
    times(above.upwards, off),
  );
  const axis = times(
    plus(plus(above.rightwards, above.upwards), above.facewards),
    1 / Math.sqrt(3),
  );
  const ground = turnedFrame(
    above,
    at,
    about(axis, (-2 * Math.PI * (1 - turned)) / 3),
  );
  const settled = smoothstep(BY.stands - 1, BY.settled, t);
  const { comeTo } = peelingBy(climb);
  const held = feetOffGround(ground, { ...grown, downBy: settled, tucked: 0 });
  const footOf = (leg: keyof Footed['feet']) => {
    const ankle = legEnd(DRAWN_LEGS[leg]);
    const [x, y] = DRAWN_LEGS[leg].toe;
    const tip: Vec3 = [x, y, ankle[2]];
    const [heldAt, heldTo] = [held[leg].at, plus(held[leg].at, held[leg].toe)];
    const [at_, to] = [comeTo(ankle, heldAt), comeTo(tip, heldTo)];
    return {
      at: at_,
      toe: plus(to, times(at_, -1)),
      ...(settled === 1 ? { up: ground.upwards } : {}),
    };
  };
  const strains = smoothstep(1.5, 4, t) * (1 - smoothstep(15, BY.settled, t));
  const push = (way: 1 | -1): Reach => ({
    target: [
      545 + way * (430 + 60 * Math.sin(since * 1.7 + way)),
      1000 + 120 * Math.sin(since * 1.3 + 2 * way),
      60,
    ],
    by: strains * smoothstep(8, 11, t),
  });
  const shakes =
    smoothstep(BY.settled - 0.4, BY.settled + 0.2, t) *
    (1 - smoothstep(BY.crouches - 0.8, BY.crouches - 0.1, t));
  return {
    ...grown,
    ground,
    feet: {
      'left-side': footOf('left-side'),
      'left-under': footOf('left-under'),
      'right-side': footOf('right-side'),
      'right-under': footOf('right-under'),
    },
    holding: {
      left: push(-1),
      right: push(1),
      // The ends of the string feel about over the edge for a hold.
      flutter:
        0.55 * strains * Math.sin(since * 2.9) +
        0.5 * shakes * Math.sin(since * 21),
      breath: 0.06 * strains * Math.sin(since * 2.1),
      twistedBy: 0.16 * shakes * Math.sin(since * 19),
      raisedBy: 0.01 * shakes,
    },
  };
}

/** In the air between the tiles, at 0, and the floor before its stall, at 1: out by the open door as it lies on the air, and about onto its feet past that. */
function sprung({ spot, landsOff }: Climb, share: number): Stood {
  const above = onTiles(spot, spot.hungAt + OVER_SHEET);
  const at: Vec3 = plus(
    [spot.at.u, above.at[1] * (1 - share) ** 1.5, spot.at.v],
    times(above.upwards, landsOff * share),
  );
  const ground = turnedFrame(
    above,
    at,
    about(above.facewards, (-Math.PI / 2) * smoothstep(0.4, 0.96, share)),
  );
  const inAir = Math.sin(Math.PI * share);
  const grown = { bigness: 1, solidity: 1 };
  return {
    ...grown,
    ground,
    feet: feetOffGround(ground, { ...grown, downBy: 1, tucked: inAir }),
    holding: {
      left: { target: [180, 700, 100], by: inAir },
      right: { target: [930, 640, 100], by: inAir },
      flutter: 0.4 * inAir,
    },
  };
}

/** Down between two springs of its legs, `t` seconds into `lasts` of them. */
const crouched = (t: number, lasts: number): Manner => ({
  raisedBy: -0.02 * Math.sin(Math.PI * smooth(ramp(t, 0, lasts))),
});

/** It at an instant of its climb. */
export function climbing(climb: Climb): Stood {
  const { climbedFor: t, creature } = climb;
  if (t < BY.crouches) return hauledOut(climb);
  const stood = sprung(climb, smooth(ramp(t, BY.springs, BY.lands)));
  if (t < BY.springs) {
    const { crouches, springs } = BY;
    return { ...stood, holding: crouched(t - crouches, springs - crouches) };
  }
  return t < BY.lands
    ? stood
    : {
        ...stood,
        holding: crouched(t - BY.lands, creature.climbTakes - BY.lands),
      };
}

/** What is heard of its climbs on a night of so many seconds. */
export function climbHeard({ leaves }: Creature, nightLasts: number): Cried[] {
  const paper = [...new Set(Object.values(leaves))];
  return [
    ...paper.flatMap((at): Cried[] => [
      ['rustle', at, 0.3],
      ['rustle', nightLasts - at - 1, 0.25],
    ]),
    ['pop', BY.stands - 2, 0.3],
    ['rustle', BY.settled - 0.3, 0.45],
    ['rustle', BY.settled + 0.6, 0.35],
    ['scrape', BY.springs, 0.25],
    ['thud', BY.lands - 0.05, 0.4],
    ['scrape', nightLasts - BY.lands, 0.25],
    ['thud', nightLasts - BY.springs, 0.3],
  ];
}
