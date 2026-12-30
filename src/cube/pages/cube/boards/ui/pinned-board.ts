import { pick } from '@/kernel/shared/lib/collections';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import {
  type Facet,
  placed,
  type Pose,
  roomKey,
  stepped,
  STEPS,
} from '@/cube/entities/world';
import { madeOf, outingOf } from '@/cube/features/creatures';
import {
  pinnedFacets,
  type PinSpot,
  type RestroomClock,
} from '@/cube/features/decor';
<<<<<<< HEAD
import { type Creature, madeOf, outingOf } from '@/cube/features/happenings';
=======
import { awayNote, type WithDrawingOf } from '@/cube/features/paper';
>>>>>>> origin/creatures

import type { Lamplit } from '../../lens';
import type { HungBoards, Scenery } from '../../mesh';
import {
  bulgeAt,
  lampsLeft,
  leavingAt,
  leftId,
  raised,
  type SheetHanging,
  sheetId,
  type Sheets,
  type SheetUp,
  stillOn,
  twitchAt,
  UNSTIRRED,
} from '../../pinned';

/** A sheet to hang, and whether it is only a note: nothing in it stirs. */
type Up = SheetUp & { isNote: boolean };

/** A sheet hung, and what it does to the lamps of its room. */
type Restless = SheetHanging & NonNullable<Lamplit['lamps']>;

/**
 * The drawings hung at an instant, the keys of the restrooms they are `shownIn`,
 * and what they do to the lamps over them.
 */
type PinnedUp = HungBoards & Lamplit & { shownIn: readonly string[] };

const NONE_PINNED: PinnedUp = { key: '', boards: [], shownIn: [], lamps: null };

/** An instant of a world: what players have done to it, and the drawings hung there. */
type Hung = AtEpoch & InWorld & WithDrawingOf;

/** The sheet `up` as `creature` leaves it: what never comes off the paper, and the rest on it in the frames it is left or come back to in. */
const leftBy = ({ id, sheet }: Up, creature: Creature): SheetUp => ({
  id: leftId(id),
  sheet: { ...sheet, drawing: stillOn(creature, 0) },
  inFrame: (frame) => stillOn(creature, frame),
  ahead: leavingAt({ creature, climbedFor: 0 }).frames,
});

/**
 * The drawings the world has hung in the restrooms of `clocks`, each at its
 * room's spot of `pins` and as restless as its clock has it, its paper bulging
 * and its room's lamps faltering with it, as the eye at `pose` sees them, packed
 * by `paper`: one the page has not got or painted yet hangs once it has. Those
 * in the rooms next to the eye's are got and painted before a door shows them.
 * A hidden one has left a note in its place, which hangs still. One a creature
 * is out of loses its lines as that climbs out, and hangs so until it is back.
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
  const beside = STEPS.map((step) => roomKey(stepped(pose, step)));
  return ({ world: { drawings }, epochMs, drawingOf }, sheets) => {
    const upIn = (key: string): Up | null => {
      const pinned = drawings.get(key);
      if (pinned === undefined) return null;
      const isNote = pinned.fate === 'hidden';
      const id = sheetId(key, pinned);
      const drawing = isNote ? awayNote(id) : drawingOf(key, pinned);
      if (drawing === null) return null;
      return { id, sheet: { sheetOf: key, drawing }, isNote };
    };
    const hanging = hangers.flatMap(
      ({ key, room, pace, facets, flat }): Restless[] => {
        const up = upIn(key);
        if (up === null) return [];
        const { id, sheet, isNote } = up;
        const at = { epochMs };
        const outing = outingOf(drawings.get(key), pace, at);
        if (outing !== null) {
          const twitch = leavingAt(outing);
          const left = leftBy(up, outing.creature);
          return [{ ...left, twitch, scenery: flat, room, left: 1 }];
        }
        const twitch = isNote ? UNSTIRRED : twitchAt(id, pace, at);
        const relief = isNote ? null : bulgeAt(id, pace, at);
        const left = isNote ? 1 : lampsLeft(id, pace, at);
        const scenery =
          relief === null
            ? flat
            : paper(facets.flatMap((facet) => raised(facet, relief)));
        return [{ id, sheet, twitch, scenery, room, left }];
      },
    );
    const soon = [...beside, ...hangers.map(({ key }) => key)].flatMap(
      (key) => {
        const up = upIn(key);
        if (up === null) return [];
        // Either may be the next to hang, when its night falls or ends.
        const creature = madeOf(drawings.get(key));
        return creature === null ? [up] : [up, leftBy(up, creature)];
      },
    );
    const boards = sheets(hanging, soon);
    if (hanging.length === 0) return NONE_PINNED;
    const shown = boards.map(({ id }) => id).join(' ');
    const crying = hanging.find(({ left }) => left < 1);
    // The shaders take one restroom's: an eye hardly ever sees into two.
    const [haunted = null] = crying === undefined ? hanging : [crying];
    const lamps = haunted && pick(haunted, 'room', 'left');
    // Paper that bulges is another shape at every instant.
    const key = crying === undefined ? shown : `${shown} ${epochMs}`;
    const shownIn = boards.map(({ sheetOf }) => sheetOf);
    return { key, boards, shownIn, lamps };
  };
}
