import type { WithNumber } from '@/kernel/shared/typings';

import { type Rolls, rollsOf } from '@/arcade/shared/rolls';

import type { WithHeat } from '../../design';
import {
  complete,
  type Genome,
  type Misfit,
  readSentence,
  type Said,
  spell,
  type Unread,
} from '../../grammar';

/** What is played act by act. */
export type WithActs<One> = { acts: readonly One[] };

/** One act: a game, how hard it is, and the game behind each of its doors, null where it has none. */
type ActOf<Told> = WithHeat & {
  genome: Told;
  inside: ActOf<Told> | null;
};
export type Act = ActOf<Genome>;
type SaidAct = ActOf<Said>;

/**
 * A whole game as a person writes it down:
 *
 *     gather by enter (hunt by shoot as float in open) as run in ledges
 *       then dodge … #7
 *
 * Its acts follow one another, `then` between them, and what stands in
 * brackets is behind every door of the act it stands in. One number throws
 * the dice of them all, each act's under a name of its own.
 */
export type Script = WithActs<Act> & WithNumber;

/** What a text says, before the dice have filled in what it leaves open. */
export type ScriptReading = WithActs<SaidAct> & WithNumber & Unread;

const NOTHING_SAID: Said = {
  aim: null,
  chain: null,
  perils: null,
  twists: null,
  control: null,
  plan: null,
};

/** One act's words, and those in its brackets; null where it has none. */
type Cut = { said: string; inside: string | null };

/** `text` cut at every `then` that stands in no brackets. */
function cut(text: string): Cut[] {
  let act: Cut = { said: '', inside: null };
  const acts = [act];
  let depth = 0;
  for (const [word] of text.matchAll(/[()]|[^\s()]+/g)) {
    if (word === ')') depth = Math.max(0, depth - 1);
    if (depth > 0) act.inside = `${act.inside ?? ''} ${word}`;
    else if (word.toLowerCase() === 'then') {
      act = { said: '', inside: null };
      acts.push(act);
    } else if (word !== '(' && word !== ')') act.said += ` ${word}`;
    if (word === '(') depth += 1;
    if (word === '(' && depth === 1) act.inside ??= '';
  }
  return acts;
}

/** What is said of an act: one with brackets has doors, whether it says so or not. */
function actSaid({ said, inside }: Cut, unknown: string[]): SaidAct {
  const { said: genome, unknown: odd, heat } = readSentence(said);
  unknown.push(...odd);
  const { chain } = genome;
  const isDoored = chain?.includes('enter') === true;
  if (inside === null) {
    const behind = isDoored
      ? { genome: NOTHING_SAID, heat, inside: null }
      : null;
    return { genome, heat, inside: behind };
  }
  const [first, ...rest] = cut(inside);
  // Behind a door is one act; what comes after it is out here again.
  if (rest.length > 0) unknown.push('then');
  return {
    genome: isDoored
      ? genome
      : { ...genome, chain: [...(chain ?? []), 'enter'] },
    heat,
    inside: first === undefined ? null : actSaid(first, unknown),
  };
}

export function readScript(text: string): ScriptReading {
  const unknown: string[] = [];
  const acts = cut(text).map((one) => actSaid(one, unknown));
  const { number } = readSentence(text);
  return { number, acts, unknown };
}

/** The dice of the act that is `nth` of its game, by the game's own `dice`: the first act's are the game's. */
export const diceOfAct = (dice: Rolls, nth: number): Rolls =>
  nth === 0 ? dice : dice.under(`then/${String(nth)}`);

/** The dice of what is behind the doors of the act whose dice are `dice`. */
export const diceInside = (dice: Rolls): Rolls => dice.under('inside');

const isMisfit = (one: object): one is Misfit => 'gene' in one;

function completeAct(
  { genome: said, heat, inside }: SaidAct,
  dice: Rolls,
): Act | Misfit {
  const genome = complete(said, dice);
  if (isMisfit(genome)) return genome;
  if (inside === null) return { genome, heat, inside: null };
  const behind = completeAct(inside, diceInside(dice));
  return isMisfit(behind) ? behind : { genome, heat, inside: behind };
}

/** What was read made whole, the dice saying the rest; or the first thing in it that cannot be. */
export function completeScript({
  number,
  acts,
}: ScriptReading): Script | Misfit {
  const dice = rollsOf(number);
  const whole: Act[] = [];
  for (const [nth, act] of acts.entries()) {
    const made = completeAct(act, diceOfAct(dice, nth));
    if (isMisfit(made)) return made;
    whole.push(made);
  }
  return { number, acts: whole };
}

/** An act written down, but for the number, which is the whole game's. */
function spellAct({ genome, heat, inside }: Act): string {
  const said = spell(genome, { heat });
  return inside === null
    ? said
    : said.replace('by enter', `by enter (${spellAct(inside)})`);
}

/** `script` written down the way `readScript` reads it. */
export function spellScript({ number, acts }: Script): string {
  const [first] = acts;
  if (first !== undefined && acts.length === 1 && first.inside === null) {
    const { genome, heat } = first;
    return spell(genome, { number, heat });
  }
  return `${acts.map((act) => spellAct(act)).join(' then ')} #${number}`;
}
