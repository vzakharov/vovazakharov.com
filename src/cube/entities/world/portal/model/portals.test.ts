import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  headCount,
  type Listed,
  membersOf,
  portalCount,
  PORTALS,
} from '../../floor';
import { maze, type RolledMaze, squareHolding, squareKey } from '../../maze';
import { wallsOf } from '../../maze/index.test-only';
import { METRO_LAYOUT } from '../../metro';
import { isRoom } from '../../room';
import {
  ledTo,
  type Portal,
  portalAt,
  portalLaw,
  portalNumbered,
  portalsOf,
  portalTarget,
  shutUntil,
  squaresLedTo,
} from './portals';

const SEEDS = ['1', '8675309', '42'];
const { first, last, periodMs } = PORTALS;

/** A clock reading inside period `epoch`. */
const during = (epoch: number): number => epoch * periodMs + 1234;

describe('the portals of a floor', () => {
  for (const seed of SEEDS) {
    for (let n: number = first; n <= 8; n += 1) {
      it(`seed ${seed}, floor ${n}: each stands on a plain wall of its own`, () => {
        const rolled = maze({ seed, maze: 0 });
        const listed = portalsOf(rolled, n);
        assert.equal(BigInt(listed.length), portalCount(n));
        const found: Portal[] = [];
        for (const { kind, across, x, y } of wallsOf(rolled, n)) {
          const portal = portalAt(rolled, {
            n,
            x,
            y,
            isEast: across === 'east',
          });
          if (portal === null) continue;
          assert.equal(kind, 'wall', `portal ${portal.number}`);
          found.push(portal);
        }
        const byNumber = (a: Portal, b: Portal) => Number(a.number - b.number);
        assert.deepEqual(found.toSorted(byNumber), listed);
        for (const [index, { number }] of listed.entries()) {
          assert.equal(number, BigInt(index));
        }
      });
    }
  }

  it('none off the floors that hold them, or on the outer boundary', () => {
    const rolled = maze({ seed: '1', maze: 0 });
    assert.equal(portalAt(rolled, { n: 5, x: 3n, y: 3n, isEast: true }), null);
    assert.equal(portalAt(rolled, { n: 6, x: 31n, y: 3n, isEast: true }), null);
    assert.equal(
      portalAt(rolled, { n: 6, x: 3n, y: -1n, isEast: false }),
      null,
    );
    assert.deepEqual(portalsOf(rolled, 5), []);
    assert.throws(() => portalsOf(rolled, 30), RangeError);
    assert.throws(() => portalNumbered(rolled, 6, 2n), RangeError);
  });

  it('a deep portal is found again from its wall', () => {
    const rolled = maze({ seed: '20261114', maze: 0 });
    for (const n of [20, 40, 65, last]) {
      const count = portalCount(n);
      for (const number of [0n, count / 3n, count - 1n]) {
        const portal = portalNumbered(rolled, n, number);
        assert.deepEqual(portalAt(rolled, portal.wall), portal);
      }
    }
  });

  it('the same in a world rolled afresh', () => {
    const [a, b] = [
      maze({ seed: '42', maze: 0 }),
      maze({ seed: '42', maze: 0 }),
    ];
    assert.deepEqual(portalsOf(a, 9), portalsOf(b, 9));
    const portal = portalNumbered(a, 20, 5n);
    for (let epoch = 0; epoch < 50; epoch += 1) {
      assert.deepEqual(
        portalTarget(a, portal, 1, during(epoch)),
        portalTarget(b, portal, 1, during(epoch)),
      );
    }
  });
});

/** Head `number` of floor `n` and its members on floors down to `deepest`. */
function familyDownTo(n: number, number: bigint, deepest: number): Listed[] {
  const members = Array.from(
    { length: deepest - n },
    (_, i) => n + 1 + i,
  ).flatMap((m) => {
    const { first: start, step, count } = membersOf({ n, number }, m);
    return Array.from({ length: Number(count) }, (_, i) => ({
      n: m,
      number: headCount(m) + start + BigInt(i) * step,
    }));
  });
  return [{ n, number }, ...members];
}

/** The floor `portal` leads to at `ms`, null while it is shut. */
const floorAt = (rolled: RolledMaze, portal: Listed, ms: number) =>
  ledTo(rolled, portal, ms)?.n ?? null;

describe('where a portal leads', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}: a family leads to one portal a minute, which alone is shut`, () => {
      const rolled = maze({ seed, maze: 0 });
      for (let n: number = first; n <= 7; n += 1) {
        for (let number = 0n; number < headCount(n); number += 1n) {
          const family = familyDownTo(n, number, 10);
          for (let epoch = 0; epoch < 12; epoch += 1) {
            const ms = during(epoch);
            const targets = family.map((p) => ledTo(rolled, p, ms));
            const open = targets.filter((target) => target !== null);
            const [far] = open;
            assert.ok(far !== undefined, `family ${n}/${number}`);
            for (const target of open) assert.deepEqual(target, far);
            assert.equal(ledTo(rolled, far, ms), null);
            for (const [i, portal] of family.entries()) {
              const isShut = targets[i] === null;
              const isFar: boolean =
                portal.n === far.n && portal.number === far.number;
              assert.equal(isShut, isFar);
            }
          }
        }
      }
    });
  }

  it('leads a member to a sibling on its own floor, while the family is there', () => {
    const rolled = maze({ seed: '8675309', maze: 0 });
    const head = { n: 6, number: 0n };
    const epoch = Array.from({ length: 400 }, (_, i) => i).find(
      (i) => floorAt(rolled, head, during(i)) === 8,
    );
    assert.ok(epoch !== undefined, 'the family never stood on floor 8');
    const ms = during(epoch);
    const siblings = familyDownTo(6, 0n, 8).filter(({ n }) => n === 8);
    assert.ok(siblings.length > 1);
    const led = siblings.map((p) => floorAt(rolled, p, ms));
    assert.equal(led.filter((floor) => floor === null).length, 1);
    assert.deepEqual(new Set(led), new Set([null, 8]));
  });

  it('a family holds its floor for a minute, every family turning on the same tick', () => {
    const rolled = maze({ seed: '1', maze: 0 });
    const heads = [0n, 1n, 2n, 3n].map((number) => ({ n: 12, number }));
    const at = (ms: number) => heads.map((head) => floorAt(rolled, head, ms));
    assert.deepEqual(at(7 * periodMs), at(8 * periodMs - 1));
    const turned = Array.from({ length: 20 }, (_, i) => i).filter((epoch) => {
      const [before, after] = [at(during(epoch)), at(during(epoch + 1))];
      return before.some((floor, i) => floor !== after[i]);
    });
    assert.ok(turned.length > 10, `turned in ${turned.length} of 20 minutes`);
  });

  it('a floor-20 family is home half the minutes, and drops 7 floors most often otherwise', () => {
    const rolled = maze({ seed: '8675309', maze: 0 });
    // Head 0 has a member on every floor below, so it rolls the law unlimited.
    const head = { n: 20, number: 0n };
    const drops = new Map<number, number>();
    const epochs = 4000;
    let home = 0;
    for (let epoch = 0; epoch < epochs; epoch += 1) {
      const floor = floorAt(rolled, head, during(epoch));
      if (floor === null) home += 1;
      else drops.set(floor - 20, (drops.get(floor - 20) ?? 0) + 1);
    }
    assert.ok(Math.abs(home / epochs - 0.5) < 0.03, `home: ${home / epochs}`);
    const share = (drop: number) => (drops.get(drop) ?? 0) / (epochs - home);
    // The model's law over the 46 floors below 20.
    assert.ok(Math.abs(share(7) - 0.2893) < 0.035, `seven: ${share(7)}`);
    assert.ok(Math.abs(share(6) - 0.1286) < 0.03, `six: ${share(6)}`);
    assert.ok(Math.abs(share(14) - 0.0733) < 0.02, `fourteen: ${share(14)}`);
    assert.ok(share(1) < 0.015, `one: ${share(1)}`);
  });

  it('steps into the room beyond the far wall, a shut portal’s', () => {
    const rolled = maze({ seed: '42', maze: 0 });
    for (const portal of portalsOf(rolled, 8)) {
      for (const toward of [1, -1] as const) {
        const ms = during(3);
        const target = portalTarget(rolled, portal, toward, ms);
        if (target === null) continue;
        const { portal: far, room } = target;
        assert.ok(isRoom(room.n, room.x, room.y));
        assert.equal(room.n, far.wall.n);
        const { isEast, ...wall } = far.wall;
        const beyond = isEast
          ? { ...wall, x: wall.x + 1n }
          : { ...wall, y: wall.y + 1n };
        assert.deepEqual(room, toward === 1 ? beyond : wall);
        assert.equal(
          portalTarget(rolled, far, toward === 1 ? -1 : 1, ms),
          null,
        );
      }
    }
  });
});

describe('when a shut portal opens', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}: at the first minute its family turns from it`, () => {
      const rolled = maze({ seed, maze: 0 });
      for (const portal of [...portalsOf(rolled, 7), ...portalsOf(rolled, 8)]) {
        const {
          number,
          wall: { n },
        } = portal;
        const listed = { n, number };
        for (let epoch = 0; epoch < 6; epoch += 1) {
          const ms = during(epoch);
          const until = shutUntil(rolled, portal, ms);
          assert.ok(until !== null);
          if (floorAt(rolled, listed, ms) !== null) {
            assert.equal(until, ms);
            continue;
          }
          assert.equal(until % periodMs, 0);
          assert.ok(until > ms);
          for (let t = ms; t < until; t += periodMs) {
            assert.equal(floorAt(rolled, listed, t), null);
          }
          assert.notEqual(floorAt(rolled, listed, until), null);
        }
      }
    });
  }
});

describe('portalLaw', () => {
  it("names every portal wall of the first two floors with portals, and the metro's layout", () => {
    const rolled = maze({ seed: '8675309', maze: 0 });
    const named = portalLaw(rolled).split(',');
    const walls = [first, first + 1].flatMap((n) => portalsOf(rolled, n));
    assert.equal(named.length, walls.length + 1);
    for (const { wall } of walls) {
      const side = wall.isEast ? 'E' : 'S';
      assert.ok(named.includes(`${wall.n}/${wall.x}/${wall.y}${side}`));
    }
    assert.ok(named.includes(`metro ${METRO_LAYOUT}`));
  });

  it('differs between worlds whose portals stand apart', () => {
    const [one, other] = SEEDS.map((seed) =>
      portalLaw(maze({ seed, maze: 0 })),
    );
    assert.notEqual(one, other);
  });
});

describe('a deep floor’s portals', () => {
  it('are each laid, near side and far, in no time', () => {
    const rolled = maze({ seed: '20261114', maze: 0 });
    const count = portalCount(last - 1);
    const probes = 12;
    const start = performance.now();
    for (let i = 1; i <= probes; i += 1) {
      const portal = portalNumbered(
        rolled,
        last - 1,
        (count * BigInt(i)) / 13n,
      );
      const far = portalTarget(rolled, portal, 1, during(i))?.portal;
      assert.notDeepEqual(far, portal);
    }
    const ms = (performance.now() - start) / probes;
    assert.ok(ms < 600, `${ms} ms a portal and its target`);
  });
});

describe('squaresLedTo', () => {
  const rolled = maze({ seed: '42', maze: 0 });
  const epochMs = during(77);

  it('holds the room each portal of a square leads to, and nothing more', () => {
    const n = 8;
    const led = new Map<string, Set<string>>();
    for (const portal of portalsOf(rolled, n)) {
      const target = portalTarget(rolled, portal, -1, epochMs);
      if (target === null) continue;
      const from = squareKey(squareHolding(portal.wall));
      const to = squareKey(squareHolding(target.portal.wall));
      led.set(from, (led.get(from) ?? new Set()).add(to));
    }
    assert.ok(led.size > 0);
    for (const x of [0n, 1n, 2n, 3n, 4n, 5n, 6n, 7n]) {
      for (const y of [0n, 1n, 2n, 3n, 4n, 5n, 6n, 7n]) {
        const square = { n, at: { x, y } };
        assert.deepEqual(
          squaresLedTo(rolled, square, epochMs)
            .map((far) => squareKey(far))
            .toSorted(),
          [...(led.get(squareKey(square)) ?? [])].toSorted(),
        );
      }
    }
  });

  it('is none on a floor without portals', () => {
    const square = { n: 5, at: { x: 0n, y: 0n } };
    assert.deepEqual(squaresLedTo(rolled, square, epochMs), []);
  });
});
