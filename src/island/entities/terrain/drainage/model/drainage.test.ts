import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { arc, R, type Vec3 } from '@/island/shared/globe';

import { waterAt } from './carve';
import { course, deltaArms, worldBends } from './course';
import { buildDrainage, NOWHERE, SECONDS_A_YEAR, shed } from './drainage';
import {
  cellArea,
  cellCount,
  cellGrounds,
  cellPoint,
  neighbours,
} from './drainage-grid';
import { riverNetwork } from './network';
import { lakes, reaches } from './reaches';

const LEVEL = 5;
const MIDDLE: Vec3 = [1, 0.3, 0.2];

/**
 * A round continent whose ground climbs from the coast to a ring of ridge and
 * falls again to a bowl in its middle, the ridge notched lowest to one side.
 */
function bowl(p: Vec3): number {
  const d = arc(p, MIDDLE);
  if (d > 0.6) return -1000;
  const notch = 200 * (1 + p[2]);
  return 50 + (1000 + notch) * (1 - Math.abs(d - 0.3) / 0.3);
}

/** The bowl's ground per cell, every cell read. */
const GROUND = cellGrounds(LEVEL, bowl, () => 0);

const drainage = buildDrainage(GROUND, LEVEL);
const LEAST = 50;

describe("a world's drainage", () => {
  it('every cell has seven or eight cells around it, itself not among them', () => {
    const ring = new Int32Array(8);
    for (let cell = 0; cell < cellCount(3); cell += 1) {
      const count = neighbours(3, cell, ring);
      assert.ok(count === 7 || count === 8, `cell ${cell} has ${count}`);
      assert.ok(!ring.subarray(0, count).includes(cell));
    }
  });

  it('every land cell stands above the cell it drains to, down to the sea', () => {
    const { surface, receiver, order, ground } = drainage;
    assert.ok(order.length > 100);
    for (const cell of order) {
      const to = receiver[cell] ?? NOWHERE;
      assert.notEqual(to, NOWHERE);
      assert.ok((surface[cell] ?? 0) > (surface[to] ?? 0));
      assert.ok((surface[cell] ?? 0) >= (ground[cell] ?? 0));
    }
  });

  it('a flooded bowl is one lake with one outlet', () => {
    const found = lakes(drainage);
    assert.equal(found.length, 1);
    const [lake] = found;
    assert.ok(lake && lake.cells.length > 5);
    const inside = new Set(lake.cells);
    const leavingTo = new Set(
      lake.cells
        .map((cell) => drainage.receiver[cell] ?? NOWHERE)
        .filter((to) => !inside.has(to)),
    );
    assert.deepEqual([...leavingTo], [lake.outlet]);
    for (const cell of lake.cells) {
      assert.ok((drainage.surface[cell] ?? 0) >= lake.shore);
      assert.ok((drainage.surface[cell] ?? 0) < lake.shore + 1);
    }
  });

  it('a bowl the air empties before it fills holds a smaller lake that spills nowhere', () => {
    const [full] = lakes(drainage);
    const thirsty = buildDrainage(GROUND, LEVEL, {
      shed: () => ({ runoff: 300, loss: 3000 }),
    });
    const found = lakes(thirsty);
    assert.equal(found.length, 1);
    const [closed] = found;
    assert.ok(closed && full && closed.cells.length < full.cells.length);
    assert.equal(closed.outlet, NOWHERE);
    assert.ok(closed.shore < full.shore);
    const { receiver, surface, ground } = thirsty;
    const under = new Set(closed.cells);
    for (const cell of full.cells) {
      const to = receiver[cell] ?? NOWHERE;
      if (under.has(cell)) assert.equal(to, NOWHERE);
      else assert.ok((surface[cell] ?? 0) > (surface[to] ?? 0));
    }
    assert.ok(full.cells.every((cell) => receiver[cell] !== full.outlet));
    assert.ok(
      closed.cells.every((cell) => (ground[cell] ?? 0) <= closed.shore),
    );
  });

  it('a bowl with hardly any water ends its rivers in a dry pan', () => {
    const parched = buildDrainage(GROUND, LEVEL, {
      shed: () => ({ runoff: 5, loss: 3000 }),
    });
    assert.equal(lakes(parched).length, 0);
    const ends = reaches(parched, 0.5).map((r) => r.into);
    assert.ok(ends.includes('pan'));
  });

  it('cold wet ground sheds most of its rain and a hot desert nearly none', () => {
    assert.ok(shed(1500, 2).runoff > 0.85 * 1500);
    assert.ok(shed(100, 28).runoff < 0.01 * 100);
    assert.ok(shed(2500, 26).runoff > shed(1200, 26).runoff);
    assert.ok(shed(100, 28).loss > 10 * shed(1500, 2).loss);
  });

  it('wandering moves the paths across a lake and keeps every cell falling', () => {
    const wandered = buildDrainage(GROUND, LEVEL, {
      wander: (cell) => (cell % 2 === 0 ? 0.9 : -0.9),
    });
    assert.notDeepEqual(wandered.receiver, drainage.receiver);
    for (const cell of wandered.order) {
      const to = wandered.receiver[cell] ?? NOWHERE;
      assert.ok((wandered.surface[cell] ?? 0) > (wandered.surface[to] ?? 0));
    }
  });

  it('a cell carries its own rain and the sum of what drains into it', () => {
    const { receiver, discharge, order } = drainage;
    const entering = new Float64Array(receiver.length);
    for (const cell of order) {
      const to = receiver[cell] ?? NOWHERE;
      entering[to] = (entering[to] ?? 0) + (discharge[cell] ?? 0);
    }
    let fallen = 0;
    for (const cell of order) {
      const own = cellArea(LEVEL, cell) / SECONDS_A_YEAR;
      fallen += own;
      const carried = discharge[cell] ?? 0;
      assert.ok(
        Math.abs(carried - own - (entering[cell] ?? 0)) <= 1e-4 * carried,
      );
    }
    let reachingSea = 0;
    for (const [cell, to] of receiver.entries()) {
      if (to === NOWHERE) reachingSea += discharge[cell] ?? 0;
    }
    assert.ok(Math.abs(reachingSea - fallen) <= 1e-3 * fallen);
  });

  it('every reach ends lower than it starts, in the sea, a lake or a river', () => {
    const found = reaches(drainage, LEAST);
    assert.ok(found.length > 3);
    const starts = new Set(found.map(({ cells }) => cells[0]));
    const lake = new Set(lakes(drainage).flatMap((l) => l.cells));
    for (const { cells, into } of found) {
      const first = cells[0] ?? NOWHERE;
      const last = cells.at(-1) ?? NOWHERE;
      assert.ok((drainage.surface[first] ?? 0) > (drainage.surface[last] ?? 0));
      if (into === 'sea') assert.equal(drainage.receiver[last], NOWHERE);
      if (into === 'lake') assert.ok(lake.has(last));
      if (into === 'river') assert.ok(starts.has(last));
    }
    assert.ok(found.some(({ into }) => into === 'lake'));
    assert.ok(found.some(({ into }) => into === 'sea'));
  });

  it('the same world gives the same network and the same courses', () => {
    const again = buildDrainage(GROUND, LEVEL);
    assert.deepEqual(again.receiver, drainage.receiver);
    assert.deepEqual(again.discharge, drainage.discharge);
    const reach = reaches(drainage, LEAST).find((r) => r.into === 'sea');
    assert.ok(reach);
    const drawn = course(LEVEL, reach, worldBends('1'));
    assert.deepEqual(course(LEVEL, reach, worldBends('1')), drawn);
    assert.notDeepEqual(course(LEVEL, reach, worldBends('2')), drawn);
    assert.ok(drawn.length > reach.cells.length);
    assert.equal(deltaArms(LEVEL, reach, worldBends('1'), 1e-6).length, 2);
    assert.equal(deltaArms(LEVEL, reach, worldBends('1'), 1e9).length, 0);
  });

  it('the open sea goes unread, and no land with it', () => {
    const level = 7;
    let read = 0;
    const grounds = cellGrounds(
      level,
      (p) => {
        read += 1;
        return bowl(p);
      },
      (p) => R * (0.6 - arc(p, MIDDLE)),
    );
    assert.ok(read < cellCount(level) / 4, `${read} cells read`);
    for (const [cell, ground] of cellGrounds(level, bowl, () => 0).entries())
      if (ground > 0) assert.equal(grounds[cell], ground);
      else assert.ok((grounds[cell] ?? 0) <= 0);
  });

  it('rims a lake with the cells around it that stand over its shore', () => {
    const [lake] = lakes(drainage);
    assert.ok(lake);
    const network = riverNetwork(drainage, LEVEL, '7', LEAST);
    const { lakeCells, lakeGrounds, rimCells, rimShores } = network;
    assert.deepEqual(
      [...lakeGrounds],
      Array.from(lakeCells, (cell) => drainage.ground[cell]),
    );
    const under = new Set(lakeCells);
    const rims = new Set(rimCells);
    assert.ok(rims.size > 5);
    for (const [slot, cell] of rimCells.entries()) {
      assert.ok(!under.has(cell));
      assert.ok((drainage.ground[cell] ?? 0) > (rimShores[slot] ?? 0));
      const { lake: level } = waterAt(network, cellPoint(LEVEL, cell, 0, 0));
      assert.equal(level, rimShores[slot]);
    }
    assert.ok(!rims.has(lake.outlet));
    const ring = new Int32Array(8);
    for (const cell of lakeCells) {
      for (const next of ring.subarray(0, neighbours(LEVEL, cell, ring))) {
        const below = (drainage.ground[next] ?? 0) <= lake.shore;
        assert.ok(under.has(next) || rims.has(next) || below);
      }
    }
  });
});
