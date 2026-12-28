/** The plural of `one`, by the word that is its noun: TINS OF PAINT. */
export function pluralOf(one: string): string {
  const of = / (?:OF|IN|AT|FROM) /.exec(one);
  if (of !== null) {
    return pluralOf(one.slice(0, of.index)) + one.slice(of.index);
  }
  if (/(?:^|[^U])MAN$/.test(one)) return `${one.slice(0, -2)}EN`;
  if (/(?:[SXZ]|CH|SH)$/.test(one)) return `${one}ES`;
  return /[^AEIOU]Y$/.test(one) ? `${one.slice(0, -1)}IES` : `${one}S`;
}

/** `phrase` after the article its first sound asks for. */
export const withArticle = (phrase: string): string => {
  const isVowel =
    /^(?:[AEIO]|U(?!NI|SE)|HOUR|HEIR)/.test(phrase) &&
    !/^(?:ONE|EU)/.test(phrase);
  return `${isVowel ? 'AN' : 'A'} ${phrase}`;
};
