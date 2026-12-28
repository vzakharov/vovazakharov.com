import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type GridSquare, squareKey } from '@/cube/entities/world';

import { squaresAbout } from './squares-about';

const nowhere = (): GridSquare[] => [];

const keysAbout = (...asked: Parameters<typeof squaresAbout>) =>
  squaresAbout(...asked).map((square) => squareKey(square));

describe('squaresAbout', () => {
  it('is the square of a room, then the eight round it', () => {
    const [own, ...round] = keysAbout([{ n: 9, x: 40n, y: 90n }], nowhere);
    assert.equal(own, '9/2/5');
    assert.deepEqual(
      round.toSorted(),
      ['1/4', '1/5', '1/6', '2/4', '2/6', '3/4', '3/5', '3/6'].map(
        (at) => `9/${at}`,
      ),
    );
  });

  it('names none past the edge of a floor', () => {
    assert.deepEqual(keysAbout([{ n: 3, x: 2n, y: 1n }], nowhere), ['3/0/0']);
    assert.deepEqual(
      keysAbout([{ n: 6, x: 31n, y: 31n }], nowhere).toSorted(),
      ['6/0/0', '6/0/1', '6/1/0', '6/1/1'],
    );
  });

  it('names each once, those rooms are in before any other', () => {
    const rooms = [
      { n: 9, x: 40n, y: 90n },
      { n: 9, x: 41n, y: 90n },
      { n: 9, x: 48n, y: 90n },
    ];
    const keys = keysAbout(rooms, nowhere);
    assert.deepEqual(keys.slice(0, 2), ['9/2/5', '9/3/5']);
    assert.equal(keys.length, 12);
    assert.equal(new Set(keys).size, 12);
  });

  it('ends on what the portals of the rooms’ own squares lead to, and round it', () => {
    const far = { n: 6, at: { x: 0n, y: 0n } };
    const asked: string[] = [];
    const keys = keysAbout([{ n: 9, x: 40n, y: 90n }], (square) => {
      asked.push(squareKey(square));
      return [far];
    });
    assert.deepEqual(asked, ['9/2/5']);
    assert.deepEqual(keys.slice(9), ['6/0/0', '6/1/0', '6/0/1', '6/1/1']);
  });
});
