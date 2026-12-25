import type { Drawing } from '@/cube/shared/backend-protocol';
import {
  blended,
  type LooseSheet,
  ownSheet,
  placed,
  roomKey,
  SHEET_SIZE,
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

import type { WithDrawing, WithHung } from '../lib/drawings';
import type { SheetInHands } from '../lib/play';
import { looseName } from '../lib/sheet-paper';
import type { WorldLink } from '../lib/world-link';
import type { Known } from './cube-mesh';

/**
 * The player's sheet of paper as the page has it out, `isInked` where the page
 * shows what is drawn on it by itself, over the scene.
 */
export type SheetLaid = Holding & WithDrawing & { isInked: boolean };

/**
 * What becomes of the sheet the page has out: it is `up` in the hands, where it
 * is to be and its face to the eyes; `coming` there, or turned over; or `flat`
 * on the page alone, there being no hands before the eyes.
 */
export type SheetHeld = 'flat' | 'coming' | 'up';

/** What a walk hears of the player's sheet, and tells of it. */
export type SheetHooks = {
  /** The sheet as the page has it out, null while it is in the pocket. */
  laid: () => SheetLaid | null;
  /** Hears what becomes of it, every frame. */
  setSheetHeld: (how: SheetHeld) => void;
};

/** What a hand that pins the sheet asks of it. */
export type Hanging = {
  /** What is drawn on the sheet that was out last. */
  drawn: () => Drawing;
  /** Hears that `drawing` hangs in the restroom of key `room`, by the world's word. */
  hang: (room: string, drawing: Drawing) => void;
};

const BLANK: Drawing = [];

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
 * The player's sheet of paper in their hands, frame by frame: spread before
 * them for as long as the page has it `laid` out, and pinned up on `pin`. What
 * is drawn on it stays with it as it goes down, and as it goes up on a wall,
 * when `link` says it is the player's no more.
 */
export function walkSheet(
  { altered, purse }: WorldLink,
  { laid, setSheetHeld }: SheetHooks,
) {
  /** The sheet the page last had out, and what was on it. */
  let last: { sheet: LooseSheet; drawing: Drawing } | null = null;
  /** The sheet as this frame has it out. */
  let out: SheetLaid | null = null;
  let isDue = false;
  /** What of the player's own the walls are yet to show. */
  const hung: WithHung['hung'] = new Map();
  const hanging: Hanging = {
    drawn: () => last?.drawing ?? BLANK,
    hang: (room, drawing) => {
      hung.set(room, drawing);
    },
  };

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
      const own = purse()?.sheet ?? null;
      out = own === null ? null : laid();
      const pin = isDue ? pinAt(pose, known) : null;
      isDue = false;
      if (own === null || out === null) return { spread: null, pin };
      const { drawing, held, isTurned } = out;
      const sheet = ownSheet(own);
      last = { sheet, drawing };
      return { spread: { sheet, held, isTurned }, pin };
    },
    /** The sheet in the hands of `player`, and what the scene shows on it; the page is told how it is. */
    inHands: (player: Player, halfAcross: number): SheetInHands | null => {
      const held = isHung(player) ? null : sheetOf(player, halfAcross);
      const isUp = out !== null && player.act === null;
      setSheetHeld(isUp && isSpread(player.found) ? 'up' : 'coming');
      if (held === null) return null;
      const isLast =
        last !== null && looseName(last.sheet) === looseName(held.sheet);
      const isBare = out?.isInked === true || !isLast;
      return { ...held, drawing: isBare ? BLANK : (last?.drawing ?? BLANK) };
    },
    /** Has no hands to hold it: the player is outdoors, or dying. */
    rest: (): void => {
      out = null;
      setSheetHeld('flat');
    },
  };
}
