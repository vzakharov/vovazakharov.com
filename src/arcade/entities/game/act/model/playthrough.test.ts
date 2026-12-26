import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { bodiesSeen, TELL_NOBODY } from '../../engine';
import { designsOf, doorsIn } from './designs';
import { fidgeting } from './fidgeting.test-kit';
import { type Bare, bareOf } from './outcome';
import { type Passage, PASSING } from './passage';
import { type Playthrough, playthroughOf } from './playthrough';
import { type Presses, pressesRead, pressing } from './presses';
import { completeScript, readScript } from './script';

const begun = (text: string, seed: number): Playthrough<Bare> => {
  const script = completeScript(readScript(text));
  assert.ok('acts' in script);
  const acts = bareOf(designsOf(script) ?? []);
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
    const { buffer } = play.now().board;
    const world = createHash('sha1').update(new Uint8Array(buffer));
    told.push(
      JSON.stringify([
        heard,
        play.standing(),
        play.notice(),
        play.passage()?.way,
        world.digest('hex'),
      ]),
    );
  }
  return told;
}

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
    assert.deepEqual(play.notice(), { tells: 'card', ticks: 5000 });
    assert.equal(play.standing().ticks, 0);
    assert.ok(!play.isOver());
  });
});

/** Whether the thing that has the door is where `passage` goes through it. */
const isAtDoor = ({ outside, door }: Passage<Bare>): boolean =>
  bodiesSeen(outside.board).some(
    ({ kind, x, y }) =>
      doorsIn(outside.act.game.design).includes(kind) &&
      Math.abs(x - door.x) < 1 &&
      Math.abs(y - door.y) < 1,
  );

describe('a way through a door', () => {
  const play = begun(
    'hunt by enter (hunt by touch as walk in open) as walk in open #2',
    5,
  );
  const hands = fidgeting(11);
  /** Each tick of a play that goes in and out twice. */
  const seen: Array<{
    passage: (Passage<Bare> & { isThere: boolean }) | null;
    tells: string | undefined;
    told: string[];
    ticks: number;
  }> = [];
  for (let gone = 0; gone < 4 && play.ticks() < LONGEST; ) {
    const told: string[] = [];
    const wasOn = play.passage() !== null;
    play.tick(hands(play.ticks()), (what) => {
      told.push(what);
    });
    const passage = play.passage();
    gone += Number(wasOn && passage === null);
    seen.push({
      passage: passage && { ...passage, isThere: isAtDoor(passage) },
      tells: play.notice()?.tells,
      told,
      ...pick(play.standing(), 'ticks'),
    });
  }
  const begins = seen.flatMap(({ passage, told }) =>
    passage?.ticks === 0 ? [{ ...passage, told }] : [],
  );

  it('leads in and out by turns, and is told of as it begins', () => {
    assert.deepEqual(
      begins.map(({ way, told }) => [
        way,
        ...['enter', 'leave'].filter((what) => told.includes(what)),
      ]),
      [
        ['in', 'enter'],
        ['out', 'leave'],
        ['in', 'enter'],
        ['out', 'leave'],
      ],
    );
  });

  it('takes a while, in which nothing goes on or is told', () => {
    const on = seen.filter(({ passage }) => passage !== null);
    assert.equal(on.length, 4 * PASSING);
    for (const [nth, { passage, told, ticks }] of on.entries()) {
      if (passage?.ticks === 0) continue;
      assert.deepEqual(told, []);
      assert.equal(ticks, on[nth - 1]?.ticks);
    }
  });

  it('is through the thing that has the door, and back to that place', () => {
    for (const { way, isThere } of begins) {
      if (way === 'in') assert.ok(isThere);
    }
    const [first, second, third, fourth] = begins.map(({ door }) => door);
    assert.deepEqual([first, third], [second, fourth]);
  });

  it('leads to a reminder the first time alone, and never to a card', () => {
    const tells = seen.flatMap(({ tells: now }, nth) =>
      now === undefined || seen[nth - 1]?.tells === now ? [] : [now],
    );
    assert.deepEqual(tells, ['card', 'reminder']);
  });
});
