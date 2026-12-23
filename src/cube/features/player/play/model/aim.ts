import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Doors,
  type InRoom,
  type Lying,
  pillOn,
  type Pose,
  type Shelf,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';

import {
  canPress,
  canTouch,
  doorsFaced,
  doorwayAt,
  footOf,
  type OpenDoor,
} from '../../body';

/**
 * What a press of the hand answers: the room's pill, its matchbox, the
 * mannequin standing in it, its sign, or a closed door, opened.
 */
export type Aim =
  | { at: 'pill' }
  | { at: 'matchbox'; box: Lying }
  | { at: 'mannequin'; feet: Vec3 }
  | { at: 'sign' }
  | { at: 'door'; door: OpenDoor };

/**
 * What a room offers the hand besides its pill and its doors, null where it
 * has none: the sign, the matchbox lying in it, and the mannequin standing in
 * it, by its feet.
 */
export type Around = {
  sign: WallMounted | null;
  box: Lying | null;
  feet: Vec3 | null;
};

export const NOTHING: Around = { sign: null, box: null, feet: null };

/**
 * What a body can press in its room: the pill's shelf where the room has one,
 * what else is `Around`, and which walls hold a door, none where it is absent.
 */
export type Pressable = Partial<Doors> & Around & { shelf: Shelf | null };

/** How far off the gaze of a body at `pose` the point `at` is, in radians. */
const offGaze = (pose: Pose, { u, v }: InRoom): number =>
  Math.abs(shortTurn(Math.atan2(v - pose.v, u - pose.u) - pose.yaw));

/**
 * What a press of the hand by a body at `pose` answers, of the pill it can
 * take, the matchbox and the mannequin it can touch, the sign it can press and the closed doors it faces: the one nearest
 * its gaze, a tie going in that order; null where it reaches none.
 */
export function aimOf(
  pose: Pose,
  { shelf, sign, box, feet, isDoor }: Pressable,
): Aim | null {
  const aims: Array<{ aim: Aim; off: number }> = [];
  const touchable = (aim: Aim, at: Vec3): void => {
    const foot = footOf(at);
    if (canTouch(pose, foot)) aims.push({ aim, off: offGaze(pose, foot) });
  };
  if (shelf !== null) touchable({ at: 'pill' }, pillOn(shelf).centre);
  if (box !== null) touchable({ at: 'matchbox', box }, box.at);
  if (feet !== null) touchable({ at: 'mannequin', feet }, feet);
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
