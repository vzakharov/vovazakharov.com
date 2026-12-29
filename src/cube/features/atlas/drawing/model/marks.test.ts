import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Deed, GameAt } from '@/cube/entities/ledger';

import { centredOn } from '../../chart';
import type { Ends } from './ends';
import { doneFrom, marksOf } from './marks';

const SIZE = { width: 200, height: 100 };
const ROOM = { x: 10n, y: 20n };
const NONE: Ends = { hole: null, landing: null };

const DRAWING: Deed = { about: 'drawing' };
const scoreOn = (machine: string): Deed => ({
  about: 'scores',
  machine,
  text: 'jump by touch',
});

/** Floor 9 about the middle of `ROOM`, `side` pixels a room. */
const view = (side = 20) =>
  centredOn({ n: 9, ...ROOM }, { u: 0.5, v: 0.5 }, side);

describe('what the player has left on a floor', () => {
  it('is given floor by floor', () => {
    const deeds = new Map([
      ['9/10/20', [DRAWING, DRAWING, scoreOn('9/10/20/1')]],
      ['8/1/2', [scoreOn('8/1/2/0')]],
    ]);
    const on = doneFrom({ deeds: () => deeds, isHeld: () => true });
    assert.deepEqual(
      [9, 8, 7].map((n) => on(n)),
      [
        [{ ...ROOM, left: ['drawing', 'scores'] }],
        [{ x: 1n, y: 2n, left: ['scores'] }],
        [],
      ].map((done) => ({ done, isWhole: true })),
    );
  });

  it('has a score only while a machine holds its game, once that is known', () => {
    const machines = ['9/10/20/0', '9/10/20/1'];
    const deeds = new Map([['9/10/20', machines.map((on) => scoreOn(on))]]);
    /** What is marked on floor 9, where the first machine is gone and the second holds the game or not. */
    const marked = (isStill: boolean | undefined) => {
      const isHeld = ({ machine }: GameAt) =>
        machine === machines[0] ? false : isStill;
      const { done, isWhole } = doneFrom({ deeds: () => deeds, isHeld })(9);
      return [done.flatMap(({ left }) => left), isWhole];
    };
    assert.deepEqual(marked(true), [['scores'], true]);
    assert.deepEqual(marked(false), [[], true]);
    assert.deepEqual(marked(undefined), [[], false]);
  });
});

/** What a map of `side` pixels a room marks a landing in `room` with. */
const landingIn = (room = ROOM, side?: number) =>
  marksOf([], { ...NONE, landing: room }, [], view(side), SIZE);

describe('the marks of a map', () => {
  it('stand in the middle of their room, side by side, the landing among them', () => {
    const done = [{ ...ROOM, left: ['drawing', 'scores'] as const }];
    const marks = marksOf(done, { ...NONE, landing: ROOM }, [], view(), SIZE);
    assert.deepEqual(marks, [
      { mark: 'landing', centre: { x: 90, y: 50 }, across: 10 },
      { mark: 'drawing', centre: { x: 100, y: 50 }, across: 10 },
      { mark: 'scores', centre: { x: 110, y: 50 }, across: 10 },
    ]);
  });

  it('have a restroom beside what the player has left in it', () => {
    const done = [{ ...ROOM, left: ['drawing'] as const }];
    const other = { ...ROOM, x: 12n };
    const marks = marksOf(done, NONE, [ROOM, other], view(), SIZE);
    assert.deepEqual(
      marks.map(({ mark, centre }) => [mark, centre.x]),
      [
        ['restroom', 95],
        ['drawing', 105],
        ['restroom', 140],
      ],
    );
  });

  it('have the hole in its own quarter', () => {
    const hole = { ...ROOM, quarter: { qx: 1, qy: 0 } as const };
    const [mark, ...rest] = marksOf([], { ...NONE, hole }, [], view(), SIZE);
    assert.deepEqual(mark?.centre, { x: 105, y: 45 });
    assert.deepEqual(rest, []);
  });

  it('keep a size to be made out at, however far the map is zoomed', () => {
    assert.deepEqual(
      [0.01, 40, 96].map((side) => landingIn(ROOM, side)[0]?.across),
      [10, 20, 32],
    );
  });

  it('are left out once none of them is on the canvas', () => {
    // The canvas ends 100 pixels, five rooms, east of the middle.
    assert.deepEqual(
      [15n, 16n].map((x) => landingIn({ ...ROOM, x }).length),
      [1, 0],
    );
  });
});
