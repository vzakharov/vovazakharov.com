import {
  arrivedHome,
  endsOf,
  holesOf,
  lotMount,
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
    write({ about: 'room', room: key, owner: account, receipt });
    return null;
  };
}

export const going =
  (room: Room, floor: Floor): Ready =>
  ({ account }) => {
    const key = roomKey(room);
    const lots = floor.altered();
    if (lots.sold.get(key)?.owner !== account) return 'not-yours';
    // Whoever is short of the tax is taken there for free.
    charged(floor, account, { on: 'teleportation' });
    const { u, v, yaw, eyeAbove, scale } = arrivedHome(
      room,
      lotMount(doored, lots, room),
    );
    floor.carry(account, { room: key, u, v, yaw, eyeAbove, scale });
    return null;
  };
