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

function pronounOf(subjects: readonly Subject[], form: string): string | null {
  const one = isOne(subjects) ? (subjects[0]?.pronoun ?? 'IT') : null;
  if (form === 'it') return one === null ? 'THEM' : OBJECTS[one];
  if (form === 'they') return one ?? 'THEY';
  if (form === 'their') return one === null ? 'THEIR' : OWNERS[one];
  return null;
}

/** A verb after its subject; somebody eager minds no agreement but IS. */
const verbOf = (
  verb: string,
  subjects: readonly Subject[],
  voice: Voice,
): string => {
  if (voice !== 'eager') return agreed(verb, isOne(subjects));
  return verb.replace(/^BE\b/, 'IS');
};

const SLOT = /\{(\w+)(?:([.:~])(=?)([^}]*))?\}/g;

/**
 * `pattern` with every `{…}` said by `slots` in `voice`'s English. A slot that
 * is a thing takes a form after a dot (`{A.all}`, `{A.it}`), or, after a
 * colon, the verb that is to agree with it: `{A:CHASE}`, or `{A:=does}` for
 * the verb another slot holds. A slot that is a verb is said as an order, and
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
  return pattern.replaceAll(
    SLOT,
    (_, name: string, mark = '', named = '', tail = '') => {
      const slot = slotOf(name);
      const [form, how] = [String(tail), String(mark)];
      if (typeof slot === 'number') return String(slot);
      if (typeof slot === 'string') {
        if (how === '~') return form === 'ed' ? doneOf(slot) : doingOf(slot);
        return slot;
      }
      if (how === ':') {
        const verb = named === '=' ? String(slotOf(form)) : form;
        return verbOf(verb, slot, voice);
      }
      return pronounOf(slot, form) ?? listed(slot, form, voice);
    },
  );
}
