import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { designsOf, everyAct } from './designs';
import { bareOf } from './outcome';
import { completeScript, readScript } from './script';

/**
 * How big the board of each act of `text` is, one behind a door as well; null
 * where its words do not go together. Throws where a world holds no such game.
 */
function boardsOf(text: string): string[] | null {
  const script = completeScript(readScript(text));
  if (!('acts' in script)) return null;
  return everyAct(bareOf(designsOf(script) ?? [])).map(
    ({ game: { wide, tall } }) => `${String(wide)}x${String(tall)}`,
  );
}

const numbersTo = (last: number): string[] =>
  Array.from({ length: last }, (_, nth) => String(nth + 1));

describe('designsOf', () => {
  it('has a small board that is to be long and vast be as long as the one and as deep as the other', () => {
    assert.deepEqual(boardsOf('2432'), ['64x24']);
    assert.deepEqual(boardsOf('2506'), ['56x26']);
  });

  it('comes to one size of board, which a world holds, whichever of the two is said first', () => {
    // The two that make a board small enough to be asked for both.
    for (const said of ['settle', 'guard by row']) {
      const boards = numbersTo(200).flatMap((number) => {
        const [one, other] = ['long and vast', 'vast and long'].map((twists) =>
          boardsOf(`${said} with ${twists} #${number}`),
        );
        assert.deepEqual(one, other, `${said} #${number}`);
        return one ?? [];
      });
      assert.ok(boards.length > 100, `${said} is hardly ever long and vast`);
    }
  });

  it('comes to no game that a world does not hold, whatever the number', () => {
    // The dice of a few run into a corner, and say no game at all.
    const games = numbersTo(2600).filter((number) => boardsOf(number) !== null);
    assert.ok(games.length > 2000, `${String(games.length)} say a game`);
  });
});
