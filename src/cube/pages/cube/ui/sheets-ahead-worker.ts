/** Paints pinned sheets off the page's own thread, in the order asked. */
import { paintSheet } from './pinned-sheet';
import type { SheetsAhead } from './sheets-ahead-protocol';
import { answerWith } from './worker-answers';

answerWith<SheetsAhead>(({ key, ...sheet }) => {
  const levels = paintSheet(sheet);
  return { answer: { key, levels }, transfer: [...levels] };
});
