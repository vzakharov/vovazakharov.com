import {
  type Find,
  holesOf,
  lyingAt,
  type LyingPen,
  matchboxQuads,
  maze,
  mazeDoored,
  penQuads,
  planted,
  type Room,
  type Setting,
  settingOf,
  traits,
  type Vec3,
  type WithQuads,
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

/** What `pen` takes up where it lies. */
export const spaceOf = (pen: LyingPen): Bounds =>
  boundsOf(penQuads(lyingAt(pen), 1, pen.room, pen));

/** Whether what lies at a point of the room lies on a level top of `quads`. */
export const isUnder = ({ quads }: WithQuads, [x, y, z]: Vec3): boolean =>
  quads.some((quad) => {
    const { least, most } = boundsOf([quad]);
    const isTop = quad.normal[1] > 0.999 && Math.abs(most[1] - y) < 0.001;
    const isOver =
      least[0] <= x && x <= most[0] && least[2] <= z && z <= most[2];
    return isTop && isOver;
  });
