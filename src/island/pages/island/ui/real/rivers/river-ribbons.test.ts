import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { R, unit } from '@/island/shared/globe';
import {
  channelDepth,
  floodOf,
  type RiverNetwork,
} from '@/island/entities/terrain';

import { RIBBON_FLOATS, riverRibbons } from './river-ribbons';

/** Two rivers of three and two stations, the segment between them left out. */
const stations = Float64Array.from(
  [
    [...unit([1, 0, 0]), 300, 0],
    [...unit([1, 0.001, 0]), 200, 400],
    [...unit([1, 0.002, 0.0005]), 100, 900],
    [...unit([0, 1, 0]), 50, 100],
    [...unit([0.001, 1, 0]), 0, 100],
  ].flat(),
);
const segments = Int32Array.from([0, 1, 1, 3, 0]);
const network: RiverNetwork = {
  gridLevel: 0,
  reach: 0,
  full: 0,
  stations,
  cells: new Int32Array(),
  starts: new Int32Array(1),
  segments,
  lakeCells: new Int32Array(),
  lakeShores: new Float32Array(),
  lakeGrounds: new Float32Array(),
  rimCells: new Int32Array(),
  rimShores: new Float32Array(),
};
const { vertices, indices } = riverRibbons(network);
const vertex = (k: number) => [
  ...vertices.subarray(k * RIBBON_FLOATS, (k + 1) * RIBBON_FLOATS),
];

/** The unit way across the river at station `k`, off its middle vertex. */
const acrossOf = (
  { vertices: drawn }: ReturnType<typeof riverRibbons>,
  k: number,
) => [
  ...drawn.subarray(
    (3 * k + 1) * RIBBON_FLOATS + 6,
    (3 * k + 1) * RIBBON_FLOATS + 9,
  ),
];

/** The vertices of station `k`: a shore, the middle, the other shore. */
const station = (k: number) => [
  vertex(3 * k),
  vertex(3 * k + 1),
  vertex(3 * k + 2),
];

/** The indices of the segment from the station whose first vertex is `a`. */
const segment = (a: number) => {
  const b = a + 3;
  return [
    a,
    a + 1,
    b,
    b,
    a + 1,
    b + 1,
    a + 1,
    a + 2,
    b + 1,
    b + 1,
    a + 2,
    b + 2,
  ];
};

describe("a network's ribbons", () => {
  /** Each segment's twelve indices, in the order they are drawn. */
  const drawnSegments = Array.from({ length: indices.length / 12 }, (_, n) => [
    ...indices.subarray(n * 12, (n + 1) * 12),
  ]);

  it('draws four triangles a segment and none across two rivers', () => {
    assert.equal(vertices.length, 5 * 3 * RIBBON_FLOATS);
    assert.deepEqual(
      drawnSegments.toSorted((a, b) => (a[0] ?? 0) - (b[0] ?? 0)),
      [segment(0), segment(3), segment(9)],
    );
  });

  it('draws the greater river first', () => {
    const flows = drawnSegments.map(
      ([a = 0]) => stations[(a / 3) * 5 + 4] ?? 0,
    );
    assert.deepEqual(flows, [400, 100, 0]);
  });

  it("places a station at its water's height to under a millimetre", () => {
    const [, middle = []] = station(1);
    const [x] = unit([1, 0.001, 0]);
    assert.ok(
      Math.abs((middle[0] ?? 0) + (middle[3] ?? 0) - x * (R + 200)) < 1e-3,
    );
    assert.equal(middle[10], 200);
  });

  it('reaches out to the shores either side, deepest in the middle', () => {
    const [left = [], middle = [], right = []] = station(1);
    const bank = left.slice(6, 9);
    assert.ok(Math.abs(Math.hypot(...bank) - 1) < 1e-6);
    assert.deepEqual(right.slice(6, 9), bank);
    assert.deepEqual(middle.slice(6, 9), bank);
    // The river runs along y there, the planet's centre along x.
    assert.ok(Math.abs(bank[0] ?? 0) < 1e-2 && Math.abs(bank[1] ?? 0) < 0.3);
    assert.equal(left[9], -Math.fround(floodOf(400)));
    assert.equal(right[9], Math.fround(floodOf(400)));
    assert.equal(middle[9], 0);
    assert.equal(middle[11], Math.fround(channelDepth(400)));
    assert.equal(left[11], 0);
  });

  it('counts metres down its reach from the reach’s head', () => {
    const [, first = []] = station(0);
    const [, second = []] = station(1);
    const [, other = []] = station(3);
    assert.equal(first[12], 0);
    assert.ok(Math.abs((second[12] ?? 0) - R * 0.001) < 0.5);
    assert.equal(other[12], 0);
  });
});

describe('a confluence', () => {
  const step = 100 / R;
  const meet = [1, 0, 0];
  // A river arriving along y, a smaller one arriving along -z, and the river
  // leaving along z, each its own reach.
  const met = riverRibbons({
    ...network,
    stations: Float64Array.from(
      [
        [...unit([1, -step, 0]), 10, 4000],
        [...meet, 10, 4000],
        [...unit([1, 0, -step]), 10, 50],
        [...meet, 10, 50],
        [...meet, 10, 4100],
        [...unit([1, 0, step]), 10, 4100],
      ].flat(),
    ),
    segments: Int32Array.from([0, 2, 4]),
  });
  const across = (k: number) => acrossOf(met, k);

  it('runs the largest arrival on into the leaving reach along one line', () => {
    const mitre = across(4);
    assert.deepEqual(across(1), mitre);
    // Square to the way halfway between the largest arrival and the leaving.
    assert.ok(Math.abs((mitre[1] ?? 0) + (mitre[2] ?? 0)) < 1e-6);
  });

  it('ends a lesser arrival inside the joined river rather than over it', () => {
    assert.ok(floodOf(4100) > 100);
    const drawn = new Set(met.indices);
    for (const slot of [0, 1, 2]) {
      assert.ok(!drawn.has(3 * 3 + slot));
    }
  });

  it('settles a lesser arrival to just under the joined water, deep shore to shore', () => {
    // The lesser arrival 900 and 400 m out, the latter inside the joined
    // river's flood.
    const settledIn = riverRibbons({
      ...network,
      stations: Float64Array.from(
        [
          [...unit([1, -step, 0]), 10, 4000],
          [...meet, 10, 4000],
          [...unit([1, 0, -9 * step]), 10, 50],
          [...unit([1, 0, -4 * step]), 10, 50],
          [...meet, 10, 50],
          [...meet, 10, 4100],
          [...unit([1, 0, step]), 10, 4100],
        ].flat(),
      ),
      segments: Int32Array.from([0, 2, 3, 5]),
    });
    const slot = (k: number, side: number, float: number) =>
      settledIn.vertices[(3 * k + side) * RIBBON_FLOATS + float] ?? 0;
    assert.ok(floodOf(4100) > 400 && floodOf(4100) < 900);
    // Its end most of the way under the joined water, and deep to its shores.
    const end = slot(3, 1, 10);
    assert.ok(end < 10 - 0.25 && end > 10 - 0.5);
    assert.ok(slot(3, 0, 11) > 0.5 * slot(3, 1, 11));
    assert.ok(slot(3, 1, 11) > Math.fround(channelDepth(50)));
    // Farther out, less settled.
    assert.ok(slot(2, 1, 10) > end && slot(2, 1, 10) < 10);
    assert.ok(slot(2, 0, 11) < slot(3, 0, 11));
  });

  const depthAt = (k: number, side: number) =>
    met.vertices[(3 * k + side) * RIBBON_FLOATS + 11] ?? 0;

  it('pools the course through, deep shore to shore at the meeting', () => {
    for (const k of [1, 4]) {
      assert.equal(depthAt(k, 0), depthAt(k, 1));
      assert.equal(depthAt(k, 2), depthAt(k, 1));
    }
    // A width down the leaving reach, less pooled, though still some.
    assert.ok(floodOf(4100) > 100);
    assert.ok(depthAt(5, 0) > 0 && depthAt(5, 0) < depthAt(5, 1));
  });

  it('eases the leaving river from the largest arrival’s width', () => {
    const reachOf = (k: number) =>
      Math.abs(met.vertices[3 * k * RIBBON_FLOATS + 9] ?? 0);
    assert.equal(reachOf(4), Math.fround(floodOf(4000)));
    // A width downstream it is between the arrival's and its own.
    const [least, most] = [floodOf(4000), floodOf(4100)].toSorted(
      (a, b) => a - b,
    );
    assert.ok(reachOf(5) > Math.fround(least ?? 0));
    assert.ok(reachOf(5) < Math.fround(most ?? 0));
  });

  it('keeps the inner bank of the turn short of its centre', () => {
    const inner = Math.min(
      ...[0, 2].map((slot) =>
        Math.abs(met.vertices[(12 + slot) * RIBBON_FLOATS + 9] ?? 0),
      ),
    );
    assert.ok(inner < 100 * Math.SQRT1_2);
  });
});

describe('a ribbon whose course runs close-set into a long leg', () => {
  const step = 20 / R;
  // Thirty stations 20 m apart along z, longer than the ribbon's reach, then
  // one a kilometre off along y.
  const close = 30;
  const run = riverRibbons({
    ...network,
    stations: Float64Array.from(
      [
        ...Array.from({ length: close }, (_, n) => [
          ...unit([1, 0, n * step]),
          10,
          400,
        ]),
        [...unit([1, 50 * step, (close - 1) * step]), 10, 400],
      ].flat(),
    ),
    segments: Int32Array.from({ length: close }, (_, k) => k),
  });
  const across = (k: number) => acrossOf(run, k);

  it('turns its way across by little from one station to the next', () => {
    assert.ok(floodOf(400) < 20 * (close - 1));
    for (let k = 0; k + 1 < close; k += 1) {
      const turn = Math.acos(
        Math.min(
          1,
          across(k).reduce((sum, x, i) => sum + x * (across(k + 1)[i] ?? 0), 0),
        ),
      );
      assert.ok(turn < Math.PI / 6, `station ${k}: ${turn}`);
    }
  });
});

describe('a ribbon at a bend tighter than it is wide', () => {
  const step = 20 / R;
  const bent = riverRibbons({
    ...network,
    stations: Float64Array.from(
      [
        [...unit([1, -step, 0]), 10, 4000],
        [...unit([1, 0, 0]), 10, 4000],
        [...unit([1, 0, step]), 10, 4000],
      ].flat(),
    ),
    segments: Int32Array.from([0, 1]),
  });
  const at = (k: number) =>
    Math.abs(bent.vertices[(3 + k) * RIBBON_FLOATS + 9] ?? 0);

  it('keeps its inner bank short of the bend’s centre and its outer one whole', () => {
    const radius = Math.SQRT2 * 10;
    const reaches = [at(0), at(2)].toSorted((a, b) => a - b);
    assert.ok((reaches[0] ?? 0) < radius);
    assert.equal(reaches[1], Math.fround(floodOf(4000)));
  });
});
