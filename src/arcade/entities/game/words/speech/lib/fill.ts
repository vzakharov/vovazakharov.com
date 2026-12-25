import type { Subject, Voice } from '../model/noun';
import { withArticle } from './nouns';
import { agreed, doingOf, doneOf } from './verbs';

/** What a pattern's names stand for: things, verbs, or what is said as it is. */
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
const FORMS: Record<string, (subject: Subject) => string> = {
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
};

/** The same things in the mouth of somebody whose language has neither articles nor plurals. */
const EAGER: Partial<typeof FORMS> = {
  '': ({ one }) => one,
  the: ({ one }) => one,
  all: ({ one, sole, mass }) => (sole && !mass ? one : `ALL ${one}`),
  every: ({ one }) => `EVERY ${one}`,
  a: ({ one }) => one,
  no: ({ one }) => `NO ${one}`,
  many: ({ one }) => one,
};

const formOf = (form: string, voice: Voice): ((of: Subject) => string) => {
  const said = (voice === 'eager' ? EAGER[form] : undefined) ?? FORMS[form];
  if (said === undefined) throw new Error(`Not a form of a noun: ${form}`);
  return said;
};

/** What the first of the two or more stand as in a sentence of them all. */
function listed(subjects: readonly Subject[], form: string, voice: Voice) {
  const say = formOf(form, voice);
  const rest = formOf(form === 'all' || form === 'the' ? 'many' : form, voice);
  const said = subjects.map((subject, nth) =>
    nth === 0 ? say(subject) : rest(subject),
  );
  const last = said.pop() ?? '';
  return said.length === 0 ? last : `${said.join(', ')} AND ${last}`;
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
const verbOf = (verb: string, isOneOnly: boolean, voice: Voice): string =>
  voice === 'eager' ? verb.replace(/^BE\b/, 'IS') : agreed(verb, isOneOnly);

/** PUT OUT IT, which is PUT IT OUT. */
const PARTED = /\b([A-Z]+) (OUT|UP|IN|AWAY|DOWN|OFF|OVER) (IT|HER|HIM|THEM)\b/g;

const SLOT = /{(\w+)(?:~(ing|ed)|(?:\.([a-z]+))?(?::(=?)([^}]+))?)?}/g;

/**
 * `pattern` with every `{…}` said by `slots` in `voice`'s English. A slot that
 * is a thing takes a form after a dot (`{A.all}`, `{A.it}`), and after a colon
 * a verb to go with it: `{A:CHASE}`, `{A.they:CHASE}`, or `{A:=does}` for the
 * verb another slot holds. A slot that is a verb is said as an order, and
 * takes `~ing` and `~ed`.
 */
export function fill(pattern: string, slots: Slots, voice: Voice): string {
  const slotOf = (name: string) => {
    const slot = slots[name];
    if (slot === undefined) {
      throw new Error(`Nothing for {${name}} in: ${pattern}`);
    }
    return slot;
  };
  const said = pattern.replaceAll(
    SLOT,
    (
      _,
      name: string,
      tense: string | undefined,
      form: string | undefined = '',
      held: string | undefined,
      verb: string | undefined,
    ) => {
      const slot = slotOf(name);
      if (typeof slot === 'number') return String(slot);
      if (typeof slot === 'string') {
        if (tense === undefined) return slot;
        return tense === 'ed' ? doneOf(slot) : doingOf(slot);
      }
      const subject = pronounOf(slot, form) ?? listed(slot, form, voice);
      if (verb === undefined) return subject;
      const does = held === '=' ? slotOf(verb) : verb;
      if (typeof does !== 'string') throw new Error(`Not a verb: ${pattern}`);
      const isSingle = SINGLE.has(form) || isOne(slot);
      return `${subject} ${verbOf(does, isSingle, voice)}`;
    },
  );
  return said.replaceAll(PARTED, '$1 $3 $2');
}
