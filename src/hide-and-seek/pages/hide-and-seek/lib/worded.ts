import { type Room, roomNumber } from '@/cube/entities/world';

/** `message` with each of its `{places}` filled from `values`. */
export const filled = (
  message: string,
  values: Readonly<Record<string, string | number>>,
): string =>
  message.replaceAll(/{(\w+)}/g, (place, name: string) =>
    String(values[name] ?? place),
  );

/** `seconds` as minutes and seconds. */
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The number and the floor `room` is called by in the game. */
export const calledBy = (room: Room) => ({
  room: roomNumber(room).toLocaleString('en'),
  floor: room.n,
});
