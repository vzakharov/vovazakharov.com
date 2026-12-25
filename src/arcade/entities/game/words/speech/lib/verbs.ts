import { PARTICIPLES } from '../config/participles';

/** Whether a verb's last letter is written twice before -ED and -ING: STOP, GRAB. */
const doubles = (word: string): boolean =>
  /^(?:[^AEIOU]|QU)*[AEIOU][^AEIOUWXY]$/.test(word);

const LAST_Y = /[^AEIOU]Y$/;

/** `phrase` with its first word, which is the verb, put through `change`. */
function onVerb(phrase: string, change: (verb: string) => string): string {
  const [verb = '', ...rest] = phrase.split(' ');
  return [change(verb), ...rest].join(' ');
}

const doesOf = (word: string): string => {
  if (word === 'BE') return 'IS';
  if (word === 'HAVE') return 'HAS';
  if (/(?:[SXZO]|CH|SH)$/.test(word)) return `${word}ES`;
  return LAST_Y.test(word) ? `${word.slice(0, -1)}IES` : `${word}S`;
};

/** A verb as it stands after its subject, one of them or several: LIGHTS, PUT OUT. */
export const agreed = (verb: string, isOne: boolean): string =>
  onVerb(verb, (word) => {
    if (isOne) return doesOf(word);
    return word === 'BE' ? 'ARE' : word;
  });

/** LIGHTING, PUTTING OUT, BAKING. */
export const doingOf = (verb: string): string =>
  onVerb(verb, (word) => {
    if (doubles(word)) return `${word}${word.slice(-1)}ING`;
    return /[^EO]E$/.test(word) ? `${word.slice(0, -1)}ING` : `${word}ING`;
  });

/** What has been done to a thing: BAKED, LIT, PUT OUT. */
export const doneOf = (verb: string): string =>
  onVerb(verb, (word) => {
    const odd = PARTICIPLES[word];
    if (odd !== undefined) return odd;
    if (word.endsWith('E')) return `${word}D`;
    if (doubles(word)) return `${word}${word.slice(-1)}ED`;
    return LAST_Y.test(word) ? `${word.slice(0, -1)}IED` : `${word}ED`;
  });
