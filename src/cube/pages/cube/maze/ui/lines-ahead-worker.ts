/**
 * Lays the metro's lines off the page's own thread, and apart from the worker
 * that looks round ahead of a player, whose next room cannot wait for a whole
 * line.
 */
import { answerWith } from '@/cube/shared/web-worker';
import { maze } from '@/cube/entities/world';

import type { LinesAhead } from './lines-ahead-protocol';

answerWith<LinesAhead>(({ n, at, known, ...world }) => {
  const told = maze(world).servicesToTell({ n, at }, known);
  return { answer: { n, at, ...told }, transfer: [] };
});
