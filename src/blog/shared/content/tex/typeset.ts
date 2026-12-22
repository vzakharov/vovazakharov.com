/** No `import 'server-only'`: pure functions, which the tests run outside any bundler. */

/** What TeX's input conventions stand for, the longer spellings first. */
const LIGATURES: ReadonlyArray<readonly [string, string]> = [
  ['---', '—'],
  ['--', '–'],
  ['``', '“'],
  ["''", '”'],
  ['`', '‘'],
  ["'", '’'],
  ['~', '\u00A0'],
];

/** Text as TeX would set it: its dashes, quotes and unbreakable spaces. */
export function typeset(text: string): string {
  let set = text.replaceAll(/[\t\n ]+/g, ' ');

  for (const [typed, printed] of LIGATURES) {
    set = set.replaceAll(typed, printed);
  }

  return set;
}

/** Accent macros, as the combining mark each one puts over the letter after it. */
const COMBINING_MARKS: Readonly<Record<string, string>> = {
  '`': '\u0300',
  "'": '\u0301',
  '^': '\u0302',
  '~': '\u0303',
  '=': '\u0304',
  u: '\u0306',
  '.': '\u0307',
  '"': '\u0308',
  r: '\u030A',
  H: '\u030B',
  v: '\u030C',
  c: '\u0327',
  k: '\u0328',
};

/** The mark `macro` puts on a letter, or `undefined` where it is no accent. */
export function combiningMark(macro: string): string | undefined {
  return COMBINING_MARKS[macro];
}

/** `mark` over the first letter of `text`, as one character where Unicode has it. */
export function accented(mark: string, text: string): string {
  const [letter = '', ...rest] = text;

  return `${letter}${mark}`.normalize('NFC') + rest.join('');
}
