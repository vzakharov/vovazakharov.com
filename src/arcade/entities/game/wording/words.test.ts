import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { type Design, isFaller, YOU } from '../design';
import { compile, complete, invent, readSentence } from '../grammar';
import { type CardLine, type Words, wordsOf } from '.';
import { WAYS_DOWN } from './line';

const DRAWABLE = /^(?:[\d !%&',./:?A-Z]|-)+$/;

type Told = { design: Design; words: Words };

function toldAt(n: number): Told[] {
  const rolls = rollsOf(String(n));
  const genome = invent(rolls);
  const design = genome === null ? null : compile(genome, rolls);
  if (design === null) return [];
  return [{ design, words: wordsOf({ design, rolls: rolls.under('words') }) }];
}

const MACHINES = Array.from({ length: 500 }, (_, n) => toldAt(n)).flat();

const shows = ({ shows: shown }: CardLine, ...signs: readonly string[]) =>
  signs.every((sign) =>
    shown.some((one) => 'sign' in one && one.sign === sign),
  );

describe('wordsOf', () => {
  it('has the same machine say the same', () => {
    assert.deepEqual(
      toldAt(7).map(({ words }) => words),
      toldAt(7).map(({ words }) => words),
    );
  });

  it('keeps to what there is room for, in letters there are', () => {
    for (const { words } of MACHINES) {
      const { title, maker, story, card, victory, defeat, names } = words;
      const lines = card.map(({ says }) => says);
      const all = [title, maker, ...story, ...lines, victory, defeat];
      const called = names.flatMap(({ one, many }) => [one, many]);
      for (const line of [...all, ...called]) assert.match(line, DRAWABLE);
      assert.ok(title.length <= 26, title);
      for (const line of [victory, defeat]) assert.ok(line.length <= 30, line);
      for (const line of story) assert.ok(line.length <= 60, line);
      for (const line of lines) assert.ok(line.length <= 68, line);
    }
  });

  it('gives every kind a name of its own, and only those a picture', () => {
    for (const { design, words } of MACHINES) {
      const { names, card } = words;
      assert.equal(names.length, design.kinds.length);
      assert.equal(new Set(names.map(({ one }) => one)).size, names.length);
      for (const { shows: shown } of card) {
        assert.ok(shown.length > 1 && shown.length <= 6);
        for (const one of shown) {
          assert.ok(!('kind' in one) || one.kind in names);
        }
      }
    }
  });

  it('tells what wins, and what kills unless the way to win takes all the room', () => {
    for (const { design, words } of MACHINES) {
      const { title, card } = words;
      assert.ok(card.length > 1 && card.length <= 5, title);
      const won = card.filter(
        (line) => shows(line, 'gives', 'round') && !shows(line, 'death'),
      );
      assert.equal(won.length, 1, title);
      const isDeadly = design.rules.some(({ a, b, does }) =>
        does.some(
          (effect) =>
            effect.do === 'end' && (effect.to === 'a' ? a : b) === YOU,
        ),
      );
      if (isDeadly && card.length < 5) {
        assert.ok(
          card.some((line) => shows(line, 'gives', 'death')),
          title,
        );
      }
    }
  });

  it('tells what the button does wherever there is one', () => {
    for (const { design, words } of MACHINES) {
      if (design.deed === null) continue;
      assert.ok(
        words.card.some((line) => shows(line, 'button')),
        words.title,
      );
    }
  });

  it('tells how a thing is made that has to be made before the aim can want it', () => {
    let made = 0;
    for (const { design, words } of MACHINES) {
      for (const { b, why } of design.rules) {
        if (why !== 'aim' || design.kinds[b]?.role !== 'changed') continue;
        made += 1;
        assert.ok(
          words.card.some(({ shows: shown }) => {
            const last = shown.at(-1);
            return last !== undefined && 'kind' in last && last.kind === b;
          }),
          words.title,
        );
      }
    }
    assert.ok(made > 5, String(made));
  });

  it('tells on its first page which way one falls, wherever that is not down', () => {
    let told = 0;
    for (const { design, words } of MACHINES) {
      const { laws, control } = design;
      const down = WAYS_DOWN[laws.pull];
      const isFalling = isFaller(control);
      if (down === null || !isFalling) continue;
      told += 1;
      const first = words.card.slice(0, 2).map(({ says }) => says);
      assert.ok(
        first.some((says) => says.includes(down.way)),
        first.join(' / '),
      );
    }
    assert.ok(told > 5, String(told));
  });

  it('never has one let bags crush what one has to bring together', () => {
    for (let n = 1; n <= 12; n += 1) {
      const rolls = rollsOf(String(n));
      const { said } = readSentence('huddle by carry with bags');
      const genome = complete(said, rolls);
      assert.ok('aim' in genome);
      const design = compile(genome, rolls, 1);
      if (design === null) continue;
      const { card } = wordsOf({ design, rolls: rolls.under('words') });
      for (const { says } of card) assert.doesNotMatch(says, /\. LET /);
    }
  });

  it('hardly ever has two machines of one name', () => {
    const titles = new Set(MACHINES.map(({ words }) => words.title));
    assert.ok(titles.size > MACHINES.length * 0.97, String(titles.size));
  });
});
