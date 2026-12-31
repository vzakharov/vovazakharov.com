/**
 * What drew a run, as whatever launched its browser leaves it in the file
 * `RENDERER_REPORT` names, for the workflow step that says so afterwards.
 */

import fs from 'node:fs';
import { z } from 'zod';

// test-reads: none -- a file outside the repository

const drawnSchema = z.object({ renderer: z.string(), isRented: z.boolean() });
type Drawn = z.infer<typeof drawnSchema>;

/** Leaves the report where the run asks for one. */
export function reportDrawn(drawn: Drawn): void {
  const file = process.env['RENDERER_REPORT'] ?? '';
  if (file !== '') fs.writeFileSync(file, JSON.stringify(drawn));
}

/** The report left in `file`, or `undefined` where no browser left one. */
export const drawnReport = (file: string): Drawn | undefined =>
  fs.existsSync(file)
    ? drawnSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')))
    : undefined;
