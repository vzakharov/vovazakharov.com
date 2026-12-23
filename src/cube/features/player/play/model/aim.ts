import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Doors,
  type Find,
  type InRoom,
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
  type InHand,
  isUnstruck,
  type OpenDoor,
  type WithMatch,
} from '../../body';

/**
 * What a press of the hand answers: the room's pill, the `Find` in it, the
 * phone ringing in it, the mannequin standing in it, its sign, or a closed
 * door, opened.
 */
export type Aim =
  | { at: 'pill' }
  | { at: 'find'; find: Find }
  | { at: 'phone' }
  | { at: 'mannequin'; chest: Vec3 }
  | { at: 'sign' }
  | { at: 'door'; door: OpenDoor };

/**
 * What a room offers the hand of what the world prices, null where it has
 * none: the find lying in it, and the mannequin standing in it,
 * by where on its chest a hand held out to it meets it.
 */
export type Priceable = { find: Find | null; chest: Vec3 | null };

/**
 * What a room offers the hand besides its pill and its doors: its sign too, and
 * the phone ringing on its floor, null where it has none.
 */
export type Around = Priceable & {
  sign: WallMounted | null;
  phone?: Vec3 | null;
};

export const NONE_AROUND: Around = { sign: null, find: null, chest: null };

/**
 * What a body can press in its room: the pill's shelf where the room has one,
 * what else is `Around`, and which walls hold a door, none where it is absent.
 */
export type Pressable = Partial<Doors> & Around & { shelf: Shelf | null };

/**
 * What of `pressable` a body with `match` in its hands, if any, can press: with
 * a box out and none of it struck it takes a find, and nothing else, and only a
 * match it `canLight` with does anything to a mannequin.
 */
const pressableWith = (
  match: InHand | null,
  pressable: Pressable,
): Pressable =>
  match === null
    ? { ...pressable, chest: null }
    : {
        ...pressable,
        shelf: null,
        find: isUnstruck(match) ? pressable.find : null,
        phone: null,
        chest: canLight(match) ? pressable.chest : null,
      };

type AimForParams = Posed & WithMatch;

/** `aimOf` a body at `pose` with `match` in its hands, if any. */
export const aimFor = (
  { pose, match }: AimForParams,
  pressable: Pressable,
): Aim | null => aimOf(pose, pressableWith(match, pressable));

/** How far off the gaze of a body at `pose` the point `at` is, in radians. */
const offGaze = (pose: Pose, { u, v }: InRoom): number =>
  Math.abs(shortTurn(Math.atan2(v - pose.v, u - pose.u) - pose.yaw));

/**
 * What a press of the hand by a body at `pose` answers, of the pill it can
 * take, the find, the phone and the mannequin it can touch, the sign it can
 * press and the closed doors it faces: the one nearest its gaze, a tie going in
 * that order; null where it reaches none.
 */
export function aimOf(
  pose: Pose,
  { shelf, sign, find, phone = null, chest, isDoor }: Pressable,
): Aim | null {
  const aims: Array<{ aim: Aim; off: number }> = [];
  const touchable = (aim: Aim, at: Vec3): void => {
    const foot = footAt(at);
    if (canTouch(pose, foot)) aims.push({ aim, off: offGaze(pose, foot) });
  };
  if (shelf !== null) touchable({ at: 'pill' }, pillOn(shelf).centre);
  if (find !== null) touchable({ at: 'find', find }, find.at);
  if (phone !== null) touchable({ at: 'phone' }, phone);
  if (chest !== null) touchable({ at: 'mannequin', chest }, chest);
  if (sign !== null && canPress(pose, sign)) {
    aims.push({ aim: { at: 'sign' }, off: offGaze(pose, sign.at) });
  }
  for (const door of isDoor === undefined ? [] : doorsFaced(pose, isDoor)) {
    aims.push({
      aim: { at: 'door', door },
      off: offGaze(pose, doorwayAt(pose, door)),
    });
  }
  return aims.toSorted((a, b) => a.off - b.off)[0]?.aim ?? null;
}
