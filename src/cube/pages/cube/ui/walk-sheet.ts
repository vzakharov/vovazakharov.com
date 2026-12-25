import type { Drawing, Sheet } from '@/cube/shared/backend-protocol';
import {
  blended,
  looseKey,
  ownSheet,
  placed,
  roomKey,
  SHEET_SIZE,
  sheetKey,
  type ThingAt,
  UP,
} from '@/cube/entities/world';
import { pinnedFacets } from '@/cube/features/decor';
import {
  type Holding,
  isSpread,
  type Papered,
  type Player,
  sheetOf,
} from '@/cube/features/player';

import type { WithHung } from '../lib/drawings';
import { UNDRAWN } from '../lib/jottings';
import type { OwnSheet, Put } from '../lib/piles';
import type { SheetInHands } from '../lib/play';
import type { WorldLink } from '../lib/world-link';
import type { Known } from './cube-mesh';

/**
 * A sheet of the player's as the page has it out, `isInked` where the page
 * shows what is drawn on it by itself, over the scene.
 */
export type SheetLaid = Holding & OwnSheet & { isInked: boolean };

/**
 * What becomes of the sheet the page has out: it is `up` in the hands, where it
 * is to be and its face to the eyes; `coming` there, or turned over; or `flat`
 * on the page alone, there being no hands before the eyes.
 */
export type SheetHeld = 'flat' | 'coming' | 'up';

/** What a walk hears of the player's sheets, and tells of them. */
export type SheetHooks = {
  /** The one the page has out, null while all are in the pocket. */
  laid: () => SheetLaid | null;
  /** Hears what becomes of it, every frame. */
  setSheetHeld: (how: SheetHeld) => void;
  /** What is drawn on the one of key `sheet`, the same value until that changes. */
  drawnOn: (sheet: string) => Drawing;
  /** Hears that the one of key `sheet` is the player's no more. */
  spend: (sheet: string) => void;
};

/** What a hand that pins a sheet asks of it. */
export type Hanging = {
  /** The sheet that was out last, and what is drawn on it. */
  drawn: () => Put;
  /** Hears that `put` hangs in the restroom of key `room`, by the world's word. */
  hang: (room: string, put: Put) => void;
};

/** Where a sheet is to hang in the restroom of `pose`, by its place for a drawing; null where there is none. */
function pinAt({ n, x, y }: Player['pose'], { pinIn }: Known): ThingAt | null {
  const room = { n, x, y };
  const spot = pinIn(room);
  if (spot === null) return null;
  const { wide: width, long: height } = SHEET_SIZE;
  const place = placed(room, room);
  const [hung] = pinnedFacets(spot, { width, height }, room, place);
  if (hung === undefined) throw new Error('A sheet that hangs has no face');
  const { corners, normal: faceward } = hung;
  const centred = blended(corners[0], corners[2], 0.5);
  return { centred, faceward, lengthwise: UP };
}

/**
 * A sheet of the player's in their hands, frame by frame: spread before them
 * for as long as the page has it `laid` out, and pinned up on `pin`. What is
 * drawn on it stays with it as it goes down, and as it goes up on a wall, when
 * `link` says it is the player's no more.
 */
export function walkSheet(
  { altered, purse }: WorldLink,
  { laid, setSheetHeld, drawnOn, spend }: SheetHooks,
) {
  /** The sheet the page last had out. */
  let last: Sheet | null = null;
  /** The one that hangs on a wall since the last time one was pinned up. */
  let up: Put | null = null;
  /** The sheet as this frame has it out. */
  let out: SheetLaid | null = null;
  let isDue = false;
  /** What of the player's own the walls are yet to show. */
  const hung: WithHung['hung'] = new Map();
  const hanging: Hanging = {
    drawn: () => {
      if (last === null)
        throw new Error('A sheet is pinned that never was out');
      return { sheet: last, strokes: drawnOn(sheetKey(last)) };
    },
    hang: (room, put) => {
      up = put;
      hung.set(room, put.strokes);
      spend(sheetKey(put.sheet));
    },
  };

  /** What is on the sheet of key `sheet`, in the hands or, for a while yet, just pinned up. */
  const onSheet = (sheet: string): Drawing =>
    up !== null && sheetKey(up.sheet) === sheet ? up.strokes : drawnOn(sheet);

  /** Whether the sheet that `player` has just put on the wall hangs there by the world's word. */
  const isHung = ({ act, pose }: Player): boolean =>
    act?.act === 'pinning' &&
    act.isDone &&
    altered().drawings.has(roomKey(pose));

  return {
    hanging,
    hung,
    /** Has the sheet that is out pinned up where the player stands. */
    pin: (): void => {
      isDue = true;
    },
    /** What the page and the world have to say of the sheet to the next frame of `player`, once. */
    heard: ({ pose }: Player, known: Known): Papered => {
      const next = laid();
      const own = (purse()?.sheets ?? []).map((sheet) => sheetKey(sheet));
      out = next !== null && own.includes(sheetKey(next.sheet)) ? next : null;
      const pin = isDue ? pinAt(pose, known) : null;
      isDue = false;
      if (out === null) return { spread: null, pin };
      const { sheet, held, isTurned } = out;
      last = sheet;
      return { spread: { sheet: ownSheet(sheet), held, isTurned }, pin };
    },
    /** The sheet in the hands of `player`, and what the scene shows on it; the page is told how it is. */
    inHands: (player: Player, halfAcross: number): SheetInHands | null => {
      const held = isHung(player) ? null : sheetOf(player, halfAcross);
      const sheet = held === null ? null : looseKey(held.sheet);
      const isOut = out !== null && sheetKey(out.sheet) === sheet;
      const isUp = isOut && player.act === null && isSpread(player.found);
      setSheetHeld(isUp ? 'up' : 'coming');
      if (held === null || sheet === null) return null;
      const isInked = isOut && out?.isInked === true;
      return { ...held, drawing: isInked ? UNDRAWN : onSheet(sheet) };
    },
    /** Has no hands to hold it: the player is outdoors, or dying. */
    rest: (): void => {
      out = null;
      setSheetHeld('flat');
    },
  };
}
