/** Where the arcade machines stand, and a body before one, for the scripts that go up to them. */
import { themeOf } from '@/cube/entities/theme';
import {
  maze,
  mazeDoored,
  planted,
  type Pose,
  type Room,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { type Cabinet, equipped } from '@/cube/features/decor';
import { EYE_HEIGHT } from '@/cube/features/player';
import { centreOf, seatAt, takenFrom } from '@/cube/pages/cube/index.node-safe';

const walls = mazeDoored(maze(planted));
const rolled = traits(planted.seed);

/** How far before a glass a body stands to look at it, in room sides. */
export const BEFORE_GLASS = 0.34;

/** How far off its room's walls a body stands clear of them. */
const OFF_WALLS = 0.1;

/** The cabinets of each room of floor `n`, from its middle on. */
function* cabinetsByRoom(n: number): Generator<readonly Cabinet[]> {
  const side = 2n ** BigInt(n - 1);
  const across = side < 30n ? side : 30n;
  for (let at = 0n; at < across * across; at += 1n) {
    const [x, y] = [(side - across) / 2n + (at % across), at / across];
    const room: Room = { n, x, y: (side - across) / 2n + y };
    const setting = settingOf(walls, rolled, room, null);
    yield equipped(setting, themeOf(n)).cabinets;
  }
}

/** The one after `nth` others that `suit` on floor `n`, counted from its middle; `suits` is told of all in the room. */
export function cabinetOf(
  n: number,
  nth: number,
  suits: (cabinet: Cabinet, inRoom: readonly Cabinet[]) => boolean = () => true,
): Cabinet {
  const suiting = cabinetsByRoom(n).flatMap((inRoom) =>
    inRoom.filter((cabinet) => suits(cabinet, inRoom)),
  );
  const found = [...suiting.take(nth + 1)].at(nth);
  if (found === undefined) throw new Error(`Floor ${String(n)} has too few`);
  return found;
}

/**
 * As `cabinetOf`, of those alone that two bodies `standing` at `BEFORE_GLASS`
 * are both offered, one square before it and one turned `askew`: near enough
 * neighbours take whoever stands beside a cabinet for their own.
 */
export const cabinetForTwo = (n: number, nth: number, askew: number): Cabinet =>
  cabinetOf(n, nth, (cabinet, inRoom) =>
    [0, askew].every((turned) => {
      const pose = standing(cabinet, BEFORE_GLASS, turned);
      const isClear = [pose.u, pose.v].every(
        (along) => along > OFF_WALLS && along < 1 - OFF_WALLS,
      );
      const offered = takenFrom(
        pose,
        inRoom.map((built) => ({ built })),
      );
      return isClear && offered?.built === cabinet;
    }),
  );

/** A body on its feet before `cabinet`, `off` from its glass and turned `askew`. */
export function standing(cabinet: Cabinet, off: number, askew = 0): Pose {
  const { u, v, yaw, ...seat } = seatAt(
    cabinet,
    {
      ...cabinet.room,
      u: 0,
      v: 0,
      yaw: 0,
      elevation: 0,
      eyeAbove: 0,
      scale: 1,
    },
    1,
  );
  const [x, y, z] = centreOf(cabinet.glass);
  const [du, dv] = [Math.cos(yaw + askew), Math.sin(yaw + askew)];
  return {
    ...seat,
    u: x - du * off,
    v: z - dv * off,
    yaw: yaw + askew,
    eyeAbove: EYE_HEIGHT,
    elevation: Math.atan2(y - EYE_HEIGHT, off) * 0.6,
  };
}
