import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import {
  type Act,
  completeScript,
  diceInside,
  diceOfAct,
  type Genome,
  mended,
  readScript,
  readSentence,
  type Script,
  spellScript,
} from '@/arcade/entities/game';

import { choicesOf, hasDoor } from './choices';

/** How many throws make a game out of nothing said, past which the dice are to blame. */
const THROWS = 20;

/** How many numbers are tried for dice that let the same words stand. */
const NUMBERS = 200;

/** The script of a sentence as a machine spells it; null for one that makes no whole game. */
export function scriptOf(text: string): Script | null {
  const script = completeScript(readScript(text));
  return 'acts' in script ? script : null;
}

/** An act the dice alone say: now and then what they throw makes no game, and they are thrown again. */
function thrownAct(dice: Rolls): Act {
  const { said } = readSentence('');
  for (let nth = 0; nth < THROWS; nth += 1) {
    const own = nth === 0 ? dice : dice.under(`again/${String(nth)}`);
    const genome = mended(said, own);
    if (genome !== null) return { genome, heat: 1, inside: null };
  }
  throw new Error('The dice make no game');
}

/** `script` with one more act after its last. */
export function withAnother({ number, acts }: Script): Script {
  const dice = diceOfAct(rollsOf(number), acts.length);
  return { number, acts: [...acts, thrownAct(dice)] };
}

/** `act` as a game of `genome`: what is behind its door goes with the door, and comes with one. */
export function rewritten(act: Act, genome: Genome, dice: Rolls): Act {
  const inside = hasDoor(genome)
    ? (act.inside ?? thrownAct(diceInside(dice)))
    : null;
  return { ...act, genome, inside };
}

/** `act` with a door in it; null where nothing in it could be one. */
export function withDoor(act: Act, dice: Rolls): Act | null {
  const genome = mended({ ...act.genome, chain: ['enter'] }, dice);
  return genome !== null && hasDoor(genome)
    ? rewritten(act, genome, dice)
    : null;
}

/** How much of `genome` besides its chain another game says too. */
const keptIn = ({ perils, twists, control, plan }: Genome, other: Genome) =>
  [control === other.control, plan === other.plan].filter(Boolean).length * 2 -
  new Set(perils).symmetricDifference(new Set(other.perils)).size -
  new Set(twists).symmetricDifference(new Set(other.twists)).size;

/** `act` with its door taken out, and the word in its place that leaves the most of the rest as it was. */
export function withoutDoor(act: Act, dice: Rolls): Act | null {
  const { genome } = act;
  const [best] = choicesOf(genome, dice)
    .filter(({ part }) => part === 'by')
    .flatMap(({ words }) => words.map(({ makes }) => makes))
    .filter((makes) => !hasDoor(makes))
    .toSorted((one, other) => keptIn(genome, other) - keptIn(genome, one));
  return best === undefined ? null : rewritten(act, best, dice);
}

/** `script` with `act` where its act `nth` was. */
export const withAct = (script: Script, nth: number, act: Act): Script => ({
  ...script,
  acts: script.acts.with(nth, act),
});

/** `act` under other dice: as it is where they let it stand, and mended where they do not. */
function settled(act: Act, dice: Rolls): Act {
  const genome = mended(act.genome, dice);
  if (genome === null) return thrownAct(dice);
  const inside = act.inside && settled(act.inside, diceInside(dice));
  return rewritten({ ...act, inside }, genome, dice);
}

/** `script` with its act `nth` taken off, those after it moving up to the dice of the ones before them. */
export function withoutAct({ number, acts }: Script, nth: number): Script {
  const dice = rollsOf(number);
  return {
    number,
    acts: acts
      .filter((_, at) => at !== nth)
      .map((act, at) => settled(act, diceOfAct(dice, at))),
  };
}

/** `script` with the next number after its own whose dice let all of its words stand. */
export function withOtherDice(script: Script): Script {
  const own = BigInt(script.number);
  for (let nth = 1n; nth <= NUMBERS; nth += 1n) {
    const other = { ...script, number: String(own + nth) };
    if (scriptOf(spellScript(other)) !== null) return other;
  }
  return script;
}

const INDENT = '  ';

/** A machine's sentence in lines: one for each act, and what is behind a door on its own, further in. */
export function laidOut(text: string): string {
  const lines: string[] = [];
  let line: string[] = [];
  let depth = 0;
  const turn = (): void => {
    if (line.length > 0) lines.push(line.join(' '));
    line = [];
  };
  const write = (word: string): void => {
    line.push(line.length === 0 ? INDENT.repeat(depth) + word : word);
  };
  let isOpening = false;
  for (const [word] of text.matchAll(/[()]|[^\s()]+/g)) {
    if (word === ')') {
      if (line.length > 0) turn();
      const last = lines.pop() ?? '';
      lines.push(`${last})`);
      depth -= 1;
    } else if (word === '(') {
      turn();
      depth += 1;
      isOpening = true;
    } else {
      const isApart = word === 'then' || word.startsWith('#');
      if (isApart && depth === 0 && (lines.length > 0 || word === 'then')) {
        turn();
      }
      write(isOpening ? `(${word}` : word);
      isOpening = false;
    }
  }
  turn();
  return lines.join('\n');
}
