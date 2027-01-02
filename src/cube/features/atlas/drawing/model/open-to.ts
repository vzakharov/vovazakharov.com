import type { Step } from '@/cube/entities/world';

import type { Shown, Way } from './shown';

export const wayOn = ({ ways }: Shown, [dx, dy]: Step): Way | undefined =>
  ways.find(({ step: [x, y] }) => x === dx && y === dy);

/** Whether a side looked at has nothing standing at it, not even an open door. */
export const isOpenWide = ({ passing, drawn }: Way): boolean =>
  passing === 'open' && drawn === null;

/** Finds the room beside another on a step, where nothing stands between them. */
export type OpenTo = (room: Shown, step: Step) => Shown | undefined;

/** The rooms `shown`, by their keys. */
export const byKey = (shown: readonly Shown[]): ReadonlyMap<string, Shown> =>
  new Map(shown.map((room) => [room.key, room]));

export const openAmong =
  (rooms: ReadonlyMap<string, Shown>): OpenTo =>
  (room, step) => {
    const way = wayOn(room, step);
    return way !== undefined && isOpenWide(way)
      ? rooms.get(way.next)
      : undefined;
  };
