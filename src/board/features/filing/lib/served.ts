/** `served.json` beside a board's file: the site with a page for the board, and where on it. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

const servedSchema = z.object({
  site: z.string(),
  address: z.string().startsWith('/'),
});
export type Served = z.infer<typeof servedSchema>;

export async function readServed(board: string): Promise<Served> {
  const file = path.join(path.dirname(board), 'served.json');
  return servedSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}
