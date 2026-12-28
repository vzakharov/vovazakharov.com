import path from 'node:path';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const HANDS_OUT = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube-hands'),
);

/** Where the picture of hands called `name` is written. */
export const handsFrame = (name: string): string => path.join(HANDS_OUT, name);

/** Whether sheets of many frames are wanted beside the single pictures. */
export const HANDS_SHEETS = flag('sheets') !== 'none';

/** Simulated frames between two of a sheet, and how many it has across. */
export const SHEET_EVERY = 6;
export const SHEET_ACROSS = 6;
