/** `served.json` beside a board's file: the site with a page for the board, and where on it. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

import { ifMissing } from './board-dir.ts';

const servedSchema = z.object({
  site: z.string(),
  address: z.string().startsWith('/'),
});
export type Served = z.infer<typeof servedSchema>;

/** Where `board` is served; none for a board no site has. */
export async function readServed(board: string): Promise<Served | undefined> {
  const text = await readFile(
    path.join(path.dirname(board), 'served.json'),
    'utf8',
  ).catch(ifMissing(undefined));
  return text === undefined ? undefined : servedSchema.parse(JSON.parse(text));
}
