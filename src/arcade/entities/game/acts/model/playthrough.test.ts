import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import { chanceAt } from '@/arcade/shared/chance';

import { type Game, gameOf, TELL_NOBODY } from '../../engine';
import { type Designed, designsOf } from './designs';
import { type Playthrough, playthroughOf } from './playthrough';
import { type Presses, pressesRead, pressing } from './presses';
import { completeScript, readScript } from './script';

/** An act nobody looks at. */
type Bare = { game: Game; inside: Bare | null };

const bare = ({ design, inside }: Designed): Bare => ({
  game: gameOf(design),
  inside: inside && bare(inside),
});

const begun = (text: string, seed: number): Playthrough<Bare> => {
  const script = completeScript(readScript(text));
  assert.ok('acts' in script);
  const acts = (designsOf(script) ?? []).map((one) => bare(one));
  return playthroughOf({ acts, seed, hasCards: true });
};

/** Longer than anybody here lasts. */
const LONGEST = 30 * 60 * 30;

/** Everything there is to tell two plays apart by, at each tick of `play` to its end. */
function played(
  play: Playthrough<Bare>,
  hands: (tick: number) => number,
): string[] {
  const told: string[] = [];
  while (!play.isOver() && play.ticks() < LONGEST) {
    const heard: unknown[] = [];
    play.tick(hands(play.ticks()), (...what) => {
      heard.push(what);
    });
    const { buffer } = play.now().world;
    const world = createHash('sha1').update(new Uint8Array(buffer));
    told.push(
      JSON.stringify([
        heard,
        play.standing(),
        play.cardFor(),
        world.digest('hex'),
      ]),
    );
  }
  return told;
}

/** Somebody who presses whatever comes to hand, a new thing about four times a second. */
const fidgeting =
  (seed: number) =>
  (tick: number): number =>
    Math.floor(chanceAt(seed, Math.floor(tick / 7)) * 32);

const GAMES = [
  'hunt by shoot against marchers as rail in open #7',
  'gather by touch against hunters as walk in open then hunt by shoot as rail in open #3',
  'gather by enter (gather by touch against drifters as walk in open) against patrols as walk in maze #1',
];

describe('playthroughOf', () => {
  for (const text of GAMES) {
    it(`plays the same from the coin to the end by the same presses: ${text}`, () => {
      const { note, presses } = pressing();
      const first = begun(text, 5);
      const hands = fidgeting(11);
      const told = played(first, (tick) => {
        const input = hands(tick);
        note(input);
        return input;
      });
      assert.ok(first.isOver());
      assert.ok(first.standing().ticks > 0);
      const again = (log: Presses): string[] =>
        played(begun(text, 5), pressesRead(log));
      assert.deepEqual(again(presses), told);
      assert.notDeepEqual(again([]), told);
    });
  }

  it('stands before its card until the button is pressed, and is never over there', () => {
    const play = begun(GAMES[0] ?? '', 5);
    for (let nth = 0; nth < 5000; nth += 1) play.tick(0, TELL_NOBODY);
    assert.equal(play.cardFor(), 5000);
    assert.equal(play.standing().ticks, 0);
    assert.ok(!play.isOver());
  });
});
