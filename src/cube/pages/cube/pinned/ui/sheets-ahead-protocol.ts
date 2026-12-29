import type { WithKey } from '@/kernel/shared/typings';

import type { SheetLevels, SheetPinned } from './pinned-sheet';

/** The sheets that are to be painted, each with the key its picture comes back under. */
export type SheetsAhead = {
  question: WithKey & SheetPinned;
  answer: WithKey & { levels: SheetLevels };
};
