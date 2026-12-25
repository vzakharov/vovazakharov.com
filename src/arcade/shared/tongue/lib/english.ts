import { type Bent, UNBENT } from '../config/english';

/** An English word as what it is of, the same for every bending of it, and how it is bent. */
export type Rooted = { root: string; bent?: Bent };

/** Whether `ending` can be taken off `word` and leave a word. */
const endsIn = (word: string, ending: string): boolean =>
  word.endsWith(ending) &&
  word.length - ending.length >= 3 &&
  /[AEIOUY]/.test(word.slice(0, -ending.length));

/** A root written one way whether or not its silent last letter, or the letter doubled before an ending, was taken off. */
const settled = (root: string): string =>
  root.length > 3 ? root.replace(/([BDGMNPRT])\1$|E$/, '$1') : root;

/** What `word`, in capitals, is of. */
export function rootOf(word: string): Rooted {
  const plain = word.replaceAll("'", '');
  const cut = (ending: string, bent: Bent, put = ''): Rooted => ({
    root: settled(plain.slice(0, -ending.length) + put),
    bent,
  });
  if (UNBENT.has(plain)) return { root: plain };
  if (endsIn(plain, 'ING')) return cut('ING', 'going');
  if (endsIn(plain, 'IED')) return cut('IED', 'gone', 'Y');
  if (endsIn(plain, 'ED') && !plain.endsWith('EED')) return cut('ED', 'gone');
  if (endsIn(plain, 'IES')) return cut('IES', 'more', 'Y');
  if (/(?:X|Z|CH|SH|SS)ES$/.test(plain)) return cut('ES', 'more');
  if (endsIn(plain, 'S') && !/[ISU]S$/.test(plain)) return cut('S', 'more');
  return { root: settled(plain) };
}
