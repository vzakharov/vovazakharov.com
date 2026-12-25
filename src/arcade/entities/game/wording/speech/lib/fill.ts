import { agreed, doingOf, doneOf } from '../../verb';
import type { Voice } from '../config/voices';
import type { Subject } from '../model/noun';
import { withArticle } from './nouns';

/**
 * What a pattern's names stand for: things, verbs, or what is said as it is,
 * which is what the player goes by.
 */
export type Slots = Readonly<
  Record<string, readonly Subject[] | string | number>
>;

/** Whether what is said of `subjects` is said of one: a stuff is one, however much of it. */
const isOne = ([first, ...rest]: readonly Subject[]): boolean =>
  first !== undefined && rest.length === 0 && (first.sole || first.mass);

const OBJECTS = { IT: 'IT', SHE: 'HER', HE: 'HIM' } as const;
const OWNERS = { IT: 'ITS', SHE: 'HER', HE: 'HIS' } as const;

const THE = (word: string): string => `THE ${word}`;

/** How a thing is spoken of, by what follows the dot in a pattern. */
const NOUN_FORMS: Record<string, (subject: Subject) => string> = {
  /** MOTHS, THE MOTH, RUST. */
  '': ({ one, many, sole, mass }) => (sole && !mass ? THE(one) : many),
  the: ({ one, many, sole }) => THE(sole ? one : many),
  all: ({ one, many, sole, mass }) => {
    if (mass) return `ALL THE ${one}`;
    return sole ? THE(one) : `ALL THE ${many}`;
  },
  every: ({ one, sole, mass }) => {
    if (mass) return `ALL THE ${one}`;
    return `${sole ? 'THE' : 'EVERY'} ${one}`;
  },
  a: ({ one, sole, mass }) => {
    if (mass) return one;
    return sole ? THE(one) : withArticle(one);
  },
  another: ({ one, mass }) => `${mass ? 'MORE' : 'ANOTHER'} ${one}`,
  no: ({ one, many, sole }) => `NO ${sole ? one : many}`,
  one: ({ one }) => one,
  many: ({ many }) => many,
  any: ({ one, many, sole, mass }) => (sole && !mass ? THE(one) : many),
  /** What a number of it is counted in. */
  units: ({ many, mass }) => (mass ? `SQUARES OF ${many}` : many),
  over: ({ many, mass }) => `TOO ${mass ? 'MUCH' : 'MANY'} ${many}`,
  under: ({ many, mass }) => `TOO ${mass ? 'LITTLE' : 'FEW'} ${many}`,
};

const sameOne = ({ one }: Subject): string => one;

/** The same things in the mouth of somebody whose language has neither articles nor plurals. */
const EAGER: Partial<typeof NOUN_FORMS> = {
  '': sameOne,
  the: sameOne,
  all: ({ one, sole, mass }) => (sole && !mass ? one : `ALL ${one}`),
  every: ({ one }) => `EVERY ${one}`,
  a: sameOne,
  no: ({ one }) => `NO ${one}`,
  many: sameOne,
  any: sameOne,
  units: sameOne,
  over: ({ one }) => `TOO MANY ${one}`,
  under: ({ one }) => `TOO FEW ${one}`,
};

const ARTICLES = /\b(?:THE|AN?) (?=[A-Z{])/g;

const formOf = (form: string, voice: Voice): ((of: Subject) => string) => {
  const said =
    (voice === 'eager' ? EAGER[form] : undefined) ?? NOUN_FORMS[form];
  if (said === undefined) throw new Error(`Not a form of a noun: ${form}`);
  return said;
};

/** What the first of the two or more stand as in a sentence of them all. */
function listed(
  subjects: readonly Subject[],
  form: string,
  voice: Voice,
): string {
  const say = formOf(form, voice);
  const rest = formOf(form === 'all' || form === 'the' ? 'many' : form, voice);
  const said = subjects.map((subject, nth) =>
    nth === 0 ? say(subject) : rest(subject),
  );
  const last = said.pop() ?? '';
  const link = form === 'any' ? 'OR' : 'AND';
  return said.length === 0 ? last : `${said.join(', ')} ${link} ${last}`;
}

/** What is said of `subjects` instead of naming them again; `same` is one of them. */
function pronounOf(
  subjects: readonly Subject[],
  form: string,
): string | undefined {
  const { pronoun = 'IT' } = subjects[0] ?? {};
  if (form === 'same') return OBJECTS[pronoun];
  const isMany = !isOne(subjects);
  if (form === 'it') return isMany ? 'THEM' : OBJECTS[pronoun];
  if (form === 'they') return isMany ? 'THEY' : pronoun;
  if (form === 'their') return isMany ? 'THEIR' : OWNERS[pronoun];
  return undefined;
}

/** The forms that speak of one, however many there are. */
const SINGLE = new Set(['a', 'another', 'every', 'one']);

/** A verb after its subject; somebody eager minds no agreement but IS. */
const verbOf = (verb: string, isSingle: boolean, voice: Voice): string =>
  voice === 'eager' ? verb.replace(/^BE\b/, 'IS') : agreed(verb, isSingle);

/** A verb of two words, which is marked where a slot said it. */
const PHRASAL = / (?:OUT|UP|IN|AWAY|DOWN|OFF|OVER)$/;
const MARK = '~';

/** PUT OUT IT, which is PUT IT OUT; what a pattern says itself, as A GAME IN IT, is right as it is. */
const PARTED = /\b([A-Z]+) ([A-Z]+)~ (IT|HER|HIM|THEM|YOU)\b/g;

const NAMED_SLOT = /{(\w+)(?:~(ing|ed)|(?:\.([a-z]+))?(?::(=?)([^}]+))?)?}/g;

type Asked = { form: string; tense?: string; verb?: string };

/** What is said as it is, which with a verb after it is the player: YOU ARE. */
function asItIs(slot: string, { form, tense, verb }: Asked): string {
  if (tense === 'ed') return doneOf(slot);
  if (tense === 'ing') return doingOf(slot);
  if (form === 'their') return `${slot}R`;
  return verb === undefined ? slot : `${slot} ${agreed(verb, false)}`;
}

/**
 * `pattern` with every `{…}` said by what `slots` holds for it, in `voice`'s
 * English. A slot that is a thing takes a form after a dot (`{A.all}`,
 * `{A.it}`), and after a colon a verb to go with it: `{A:CHASE}`,
 * `{A.they:CHASE}`, or `{A:=does}` for the verb another slot holds. A slot
 * that is a verb is said as an order, and takes `~ing` and `~ed`.
 */
export function fill(pattern: string, slots: Slots, voice: Voice): string {
  const slotOf = (name: string) => {
    const slot = slots[name];
    if (slot === undefined) {
      throw new Error(`Nothing for {${name}} in: ${pattern}`);
    }
    return slot;
  };
  const filled = (...found: ReadonlyArray<string | undefined>): string => {
    const [, name = '', tense, form = '', held, after] = found;
    const slot = slotOf(name);
    if (typeof slot === 'number') return String(slot);
    const verb = held === '=' && after !== undefined ? slotOf(after) : after;
    if (verb !== undefined && typeof verb !== 'string') {
      throw new TypeError(`Not a verb: ${pattern}`);
    }
    if (typeof slot === 'string') return asItIs(slot, { form, tense, verb });
    const subject = pronounOf(slot, form) ?? listed(slot, form, voice);
    if (verb === undefined) return subject;
    const isSingle = SINGLE.has(form) || isOne(slot);
    return `${subject} ${verbOf(verb, isSingle, voice)}`;
  };
  const spoken = voice === 'eager' ? pattern.replaceAll(ARTICLES, '') : pattern;
  return spoken
    .replaceAll(NAMED_SLOT, (...found: ReadonlyArray<string | undefined>) => {
      const said = filled(...found);
      return PHRASAL.test(said) ? said + MARK : said;
    })
    .replaceAll(PARTED, '$1 $3 $2')
    .replaceAll(MARK, '');
}
