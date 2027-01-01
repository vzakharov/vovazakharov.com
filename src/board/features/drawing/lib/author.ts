/** Who wrote an item, as a reader of the board would name them; `names` holds the people's, by id. */
export function authorLabel(
  author: string,
  names: Readonly<Record<string, string>> = {},
): string {
  if (author.startsWith('agent:')) return author.slice('agent:'.length);
  const name = names[author] ?? '';
  return name === '' ? 'someone' : name;
}
