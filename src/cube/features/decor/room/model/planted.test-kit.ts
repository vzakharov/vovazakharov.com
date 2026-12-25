import {
  type Find,
  holesOf,
  lyingAt,
  matchboxQuads,
  maze,
  mazeDoored,
  planted,
  type Room,
  type Setting,
  settingOf,
  traits,
} from '@/cube/entities/world';

import { type Bounds, boundsOf } from '../../place';

/** The planted world's setting of `room`. */
export async function plantedSetting(room: Room): Promise<Setting> {
  const holeOf = await holesOf(planted, [room]);
  return settingOf(
    mazeDoored(maze(planted.seed)),
    traits(planted.seed),
    room,
    holeOf(room),
  );
}

/** What `find` takes up where it lies, as a matchbox. */
export const boxOf = (find: Find): Bounds =>
  boundsOf(
    matchboxQuads(lyingAt({ ...find, as: 'matchbox' }), 1, find.room, {
      paper: 0,
      prints: [],
    }),
  );
