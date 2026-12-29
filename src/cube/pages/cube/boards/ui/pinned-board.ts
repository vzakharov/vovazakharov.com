import { pick } from '@/kernel/shared/lib/collections';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import { type Facet, placed, type Pose, roomKey } from '@/cube/entities/world';
import {
  pinnedFacets,
  type PinSpot,
  type RestroomClock,
} from '@/cube/features/decor';

import type { Lamplit } from '../../lens';
import type { HungBoards, Scenery } from '../../mesh';
import type { DrawingOf } from '../../paper';
import {
  bulgeAt,
  lampsLeft,
  raised,
  type SheetHanging,
  sheetId,
  type Sheets,
  twitchAt,
  UNSTIRRED,
} from '../../pinned';

/** A sheet hung, and what it does to the lamps of its room. */
type Restless = SheetHanging & NonNullable<Lamplit['lamps']>;

/** The drawings hung at an instant, and what they do to the lamps over them. */
type PinnedUp = HungBoards & Lamplit;

const NONE_PINNED: PinnedUp = { key: '', boards: [], lamps: null };

/** An instant of a world: what players have done to it, and the drawings hung there. */
type Hung = AtEpoch & InWorld & { drawingOf: DrawingOf };

/**
 * The drawings the world has hung in the restrooms of `clocks`, each at its
 * room's spot of `pins` and as restless as its clock has it, its paper bulging
 * and its room's lamps faltering with it, as the eye at `pose` sees them, packed
 * by `paper`: one the page has not got yet hangs once it has.
 */
export function pinnedAt(
  pose: Pose,
  clocks: readonly RestroomClock[],
  pins: ReadonlyMap<string, PinSpot>,
  paper: (facets: readonly Facet[]) => Scenery,
): (hung: Hung, sheets: Sheets) => PinnedUp {
  const hangers = clocks.flatMap(({ room, pace }) => {
    const key = roomKey(room);
    const spot = pins.get(key);
    if (spot === undefined) return [];
    const facets = pinnedFacets(spot, room, placed(pose, room));
    return [{ key, room, pace, facets, flat: paper(facets) }];
  });
  return ({ world: { drawings }, epochMs, drawingOf }, sheets) => {
    const hanging = hangers.flatMap(
      ({ key, room, pace, facets, flat }): Restless[] => {
        const pinned = drawings.get(key);
        if (pinned === undefined || pinned.fate === 'hidden') return [];
        const drawing = drawingOf(key, pinned);
        if (drawing === null) return [];
        const id = sheetId(key, pinned);
        const isRetired = pinned.fate === 'retired';
        const twitch = isRetired ? UNSTIRRED : twitchAt(id, pace, { epochMs });
        const relief = isRetired ? null : bulgeAt(id, pace, { epochMs });
        const left = isRetired ? 1 : lampsLeft(id, pace, { epochMs });
        const scenery =
          relief === null
            ? flat
            : paper(facets.flatMap((sheet) => raised(sheet, relief)));
        const sheet = { sheetOf: key, drawing };
        return [{ id, sheet, twitch, scenery, room, left }];
      },
    );
    const boards = sheets(hanging);
    if (boards.length === 0) return NONE_PINNED;
    const shown = boards.map(({ id }) => id).join(' ');
    const crying = hanging.find(({ left }) => left < 1);
    // The shaders take one restroom's: an eye hardly ever sees into two.
    const [haunted = null] = crying === undefined ? hanging : [crying];
    const lamps = haunted && pick(haunted, 'room', 'left');
    // Paper that bulges is another shape at every instant.
    const key = crying === undefined ? shown : `${shown} ${epochMs}`;
    return { key, boards, lamps };
  };
}
