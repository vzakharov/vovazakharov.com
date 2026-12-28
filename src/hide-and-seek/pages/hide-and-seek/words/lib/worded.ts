import { calledAs, type Room } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';

export type WithCopy = { copy: typeof COPY };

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

/** What `room` is called in the game, and its floor. */
export const calledBy = (room: Room) => ({
  room: calledAs(room),
  floor: room.n,
});
