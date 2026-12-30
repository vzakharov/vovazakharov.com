import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dot3 as dot, type Vec3 } from '@/gpu/shared/view';

import { type Facet, minus, type ThingAt, UP } from '../../room';
import { SHEET_SIZE, sheetBack, sheetFacets, TICKET } from './sheet';

const ROOM = { n: 3, x: 0n, y: 0n };
/** Held up, its face to the west. */
const HELD: ThingAt = {
  centred: [0.5, 0.3, 0.5],
  lengthwise: UP,
  faceward: [-1, 0, 0],
};

const apart = (a: Vec3, b: Vec3): number => Math.hypot(...minus(a, b));

/** How long the way up the left edge of `facets` is. */
const longOf = (facets: readonly Facet[]): number =>
  facets.reduce(
    (sum, { corners: { 0: foot, 3: top } }) => sum + apart(foot, top),
    0,
  );

/** Each of `strips` begins where the one before it ends, what is printed on it included. */
function assertMeet(strips: readonly Facet[]): void {
  for (const [i, { corners, printed }] of strips.entries()) {
    const next = strips[i + 1];
    if (next === undefined) continue;
    assert.ok(apart(corners[3], next.corners[0]) < 1e-9);
    assert.ok(apart(corners[2], next.corners[1]) < 1e-9);
    assert.deepEqual(printed?.[3], next.printed?.[0]);
    assert.deepEqual(printed?.[2], next.printed?.[1]);
  }
}

/** The way across what is printed on `facet` and the way up it, as it is held. */
function printedWays({ corners, printed }: Facet): readonly [Vec3, Vec3] {
  assert.ok(printed !== undefined);
  const cornerAt = (across: number, isTop: boolean): Vec3 => {
    const downs = printed.map(([, down]) => down);
    const down = isTop ? Math.min(...downs) : Math.max(...downs);
    const index = printed.findIndex((at) => at[0] === across && at[1] === down);
    const corner = corners[index];
    assert.ok(corner !== undefined);
    return corner;
  };
  const foot = cornerAt(0, false);
  return [minus(cornerAt(1, false), foot), minus(cornerAt(0, true), foot)];
}

describe('sheetFacets', () => {
  it('is one face, the whole picture on it, the right way round to who looks at it', () => {
    const [flat, ...more] = sheetFacets(HELD, 1, ROOM);
    assert.ok(flat !== undefined && more.length === 0);
    const [bottomLeft, bottomRight, , topLeft] = flat.corners;
    assert.ok(
      Math.abs(apart(bottomLeft, bottomRight) - SHEET_SIZE.wide) < 1e-9,
    );
    assert.ok(Math.abs(apart(bottomLeft, topLeft) - SHEET_SIZE.long) < 1e-9);
    // Looking east, the right is to the south.
    assert.ok(bottomRight[2] > bottomLeft[2] && topLeft[1] > bottomLeft[1]);
    assert.deepEqual(flat.printed, [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ]);
  });

  it('bends in strips that meet, as long as it is flat, its ends away from the eye', () => {
    const strips = sheetFacets(HELD, 1, ROOM, 1);
    assert.ok(strips.length > 4);
    assertMeet(strips);
    assert.ok(Math.abs(longOf(strips) - SHEET_SIZE.long) < 1e-4);
    const ahead = strips.map(({ corners: [a] }) => a[0]);
    assert.ok((ahead[0] ?? 0) > HELD.centred[0]);
  });
});

/** The corners of `facets` from the middle of what is `HELD`: across, and up. */
const cornersOf = (facets: readonly Facet[]): Array<[number, number]> =>
  facets.flatMap(({ corners }) =>
    corners.map((corner): [number, number] => {
      const [, up, across] = minus(corner, HELD.centred);
      return [across, up];
    }),
  );

describe('a ticket', () => {
  it('has a round notch out of each corner, and what is printed there cut with it', () => {
    const facets = sheetFacets(HELD, 1, ROOM, 0, TICKET);
    const [out, up] = [SHEET_SIZE.wide / 2, TICKET.tall / 2];
    const corners = cornersOf(facets);
    for (const [across, high] of corners) {
      const away = Math.hypot(out - Math.abs(across), up - Math.abs(high));
      assert.ok(away > TICKET.notch - 1e-9);
    }
    assert.ok(corners.some(([across]) => Math.abs(across - out) < 1e-9));
    assert.ok(corners.some(([, high]) => Math.abs(high - up) < 1e-9));
    const printed = facets.flatMap((facet) => facet.printed ?? []);
    for (const [i, [across, down]] of printed.entries()) {
      const [had, high] = corners[i] ?? [Number.NaN, Number.NaN];
      assert.ok(Math.abs((across - 0.5) * SHEET_SIZE.wide - had) < 1e-9);
      assert.ok(Math.abs((0.5 - down) * TICKET.tall - high) < 1e-9);
    }
  });

  it('is in strips that meet, bent or not', () => {
    for (const bend of [0, 0.8]) {
      assertMeet(sheetFacets(HELD, 1, ROOM, bend, TICKET));
    }
  });
});

describe('sheetBack', () => {
  it('is the same strips seen from behind', () => {
    const facets = sheetFacets(HELD, 1, ROOM, 0.5);
    const back = sheetBack(facets);
    assert.equal(back.length, facets.length);
    for (const [i, { normal }] of back.entries()) {
      assert.ok(dot(normal, facets[i]?.normal ?? UP) < -0.999);
    }
  });

  it('has its print the right way up once the sheet is turned over its foot', () => {
    const over: ThingAt = {
      ...HELD,
      lengthwise: [0, -1, 0],
      faceward: [1, 0, 0],
    };
    const [back] = sheetBack(sheetFacets(over, 1, ROOM));
    assert.ok(back !== undefined);
    const [across, up] = printedWays(back);
    // Looking east still, at what faces west.
    assert.ok(back.normal[0] < -0.999);
    assert.ok(across[2] > 0 && up[1] > 0);
  });
});
