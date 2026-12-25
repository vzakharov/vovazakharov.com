import type { Rolls } from '../../rolls';
import { ARTICLES, LITTLE, TIES } from '../config/english';
import { LONGEST_WORD, RUDE } from '../config/marks';
import { rootOf } from './english';
import type { Speech, Syllable } from './speech';
import type { Writing } from './writing';

type Word = readonly Syllable[];

/** What `spell` made, in Latin letters, before a sentence is given its capital. */
type Spelled = (written: string) => string;

/** How many syllables an English word of so many letters is worth. */
function lengthOf(root: string, dice: Rolls): number {
  if (LITTLE.has(root) || TIES.has(root) || ARTICLES.has(root)) return 1;
  if (root.length <= 4) return dice.among('long', [1, 2, 2]);
  if (root.length <= 7) return dice.among('long', [2, 2, 3]);
  return 3;
}

/** The language's word for each root: the same one each time. */
function lexicon(
  speech: Speech,
  { spell }: Writing,
  spelled: Spelled,
  rolls: Rolls,
): (root: string) => Word {
  const kept = new Map<string, Word>();
  /** What the little words are, which no other word may be. */
  const taken = new Set<string>();
  const found = (root: string): Word => {
    const known = kept.get(root);
    if (known !== undefined) return known;
    const syllables = lengthOf(root, rolls.under(root));
    for (let n = 0; ; n += 1) {
      const word = speech.word(`${root}/${String(n)}`, syllables);
      const written = spell(word);
      const latin = spelled(written);
      const isFit =
        latin.length > 1 &&
        written.length <= LONGEST_WORD - 2 &&
        !RUDE.test(latin) &&
        latin !== root.toLowerCase() &&
        !taken.has(written);
      if (isFit || n > 50) {
        kept.set(root, word);
        return word;
      }
    }
  };
  for (const little of [...LITTLE, ...TIES]) {
    taken.add(spell(found(rootOf(little).root)));
  }
  return found;
}

/** The order a language puts its words in, and what it leaves out or runs together. */
function sentences(rolls: Rolls, speech: Speech, { spell }: Writing) {
  const article = rolls.among('article', ['none', 'ahead', 'behind']);
  const ties = rolls.among('ties', ['before', 'after', 'glued']);
  const isVerbLast = ties !== 'before' && rolls.happens('verb last', 0.8);
  const particle = rolls.happens('particle', 0.5) ? [speech.ending('END')] : [];

  /** `word` with `ending` run on, or beside it where that would be too long. */
  const glued = (word: Word, ending: Word): Word[] =>
    spell([...word, ...ending]).length <= LONGEST_WORD
      ? [[...word, ...ending]]
      : [word, ending];

  return (
    english: readonly string[],
    wordFor: (root: string) => Word,
    isSentence: boolean,
  ): Word[] => {
    const first = english[0] ?? '';
    const opens = [ARTICLES, TIES, LITTLE].some((little) => little.has(first));
    const ordered =
      isVerbLast && english.length > 2 && !opens
        ? [...english.slice(1), first]
        : english;
    const said: Word[] = [];
    let isNamed = false;
    let tie: string | undefined;
    const tied = (): void => {
      if (tie === undefined) return;
      if (ties === 'after' || said.length === 0) said.push(wordFor(tie));
      else said.push(...glued(said.pop() ?? [], [speech.ending(tie)]));
      tie = undefined;
    };
    for (const [nth, word] of ordered.entries()) {
      const isLast = nth === ordered.length - 1;
      if (ARTICLES.has(word) && !isLast) {
        isNamed = word === 'THE' && article !== 'none';
        continue;
      }
      if (TIES.has(word) && !isLast) {
        tied();
        if (ties === 'before') said.push(wordFor(word));
        else tie = word;
        continue;
      }
      const { root, bent } = rootOf(word);
      const bending = bent === undefined ? [] : [speech.ending(bent)];
      const whole = [...wordFor(root), ...bending];
      const the = speech.ending('THE');
      if (!isNamed) said.push(whole);
      else if (article === 'behind') said.push(...glued(whole, [the]));
      else said.push(...glued([the], whole));
      isNamed = false;
    }
    tied();
    return isSentence && english.length > 2 && particle.length > 0
      ? [...said, particle]
      : said;
  };
}

/** What a word is, hyphens and all; what stands between two of them is let through. */
const WORDS = /(\p{L}+(?:'\p{L}+)*)/u;

/** The marks a cheap ROM has none of, as those it has. */
const PLAIN: ReadonlyArray<readonly [RegExp, string]> = [
  [/[‘’]/g, "'"],
  [/[“”]/g, '"'],
  [/[–—]/g, '-'],
  [/[^\p{L}\d .,!?'"\-+=:;/()*&%#<>©…]/gu, ' '],
];

export function saying(
  speech: Speech,
  writing: Writing,
  school: Readonly<Record<string, string>>,
  rolls: Rolls,
): Record<'say' | 'latin', (text: string) => string> {
  const { sounds, marks, spell } = writing;
  const spelled: Spelled = (written) =>
    Array.from(written, (letter) =>
      (sounds.get(letter) ?? [letter])
        .map((sound) => school[sound] ?? sound)
        .join(''),
    ).join('');
  const wordFor = lexicon(speech, writing, spelled, rolls.under('words'));
  const ordered = sentences(rolls.under('sentences'), speech, writing);
  const marked = (between: string): string =>
    between.replaceAll(/[,.?]/g, (mark) => marks.get(mark) ?? mark);

  return {
    say: (english) => {
      let plain = english.toUpperCase();
      for (const [odd, known] of PLAIN) plain = plain.replaceAll(odd, known);
      // Words at the odd places, what stands between them at the even ones.
      const pieces = plain.split(WORDS);
      let said = '';
      let clause: string[] = [];
      for (const [nth, piece] of pieces.entries()) {
        if (nth % 2 === 1) {
          clause.push(piece);
          continue;
        }
        if (piece === ' ' && clause.length > 0 && nth < pieces.length - 1)
          continue;
        if (clause.length > 0) {
          said += ordered(clause, wordFor, /^[!.?]/.test(piece))
            .map((word) => spell(word))
            .join(' ');
          clause = [];
        }
        said += marked(piece);
      }
      return said;
    },
    latin: (said) =>
      spelled(said).replaceAll(
        /(^\P{L}*|[.!?]\s+)(\p{L})/gu,
        (_, before, letter) =>
          `${String(before)}${String(letter).toUpperCase()}`,
      ),
  };
}
