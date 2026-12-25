import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Doors,
  type Find,
  type InRoom,
  type LyingPen,
  pillOn,
  type Pose,
  type Posed,
  type Shelf,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';

import {
  canLight,
  canPress,
  canTouch,
  doorsFaced,
  doorwayAt,
  footAt,
  type OpenDoor,
  type WithMatch,
} from '../../body';

/**
 * What a press of the hand answers: the room's pill, the `Find` in it, the
 * `LyingPen` in it, the sheet of paper on its floor, the phone ringing in it,
 * its sign, the place for a drawing on its wall, or a closed door, opened.
 */
export type Aim =
  | { at: 'pill' }
  | { at: 'find'; find: Find }
  | { at: 'pen'; pen: LyingPen }
  | { at: 'sheet' }
  | { at: 'phone' }
  | { at: 'sign' }
  | { at: 'pin' }
  | { at: 'door'; door: OpenDoor };

/** The mannequin of a room, by where on its chest a hand meets it, null where it has none. */
type WithChest = { chest: Vec3 | null };

/** What presses answer: the hand's `aim`, and the `target` of what is fired. */
export type Pressed = { aim: Aim | null; target: Vec3 | null };

/**
 * What a room offers the hand of what the world prices, null where it has
 * none: the find and the pen lying in it, the mannequin standing in it, the
 * `sheet` of paper on its floor, and the place on its wall a drawing may still
 * be `pin`ned at.
 */
export type Priceable = WithChest & {
  find: Find | null;
  pen: LyingPen | null;
  sheet: Vec3 | null;
  pin: WallMounted | null;
};

/**
 * What a room offers the hand besides its pill and its doors: its sign too, and
 * the phone ringing on its floor, null where it has none.
 */
export type Around = Priceable & {
  sign: WallMounted | null;
  phone?: Vec3 | null;
};

export const NONE_AROUND: Around = {
  sign: null,
  find: null,
  pen: null,
  chest: null,
  sheet: null,
  pin: null,
};

/**
 * What a body can press in its room: the pill's shelf where the room has one,
 * what else is `Around`, and which walls hold a door, none where it is absent.
 */
export type Pressable = Partial<Doors> & Around & { shelf: Shelf | null };

type Armed = Posed & WithMatch;

/**
 * What firing answers for a body at `pose` with `match` in its hands: the
 * mannequin by its `chest`, where it can touch it and has a match it `canLight`
 * it with; null where firing sets off the match alone.
 */
export const targetOf = (
  { pose, match }: Armed,
  { chest }: WithChest,
): Vec3 | null =>
  chest !== null && canLight(match) && canTouch(pose, footAt(chest))
    ? chest
    : null;

/**
 * `aimOf` a body at `pose` with `match` in its hands, if any. Whatever else has
 * a price is out of the question while firing has a target: the one price tag
 * shown is the target's.
 */
export const aimFor = (body: Armed, pressable: Pressable): Aim | null =>
  aimOf(
    body.pose,
    targetOf(body, pressable) === null
      ? pressable
      : { ...pressable, find: null, pen: null, sheet: null, pin: null },
  );

/** How far off the gaze of a body at `pose` the point `at` is, in radians. */
const offGaze = (pose: Pose, { u, v }: InRoom): number =>
  Math.abs(shortTurn(Math.atan2(v - pose.v, u - pose.u) - pose.yaw));

/**
 * What a press of the hand by a body at `pose` answers, of the pill it can
 * take, the find, the pen, the sheet and the phone it can touch, the sign and
 * the place for a drawing it can press and the closed doors it faces: the one
 * nearest its gaze, a tie going in that order; null where it reaches none.
 */
export function aimOf(
  pose: Pose,
  { shelf, sign, find, pen, sheet, pin, phone = null, isDoor }: Pressable,
): Aim | null {
  const aims: Array<{ aim: Aim; off: number }> = [];
  const touchable = (aim: Aim, at: Vec3): void => {
    const foot = footAt(at);
    if (canTouch(pose, foot)) aims.push({ aim, off: offGaze(pose, foot) });
  };
  if (shelf !== null) touchable({ at: 'pill' }, pillOn(shelf).centre);
  const pressable = (aim: Aim, mounted: WallMounted | null): void => {
    if (mounted === null || !canPress(pose, mounted)) return;
    aims.push({ aim, off: offGaze(pose, mounted.at) });
  };
  if (find !== null) touchable({ at: 'find', find }, find.at);
  if (pen !== null) touchable({ at: 'pen', pen }, pen.at);
  if (sheet !== null) touchable({ at: 'sheet' }, sheet);
  if (phone !== null) touchable({ at: 'phone' }, phone);
  pressable({ at: 'sign' }, sign);
  pressable({ at: 'pin' }, pin);
  for (const door of isDoor === undefined ? [] : doorsFaced(pose, isDoor)) {
    aims.push({
      aim: { at: 'door', door },
      off: offGaze(pose, doorwayAt(pose, door)),
    });
  }
  return aims.toSorted((a, b) => a.off - b.off)[0]?.aim ?? null;
}
