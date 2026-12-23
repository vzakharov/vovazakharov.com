import { type Room, roomNumber } from '@/cube/entities/world';

/** `copy` with `room`'s number in its `{number}`, in a sign's capitals. */
export const numbered = (copy: string, room: Room): string =>
  copy.replace('{number}', String(roomNumber(room))).toUpperCase();
