/** The most letters of a room's sign in one row. */
const ROW_LETTERS = 19;

/** `text` in rows of `ROW_LETTERS` at most, broken after its hyphens. */
export function rowsOf(text: string): string[] {
  const rows: string[] = [];
  for (const part of text.split(/(?<=-)/)) {
    const row = rows.at(-1);
    if (row === undefined || row.length + part.length > ROW_LETTERS)
      rows.push(part);
    else rows[rows.length - 1] = row + part;
  }
  return rows;
}
