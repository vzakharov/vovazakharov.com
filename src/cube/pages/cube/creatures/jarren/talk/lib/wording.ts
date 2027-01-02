import type { Awaited } from '../../night';
import { type Addressed, CALLED_BY_HER, isAddressed } from '../config/called';
import { HER_LINES, HER_WORDS, type Occasion } from '../config/phrases';

const isPart = (slot: string): slot is keyof typeof HER_WORDS =>
  slot in HER_WORDS;

const SLOT = /{(?<slot>\w+)}/g;

/** What she calls what she waits for. */
function calledAs(awaits: Awaited): (typeof CALLED_BY_HER)[Addressed] {
  if (!isAddressed(awaits)) throw new Error(`No talking to ${awaits}`);
  return CALLED_BY_HER[awaits];
}

const withArticle = (name: string): string =>
  `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;

/** `text` with a capital wherever a sentence of it begins. */
const capitalized = (text: string): string =>
  text.replaceAll(/(?:^|[!.?] )[a-z]/g, (begins) => begins.toUpperCase());

/** Puts a thing to say together on an occasion, about what she waits for, as the numbers of `[0, 1)` it draws have it. */
export type Wording = (
  on: Occasion,
  awaits: Awaited,
  draw: () => number,
) => string;

/**
 * Somebody who puts one thing to say together after another. Whatever was in a
 * place lately is not in it again before half of what else there is for it.
 */
export function wording(): Wording {
  const lately = new Map<string, readonly string[]>();
  return (on, awaits, draw) => {
    const oneOf = (place: string, all: readonly string[]): string => {
      const said = lately.get(place) ?? [];
      const fresh = all.filter((each) => !said.includes(each));
      const one = fresh[Math.floor(draw() * fresh.length)];
      if (one === undefined) throw new Error(`Nothing to say for ${place}`);
      const keeps = Math.floor(all.length / 2);
      lately.set(place, [one, ...said].slice(0, keeps));
      return one;
    };
    const filled = (text: string): string =>
      text.replaceAll(SLOT, (_, slot: string) => {
        if (isPart(slot)) return filled(oneOf(slot, HER_WORDS[slot]));
        const { name, jobs } = calledAs(awaits);
        if (slot === 'job') return oneOf(`job of ${name}`, jobs);
        if (slot === 'thing') return name;
        if (slot === 'a_thing') return withArticle(name);
        throw new Error(`No such slot: ${slot}`);
      });
    return capitalized(filled(oneOf(on, HER_LINES[on])));
  };
}
