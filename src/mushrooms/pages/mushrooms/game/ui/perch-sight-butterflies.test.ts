import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mulberry32 } from '@/kernel/shared/lib/mulberry32';
import type { WithId } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import { nextSeed } from '@/mushrooms/shared/lib/random';
import type { Stand } from '@/mushrooms/entities/flower/index.node-safe';
import {
  type Flier,
  insectGenes,
  WIDEST_SPAN,
  wingspan,
} from '@/mushrooms/entities/insect/index.node-safe';
import {
  type Planted,
  VISITS,
} from '@/mushrooms/entities/mushroom/index.node-safe';
import { OPPOSITE_SCREENS } from '@/mushrooms/entities/mushroom/index.test-only';
import {
  isSeat,
  MOST_OVERLAP,
  perchSight,
  perchSpot,
  seatAt,
} from '@/mushrooms/features/insects-fly/index.node-safe';

import type { MeadowLayout } from '../../layout';
import { type Meadow, reduce } from '../model/game';
import { opened, overlap } from './visit-play';

/** How long each visit is watched, how often the model ticks, and how often perches are read, in ms. */
const VISIT = 40_000;
const TICK = 250;
const LOOK = 500;
/** How many butterflies each visit releases, and how far apart in ms. */
const BUTTERFLIES = 4;
const RELEASE_GAP = 500;

/** Each butterfly's wingspan in units of its size, by seed, measured once. */
const spans = new Map<number, number>();
function spanOf({ seed, kind }: Flier): number {
  const known = spans.get(seed) ?? wingspan(insectGenes({ seed, kind }));
  spans.set(seed, known);
  return known;
}

/**
 * What a sweep counts: looks with two perched, and at a flower, and what each
 * found; ticks with a butterfly leaving the meadow, and with one roaming.
 */
const COUNTS = [
  'looks',
  'left',
  'roaming',
  'shared',
  'covered',
  'drinks',
  'offEdge',
] as const;
type Count = (typeof COUNTS)[number];
type Tally = Record<Count, number>;
const NOTHING: Tally = {
  looks: 0,
  left: 0,
  roaming: 0,
  shared: 0,
  covered: 0,
  drinks: 0,
  offEdge: 0,
};

/** A butterfly drinking: at the flower `id`, sitting at `seat`, its wings `span` px wide. */
type Drink = WithId & { seat: Point; span: number };

/**
 * How a butterfly `span` px wide drinking at `seat` cannot be seen: its
 * wings reaching past the world's edge.
 */
function hiddenHow(
  { layout }: Stand<MeadowLayout, Planted>,
  { seat, span }: Drink,
): Count[] {
  const { camera, height } = layout;
  const half = span / 2;
  return seat.x - half < 0 ||
    seat.x + half > camera.world ||
    seat.y - half < 0 ||
    seat.y + half > height
    ? ['offEdge']
    : [];
}

/**
 * Plays a visit's butterflies for `VISIT` ms, counting every tick with one
 * leaving the meadow or roaming the air, and at every `LOOK` whether two
 * perched share a perch or cover more than `MOST_OVERLAP` of each other, and
 * how each drinking at a flower cannot be seen there.
 */
function watch(
  stand: Stand<MeadowLayout, Planted> & { meadow: Meadow },
  seed: number,
): Tally {
  const tally = { ...NOTHING };
  const releasing = mulberry32(seed ^ 0xb7_7e_f1);
  const sight = perchSight(stand);
  // A seat stands still through a visit, and is costly to measure.
  const seats = new Map<string, ReturnType<typeof seatAt>>();
  const seatOf = (insect: Flier, to: string) => {
    const key = `${insect.id} ${to}`;
    const seat = seats.has(key)
      ? seats.get(key)
      : seatAt(stand, insect.leg.to, perchSpot(insect));
    seats.set(key, seat);
    return seat;
  };
  const hidden = new Map<string, Count[]>();
  const { layout, meadow: opening } = stand;
  let meadow = opening;
  for (let now = 0; now <= VISIT; now += TICK) {
    if (now % RELEASE_GAP === 0 && now / RELEASE_GAP < BUTTERFLIES) {
      const released = nextSeed(releasing);
      meadow = reduce(meadow, {
        kind: 'release',
        insect: 'butterfly',
        seed: released,
        now,
        ...sight,
      });
    }
    meadow = reduce(meadow, { kind: 'tick', now, ...sight });
    const heading = new Set(meadow.insects.map(({ leg }) => leg.to.kind));
    if (heading.has('away')) tally.left++;
    if (heading.has('air')) tally.roaming++;
    if (now % LOOK !== 0) continue;
    const perched = meadow.insects.flatMap((insect) => {
      const { to: perch, arrives } = insect.leg;
      if (now < arrives || !isSeat(perch)) return [];
      const to = perch.id;
      const seat = seatOf(insect, to);
      const span = spanOf(insect) * layout.insectSize;
      return seat ? [{ insect, to, seat, span }] : [];
    });
    for (const { insect, to, seat, span } of perched) {
      if (insect.leg.to.kind !== 'flower') continue;
      tally.drinks++;
      const key = `${insect.id} ${to}`;
      const how = hidden.get(key) ?? hiddenHow(stand, { id: to, seat, span });
      hidden.set(key, how);
      for (const each of how) tally[each]++;
    }
    if (perched.length < 2) continue;
    tally.looks++;
    if (new Set(perched.map(({ to }) => to)).size < perched.length) {
      tally.shared++;
    }
    const covering = perched.some((a, index) =>
      perched.slice(index + 1).some((b) => {
        const apart = Math.hypot(a.seat.x - b.seat.x, a.seat.y - b.seat.y);
        return overlap(a.span, b.span, apart) > MOST_OVERLAP;
      }),
    );
    if (covering) tally.covered++;
  }
  return tally;
}

describe('WIDEST_SPAN', () => {
  it('spans every butterfly the visits release', () => {
    for (const seed of VISITS) {
      assert.ok(
        wingspan(insectGenes({ seed, kind: 'butterfly' })) <= WIDEST_SPAN,
      );
    }
  });
});

/**
 * The visits the butterflies are watched in, spread over `VISITS`: fewer with
 * a full forest, whose growing costs forty times a visit's watch.
 */
const WITH_THE_CLUMP = VISITS.filter((_, index) => index % 20 === 0);
const IN_A_FOREST = VISITS.filter((_, index) => index % 100 === 0);

describe('the butterflies of a visit', () => {
  for (const [name, width, height] of OPPOSITE_SCREENS) {
    for (const forest of [false, true]) {
      const standing = forest ? 'a full forest' : 'the opening clump';
      it(`never leave, share a perch, cover each other or drink past the world's edge on a ${name} screen, with ${standing}`, () => {
        const tally = { ...NOTHING };
        for (const seed of forest ? IN_A_FOREST : WITH_THE_CLUMP) {
          const visit = watch(opened(seed, width, height, forest), seed);
          for (const count of COUNTS) tally[count] += visit[count];
        }
        assert.ok(tally.looks > 0 && tally.drinks > 0);
        assert.deepEqual(
          { ...tally, looks: 0, drinks: 0, roaming: 0 },
          NOTHING,
          `${String(tally.looks)} looks, ${String(tally.drinks)} drinks`,
        );
      });
    }
  }
});
