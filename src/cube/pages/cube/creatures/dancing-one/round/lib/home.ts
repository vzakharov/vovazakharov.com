import type { InRoom, Setting } from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';

import { facingYaw, type Floor } from '../../../roam';
import type { Mark } from '../../figure';
import { type Both, groundsIn, SIZES } from './sizes';

/** How far out of the wall its sheet hangs on the big one stands once it is out, where there is room, and how far to a side the feet, in room sides. */
const OUT = 0.488;
const ASIDE = 0.2;
/** Nearer than this to where the big one stands or comes by, the feet are in its way. */
const IN_THE_WAY = 0.17;

/** Places looked at along either wall of a room. */
const LOOKED_AT = 48;

const offFrom = (a: InRoom, b: InRoom): number =>
  Math.hypot(a.u - b.u, a.v - b.v);

/** The place of `floor` nearest to `wanted` with `room` about it that `isFit`; `wanted` itself where there is none. */
function nearest(
  floor: Floor,
  wanted: InRoom,
  room: number,
  isFit: (at: InRoom) => boolean = () => true,
): InRoom {
  const isGood = (at: InRoom) => floor.clearAt(at) >= room && isFit(at);
  if (isGood(wanted)) return wanted;
  let best: InRoom | null = null;
  for (let nth = 0; nth < LOOKED_AT ** 2; nth += 1) {
    const at = {
      u: ((nth % LOOKED_AT) + 0.5) / LOOKED_AT,
      v: (Math.floor(nth / LOOKED_AT) + 0.5) / LOOKED_AT,
    };
    const isNearer =
      best === null || offFrom(at, wanted) < offFrom(best, wanted);
    if (isNearer && isGood(at)) best = at;
  }
  return best ?? wanted;
}

/** Where both stand at nightfall, once they are out, and before dawn, with their backs to the stall the sheet at `spot` hangs in. */
export function homeIn(setting: Setting, spot: PinSpot): Both<Mark> {
  const { at, facing } = spot;
  const floors = groundsIn(setting);
  const yaw = facingYaw(spot);
  const [wants, makesDo] = SIZES.body.dances;
  const outBy = (out: number, aside = 0): InRoom => ({
    u: at.u + facing.u * out - facing.v * aside,
    v: at.v + facing.v * out + facing.u * aside,
  });
  const straight = outBy(OUT);
  const best = Math.max(floors.body.clearAt(straight), makesDo);
  const body = nearest(floors.body, straight, Math.min(wants, best));
  /** How far `on` is from the way out of the stall to there. */
  const offWay = (on: InRoom): number => {
    const [east, south] = [body.u - at.u, body.v - at.v];
    const share =
      ((on.u - at.u) * east + (on.v - at.v) * south) /
      (east * east + south * south);
    const held = Math.min(1, Math.max(0, share));
    return offFrom(on, { u: at.u + east * held, v: at.v + south * held });
  };
  const [one, other] = [1, -1].map((side) => {
    const wanted = {
      u: body.u - facing.v * ASIDE * side,
      v: body.v + facing.u * ASIDE * side,
    };
    const [room] = SIZES.feet.dances;
    const found = nearest(
      floors.feet,
      wanted,
      room,
      (on) => offWay(on) > IN_THE_WAY,
    );
    return { found, off: offFrom(found, wanted) };
  });
  if (one === undefined || other === undefined) throw new Error('No sides');
  const { found: feet } = other.off < one.off ? other : one;
  return { body: { ...body, yaw }, feet: { ...feet, yaw } };
}
