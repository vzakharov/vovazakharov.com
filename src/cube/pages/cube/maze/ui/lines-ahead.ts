import { pick } from '@/kernel/shared/lib/collections';

import { openAsking } from '@/cube/shared/web-worker';
import {
  maze,
  METRO_FLOOR,
  planted,
  type Room,
  type Service,
  squareHolding,
  squareKey,
} from '@/cube/entities/world';

import type { LinesAhead } from './lines-ahead-protocol';

const rolled = maze(planted);

/** The page's one worker that lays lines, the page laying them a stretch a frame once there is none. */
const layer = openAsking<LinesAhead>(
  'lines ahead',
  () =>
    new Worker(new URL('lines-ahead-worker.ts', import.meta.url), {
      type: 'module',
    }),
  (laid) => {
    rolled.tellServices(laid, laid);
    return squareKey(laid);
  },
);

/** The lines by the last place that had all of its own laid, to go on with until the next has. */
let latest: readonly Service[] = [];

/** What resolves once the lines by `room` are laid, having them laid; null where they are, or are left to the page. */
function laying(room: Room): Promise<void> | null {
  const square = squareHolding(room);
  if (layer.isGone() || rolled.isServed(square)) return null;
  return layer.ask(
    squareKey(square),
    () => ({
      ...pick(square, 'n', 'at'),
      ...pick(planted, 'seed', 'maze'),
      known: rolled.servicesKnown(),
    }),
    true,
  );
}

/**
 * The metro's lines by `room` with their trains, the nearest first, as far as
 * they are laid by now. Has the rest laid, and until it is, answers with those
 * by the last place that had all of its own. Cheap enough to be asked each
 * frame.
 */
export function servicesNear(room: Room): readonly Service[] {
  if (room.n !== METRO_FLOOR) return [];
  const laid = laying(room);
  if (laid === null) latest = rolled.servicesBy(room);
  else laid.catch(reportError);
  return latest;
}

/** Resolves once `servicesNear` the room has all there are. */
export async function linesLaid(room: Room): Promise<void> {
  if (room.n === METRO_FLOOR) await laying(room);
}
