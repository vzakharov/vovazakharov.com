/** Paints pinned sheets off the page's own thread, in the order asked. */
import { answerWith } from '@/cube/shared/web-worker';

import { paintSheet } from './pinned-sheet';
import type { SheetsAhead } from './sheets-ahead-protocol';

answerWith<SheetsAhead>(({ key, ...sheet }) => {
  const levels = paintSheet(sheet);
  return { answer: { key, levels }, transfer: [...levels] };
});
