import { pick } from '@/kernel/shared/lib/collections';

import {
  arrivedHome,
  endsOf,
  holesOf,
  lotSign,
  parent,
  planted,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import {
  bought,
  charged,
  doored,
  type Floor,
  isBy,
  type Ready,
} from '../../floor';

export async function buying(room: Room, floor: Floor): Promise<Ready> {
  const { altered, write } = floor;
  const key = roomKey(room);
  const known = await holesOf(
    planted,
    room.n === 1 ? [room] : [room, parent(room)],
  );
  return (orderer) => {
    const { account, at } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const { sold } = altered();
    if (sold.has(key)) return 'sold';
    const sign = lotSign(
      doored,
      { sold, viewer: account },
      room,
      endsOf(known),
    );
    if (sign === null) return 'nothing-there';
    const receipt = bought(floor, orderer, ['room', room.n]);
    if (typeof receipt === 'string') return receipt;
    // The world's own mount, whatever the page's was worked out from.
    const mount = pick(sign, 'at', 'facing', 'onPost');
    write({ about: 'room', room: key, owner: account, mount, receipt });
    return null;
  };
}

export const going =
  (room: Room, floor: Floor): Ready =>
  ({ account }) => {
    const key = roomKey(room);
    const lot = floor.altered().sold.get(key);
    if (lot?.owner !== account) return 'not-yours';
    const denied = charged(floor, account, { on: 'teleportation' });
    if (denied !== null) return denied;
    const { u, v, yaw, eyeAbove, scale } = arrivedHome(room, lot.mount);
    floor.carry(account, { room: key, u, v, yaw, eyeAbove, scale });
    return null;
  };
