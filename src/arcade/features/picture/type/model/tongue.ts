/** A script and a language of a machine's own, as far as its glass goes. */
export type Tongue = {
  /** Its letters by the character each is held as, in strokes on the net `LETTERS` are written on. */
  letters: Readonly<Record<string, string>>;
  /** Which way a line runs. */
  runs: 'right' | 'left';
  /** What it says for `english`: the same word for the same word each time; digits stay. */
  say: (english: string) => string;
};

/**
 * `text` as it stands on the glass from left to right. In a line that runs
 * left a number still runs right.
 */
export function standing(text: string, tongue: Tongue | null): string {
  if (tongue?.runs !== 'left') return text;
  const letters = Array.from(text).toReversed().join('');
  return letters.replaceAll(/\d+/gu, (digits) =>
    Array.from(digits).toReversed().join(''),
  );
}
