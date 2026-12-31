/**
 * The browser a run borrows from a rented machine, where it has one: the file
 * `RENTED_BROWSER` names holds the `ssh` arguments that start it there. What
 * rents the machine writes the file and what launches browsers reads it, and
 * neither knows more of the other.
 */

import fs from 'node:fs';
import { z } from 'zod';

// test-reads: none -- a file outside the repository

const sshSchema = z.array(z.string()).min(1);

export const writeRentedBrowser = (file: string, ssh: readonly string[]) => {
  fs.writeFileSync(file, JSON.stringify(ssh), { mode: 0o600 });
};

/** The `ssh` arguments that start the rented browser, or `undefined` where the run has none. */
export function rentedBrowser(): string[] | undefined {
  const file = process.env['RENTED_BROWSER'] ?? '';
  return file === ''
    ? undefined
    : sshSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
}
