import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import {
  type Act,
  diceOfAct,
  readScript,
  type Script,
  spellScript,
} from '@/arcade/entities/game';

import {
  laidOut,
  scriptOf,
  withAnother,
  withDoor,
  withOtherDice,
  withoutAct,
  withoutDoor,
} from './acts';
import { choicesOf } from './choices';

const TWO_ACTS =
  'gather by enter (hunt by shoot as float in open) as walk in maze then hunt by shoot as float in open heat 1.2 #5';

function read(text: string): Script {
  const script = scriptOf(text);
  assert.ok(script !== null, text);
  return script;
}

function first({ acts }: Script): Act {
  const [act] = acts;
  assert.ok(act !== undefined);
  return act;
}

const dice = rollsOf('5');

describe('scriptOf', () => {
  it('reads what a machine spells', () => {
    assert.equal(spellScript(read(TWO_ACTS)), TWO_ACTS);
  });

  it('is null for a sentence that makes no game', () => {
    assert.equal(scriptOf('gather by shoot by shoot by shoot as rim #1'), null);
  });
});

describe('a chip', () => {
  it('changes its own act and what follows stays', () => {
    const script = read(TWO_ACTS);
    const [act, last] = script.acts;
    assert.ok(act !== undefined && last !== undefined);
    const against = choicesOf(last.genome, diceOfAct(dice, 1)).find(
      ({ part }) => part === 'against',
    );
    const peril = against?.words.find(({ isSaid }) => !isSaid);
    assert.ok(peril !== undefined);
    const changed = { ...last, genome: peril.makes };
    const { acts } = read(spellScript({ ...script, acts: [act, changed] }));
    assert.deepEqual(acts, [act, changed]);
  });

  it('keeps a door, and what is behind it, where another aim has a use for one', () => {
    const act = first(read(TWO_ACTS));
    const [aims] = choicesOf(act.genome, dice);
    const hunt = aims?.words.find(({ name }) => name === 'hunt');
    assert.deepEqual(hunt?.makes.chain, ['enter']);
  });
});

describe('another act', () => {
  it('comes after the last, and leaves the rest as they are', () => {
    const script = read(TWO_ACTS);
    const longer = withAnother(script);
    assert.equal(longer.acts.length, 3);
    assert.deepEqual(longer.acts.slice(0, 2), script.acts);
    assert.deepEqual(read(spellScript(longer)), longer);
  });

  it('comes whatever the number is', () => {
    for (let n = 1; n <= 120; n += 1) {
      const text = `gather by touch as walk in open #${String(n)}`;
      const longer = withAnother(read(text));
      assert.deepEqual(read(spellScript(longer)), longer);
    }
  });
});

describe('an act', () => {
  /** Its last act stands by the dice of a third, and not by those of a second. */
  const shifty = read(
    'gather by touch as walk in maze then hunt by shoot as rail in open then gather by enter (hunt by shoot as float in open) as walk in rooms #7',
  );

  it('is taken off, and what moves up still makes a game', () => {
    for (const nth of [0, 1, 2]) {
      const shorter = withoutAct(shifty, nth);
      assert.equal(shorter.acts.length, 2);
      assert.deepEqual(read(spellScript(shorter)), shorter);
    }
  });

  it('is thrown again with a number of as many digits', () => {
    const number = '9'.repeat(47);
    const text = `gather by touch as walk in open #${number}`;
    const { number: other } = withOtherDice(read(text));
    assert.ok(BigInt(other) > BigInt(number));
    assert.equal(BigInt(other) - BigInt(number) <= 200n, true);
  });

  it('is thrown again with a number that lets its words stand', () => {
    const other = withOtherDice(shifty);
    assert.notEqual(other.number, shifty.number);
    assert.deepEqual(read(spellScript(other)).acts, shifty.acts);
  });
});

describe('a door', () => {
  const { acts } = read('gather by touch as walk in maze #5');
  const [plain] = acts;
  assert.ok(plain !== undefined);

  it('is put in with a game behind it', () => {
    const doored = withDoor(plain, dice);
    assert.ok(doored !== null && doored.inside !== null);
    const script = { number: '5', acts: [doored] };
    assert.deepEqual(read(spellScript(script)), script);
  });

  it('is taken out with the game behind it', () => {
    const act = withoutDoor(first(read(TWO_ACTS)), dice);
    assert.ok(act !== null);
    assert.equal(act.inside, null);
    assert.ok(!act.genome.chain.includes('enter'));
  });

  it('leaves the rest as it was where it is taken out', () => {
    const text = 'gather by enter against patrols as walk in maze #1';
    const { chain, ...rest } = first(read(text)).genome;
    const act = withoutDoor(first(read(text)), dice);
    assert.deepEqual({ ...act?.genome, chain }, { chain, ...rest });
  });
});

describe('laidOut', () => {
  it('gives each act its line, and what is behind a door', () => {
    assert.deepEqual(laidOut(TWO_ACTS).split('\n'), [
      'gather by enter',
      '  (hunt by shoot as float in open)',
      'as walk in maze',
      'then hunt by shoot as float in open heat 1.2',
      '#5',
    ]);
  });

  it('goes further in for a door behind a door', () => {
    const text =
      'gather by enter (hunt by enter (gather by touch as walk in open)) as walk in maze #1';
    assert.deepEqual(laidOut(text).split('\n'), [
      'gather by enter',
      '  (hunt by enter',
      '    (gather by touch as walk in open))',
      'as walk in maze',
      '#1',
    ]);
    assert.deepEqual(readScript(laidOut(text)), readScript(text));
  });

  it('leaves a sentence on its own as it is, and changes no meaning', () => {
    const alone = 'gather by touch as walk in maze #5 heat 0.6';
    assert.equal(laidOut(alone), alone);
    assert.deepEqual(readScript(laidOut(TWO_ACTS)), readScript(TWO_ACTS));
  });
});
