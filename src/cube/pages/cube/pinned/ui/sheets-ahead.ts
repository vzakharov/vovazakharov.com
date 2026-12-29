import { openAsking } from '@/cube/shared/web-worker';

import { paintSheet, type SheetLevels, type SheetPinned } from './pinned-sheet';
import type { SheetsAhead } from './sheets-ahead-protocol';

/** The pictures the worker has sent, each till whoever asked for it takes it. */
const sent = new Map<string, SheetLevels>();

const painter = openAsking<SheetsAhead>(
  'sheets ahead',
  () =>
    new Worker(new URL('sheets-ahead-worker.ts', import.meta.url), {
      type: 'module',
    }),
  ({ key, levels }) => {
    sent.set(key, levels);
    return key;
  },
);

let asked = 0;

/** `paintSheet` in a worker, after all that is asked of it already; on the page's own thread, at the cost of frames, once there is no worker. */
export async function paintAhead(sheet: SheetPinned): Promise<SheetLevels> {
  asked += 1;
  const key = String(asked);
  await painter.ask(key, () => ({ key, ...sheet }));
  const levels = sent.get(key);
  sent.delete(key);
  return levels ?? paintSheet(sheet);
}
