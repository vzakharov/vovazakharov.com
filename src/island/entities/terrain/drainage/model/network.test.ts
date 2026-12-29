import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  arc,
  cross,
  northAt,
  R,
  scaled,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';

import { carved, floodOf, shoreOf, waterAt } from './carve';
import { course, courseSteps, curved, riverWidth, worldBends } from './course';
import { buildDrainage } from './drainage';
import { cellCount, cellGrounds } from './drainage-grid';
import {
  channelDepth,
  type RiverNetwork,
  riverNetwork,
  STATION,
} from './network';
import { reaches } from './reaches';

const LEVEL = 5;
const LEAST = 50;
/** Near a cube corner, so the land lies over three faces. */
const MIDDLE: Vec3 = unit([1, 0.5, 0.4]);
const RADIUS = 0.6;

/** A round mountain, a little lopsided so its rivers gather. */
function cone(p: Vec3): number {
  const d = arc(p, MIDDLE);
  if (d > RADIUS) return -1000;
  return 20 + (3000 + 600 * p[1]) * (1 - d / RADIUS);
}

const drainage = buildDrainage(
  cellGrounds(LEVEL, cone, () => 0),
  LEVEL,
);
const network = riverNetwork(drainage, LEVEL, '7', LEAST);
const count = network.stations.length / STATION;
const station = (k: number): Vec3 => [
  network.stations[k * STATION] ?? 0,
  network.stations[k * STATION + 1] ?? 0,
  network.stations[k * STATION + 2] ?? 0,
];
const waterOf = (k: number) => network.stations[k * STATION + 3] ?? 0;
const flowOf = (k: number) => network.stations[k * STATION + 4] ?? 0;

/**
 * Every seventh station, for the check that measures each floor: neighbours,
 * only a bend's cut apart, repeat each other. A stretch between two cells holds
 * a power of two of them, so sevens meet every place along one.
 */
const spaced = Array.from({ length: Math.ceil(count / 7) }, (_, at) => 7 * at);

/** Stations a segment leaves, toward the next. */
const joined = new Set(network.segments);

/** Metres between two reads across a valley, to measure its floor and to find it: the narrowest channel here is some 300 m wide. */
const SCAN = { measures: 10, finds: 40 };

/**
 * The lowest `shape` gives across station `k`'s course, out to its flood
 * either side, every `step` metres — wherever its channel meanders to — and
 * the way across and how far along it, metres, that lowest lies.
 */
function lowestAcross(
  k: number,
  shape: (p: Vec3) => number,
  step = SCAN.measures,
): { height: number; way: Vec3; metres: number } {
  const p = station(k);
  const ahead = joined.has(k) ? station(k + 1) : p;
  const behind = joined.has(k - 1) ? station(k - 1) : p;
  const way = unit(cross(p, sum(ahead, scaled(behind, -1))));
  const flood = floodOf(flowOf(k));
  let lowest = { height: Infinity, way, metres: 0 };
  for (let metres = -flood; metres <= flood; metres += step) {
    const height = shape(unit(sum(p, scaled(way, metres / R))));
    if (height < lowest.height) lowest = { height, way, metres };
  }
  return lowest;
}

/** The same rivers, every segment listed for every place. */
const unindexed: RiverNetwork = (() => {
  const segments = Int32Array.from(new Set(network.segments)).toSorted();
  const cells = Int32Array.from({ length: cellCount(0) }, (_, cell) => cell);
  return {
    ...network,
    gridLevel: 0,
    cells,
    starts: Int32Array.from(
      { length: cells.length + 1 },
      (_, k) => k * segments.length,
    ),
    segments: Int32Array.from(Array.from(cells, () => [...segments]).flat()),
  };
})();

/** Places on and around every third station, out past the network's reach. */
const places: Vec3[] = [];
for (let k = 0; k < count; k += 3) {
  const p = station(k);
  const north = northAt(p);
  const east = cross(north, p);
  for (const metres of [0, 40, 500, 2000, 2900, 3100, 9000])
    for (const way of [north, east, scaled(north, -1), scaled(east, -1)])
      places.push(unit(sum(p, scaled(way, metres / R))));
}

describe('the rivers the land reads', () => {
  it('holds a water and a flow for every point of every course', () => {
    const bends = worldBends('7');
    let points = 0;
    for (const reach of reaches(drainage, LEAST)) {
      const rounds = 1 + (points % 3);
      const steps = courseSteps(reach.cells.length, rounds);
      assert.equal(steps.length, course(LEVEL, reach, bends, rounds).length);
      assert.equal(steps[0], 0);
      assert.equal(steps.at(-1), reach.cells.length - 1);
      points += steps.length;
    }
    assert.ok(points > 50);
  });

  it('bends a course through its sharp turns, keeping its points and steps', () => {
    const corner: Vec3[] = [
      unit([1, 0, 0]),
      unit([1, 0.001, 0]),
      unit([1, 0.002, 0]),
      unit([1, 0.002, 0.001]),
    ];
    const { points, steps } = curved(corner, [0, 1, 2, 3]);
    assert.equal(points.length, steps.length);
    assert.ok(points.length > corner.length);
    for (const p of corner) assert.ok(points.includes(p));
    assert.ok(steps.every((s, k) => k === 0 || s > (steps[k - 1] ?? 0)));
    const straight = curved(corner.slice(0, 3), [0, 1, 2]);
    assert.equal(straight.points.length, 3);
  });

  it('never raises the ground, and leaves it alone past its reach', () => {
    let cut = 0;
    for (const p of places) {
      const ground = cone(p);
      const shaped = carved(network, p, ground);
      assert.ok(shaped <= ground);
      if (shaped < ground) cut += 1;
    }
    assert.ok(cut > places.length / 4, `${cut} of ${places.length} cut`);
    const far = unit(sum(MIDDLE, [0, 0, 5]));
    assert.equal(carved(network, far, 400), 400);
  });

  it('finds through its index every river an exhaustive search does', () => {
    // 61 shares no factor with the 28 places about a station, so all are met.
    for (const p of places.filter((_, k) => k % 61 === 0)) {
      const ground = cone(p);
      assert.equal(carved(network, p, ground), carved(unindexed, p, ground));
      assert.deepEqual(waterAt(network, p), waterAt(unindexed, p));
    }
  });

  it("cuts a full river's floor a channel's depth under its water", () => {
    let full = 0;
    for (const k of spaced) {
      const flow = flowOf(k);
      if (flow < network.full) continue;
      full += 1;
      const floor = waterOf(k) - channelDepth(flow);
      const { height, way, metres } = lowestAcross(k, (p) =>
        carved(network, p, waterOf(k) + 500),
      );
      assert.ok(height <= floor + 0.05, `${height} over ${floor}`);
      // A lowest far under this floor is another river's valley, which the
      // scan out to the flood can reach into.
      if (height < floor - channelDepth(flow)) continue;
      // Off the station the flow is read between it and a neighbour.
      const least = Math.min(
        flow,
        joined.has(k) ? flowOf(k + 1) : flow,
        joined.has(k - 1) ? flowOf(k - 1) : flow,
      );
      const channel = unit(sum(station(k), scaled(way, metres / R)));
      const river = waterAt(network, channel).river;
      assert.ok(river >= riverWidth(least) - 1e-6, `${river} at ${metres} m`);
    }
    assert.ok(full > 10);
  });

  it('cuts only its bed where the ground already lies under its water', () => {
    const k = Array.from({ length: count }, (_, at) => at).find(
      (at) => flowOf(at) >= network.full && waterOf(at) > 50,
    );
    assert.ok(k !== undefined);
    const low = waterOf(k) - 40;
    const shaped = lowestAcross(k, (p) => carved(network, p, low)).height;
    assert.ok(shaped < low);
    assert.ok(shaped >= low - channelDepth(flowOf(k)) - 1e-6);
  });

  it('leaves out a valley narrower than the relief drawn, all but its core', () => {
    let kept = 0;
    for (let k = 0; k < count; k += 1) {
      const p = station(k);
      const flow = flowOf(k);
      if (flow <= 0) continue;
      const shaped = carved(network, p, cone(p), 1e7);
      assert.ok(shaped < waterOf(k), `${shaped} over ${waterOf(k)}`);
      // Six shores out from the channel, wherever it meanders, is past the
      // widest core, and has to be inside the reach.
      const beyond = 6 * shoreOf(flow) + SCAN.finds;
      if (beyond - floodOf(flow) > 2500) continue;
      const { way, metres } = lowestAcross(
        k,
        (at) => carved(network, at, 1e4),
        SCAN.finds,
      );
      const out = metres + beyond;
      if (out > 2500) continue;
      const beside = unit(sum(p, scaled(way, out / R)));
      const fine = carved(network, beside, cone(beside));
      const coarse = carved(network, beside, cone(beside), 1e7);
      if (fine < cone(beside) && coarse === cone(beside)) kept += 1;
    }
    assert.ok(kept > 5, `${kept} valleys left out beside their cores`);
  });

  it('answers no water away from every river and lake', () => {
    const dry = unit(sum(MIDDLE, [0, 0, 5]));
    assert.deepEqual(waterAt(network, dry), { river: 0, lake: null });
  });
});
