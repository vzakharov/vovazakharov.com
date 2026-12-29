import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import { type Facet, placed, type Pose, roomKey } from '@/cube/entities/world';
import {
  type PacedRoom,
  pinnedFacets,
  type PinSpot,
} from '@/cube/features/decor';

import type { HungBoards, Scenery } from '../../mesh';
import type { DrawingOf } from '../../paper';
import {
  type Cry,
  cryAt,
  type SheetHanging,
  sheetId,
  type Sheets,
  twitchAt,
  UNSTIRRED,
} from '../../pinned';

/** The drawings' boards as they hang at one instant, and the cries heard or about to be. */
type Pinned = HungBoards & { cries: readonly Cry[] };

const NONE_PINNED: Pinned = { key: '', boards: [], cries: [] };

/** An instant of a world: what players have done to it, and the drawings hung there. */
type Hung = AtEpoch & InWorld & { drawingOf: DrawingOf };

/**
 * The drawings the world has hung in the restrooms of `clocks`, each at its
 * room's spot of `pins` and as restless as its clock has it, as the eye at
 * `pose` sees them, packed by `paper`, and their cries. One the page has not got
 * yet hangs, and cries, once it has.
 */
export function pinnedAt(
  pose: Pose,
  clocks: readonly PacedRoom[],
  pins: ReadonlyMap<string, PinSpot>,
  paper: (facets: readonly Facet[]) => Scenery,
): (hung: Hung, sheets: Sheets) => Pinned {
  const hangers = clocks.flatMap(({ room, pace }) => {
    const key = roomKey(room);
    const spot = pins.get(key);
    if (spot === undefined) return [];
    const facets = pinnedFacets(spot, room, placed(pose, room));
    const { u, v } = spot.at;
    const source = [u, spot.hungAt, v] as const;
    return [{ key, room, source, pace, scenery: paper(facets) }];
  });
  return ({ world: { drawings }, epochMs, drawingOf }, sheets) => {
    const cries: Cry[] = [];
    const hanging = hangers.flatMap(
      ({ key, room, source, pace, scenery }): SheetHanging[] => {
        const pinned = drawings.get(key);
        if (pinned === undefined || pinned.fate === 'hidden') return [];
        const drawing = drawingOf(key, pinned);
        if (drawing === null) return [];
        const id = sheetId(key, pinned);
        const isRetired = pinned.fate === 'retired';
        const twitch = isRetired ? UNSTIRRED : twitchAt(id, pace, { epochMs });
        const cry = isRetired ? null : cryAt(id, pace, { epochMs });
        if (cry !== null) cries.push({ ...cry, cue: 'cry', source, room });
        return [{ id, sheet: { sheetOf: key, drawing }, twitch, scenery }];
      },
    );
    const boards = sheets(hanging);
    return boards.length === 0
      ? NONE_PINNED
      : { key: boards.map(({ id }) => id).join(' '), boards, cries };
  };
}
