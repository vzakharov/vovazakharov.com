import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import { type Facet, placed, type Pose, roomKey } from '@/cube/entities/world';
import {
  pinnedFacets,
  type PinSpot,
  type RestroomClock,
} from '@/cube/features/decor';

<<<<<<< HEAD:src/cube/pages/cube/ui/pinned-board.ts
import type { DrawingOf } from '../lib/drawings';
import type { Scenery } from '../lib/mesh';
import { sheetId, twitchAt, UNSTIRRED } from '../lib/twitch';
import type { HungBoards } from './board-textures';
import type { SheetHanging, Sheets } from './twitching-sheets';
=======
import type { Boards, HungBoards, Scenery } from '../../mesh';
import { type DrawingOf, drawInk, drawSheet } from '../../paper';
>>>>>>> origin/main:src/cube/pages/cube/boards/ui/pinned-board.ts

const NONE_PINNED: HungBoards = { key: '', boards: [] };

/** An instant of a world: what players have done to it, and the drawings hung there. */
type Hung = AtEpoch & InWorld & { drawingOf: DrawingOf };

/**
 * The drawings the world has hung in the restrooms of `clocks`, each at its
 * room's spot of `pins` and as restless as its clock has it, as the eye at
 * `pose` sees them, packed by `paper`: one the page has not got yet hangs once
 * it has.
 */
export function pinnedAt(
  pose: Pose,
  clocks: readonly RestroomClock[],
  pins: ReadonlyMap<string, PinSpot>,
  paper: (facets: readonly Facet[]) => Scenery,
): (hung: Hung, sheets: Sheets) => HungBoards {
  const hangers = clocks.flatMap(({ room, pace }) => {
    const key = roomKey(room);
    const spot = pins.get(key);
    if (spot === undefined) return [];
    const facets = pinnedFacets(spot, room, placed(pose, room));
    return [{ key, pace, scenery: paper(facets) }];
  });
  return ({ world: { drawings }, epochMs, drawingOf }, sheets) => {
    const hanging = hangers.flatMap(
      ({ key, pace, scenery }): SheetHanging[] => {
        const pinned = drawings.get(key);
        if (pinned === undefined || pinned.fate === 'hidden') return [];
        const drawing = drawingOf(key, pinned);
        if (drawing === null) return [];
        const id = sheetId(key, pinned);
        const isRetired = pinned.fate === 'retired';
        const twitch = isRetired ? UNSTIRRED : twitchAt(id, pace, { epochMs });
        return [{ id, sheet: { sheetOf: key, drawing }, twitch, scenery }];
      },
    );
    const boards = sheets(hanging);
    return boards.length === 0
      ? NONE_PINNED
      : { key: boards.map(({ id }) => id).join(' '), boards };
  };
}
