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
import { centreOf, seatAt } from '@/cube/pages/cube/index.node-safe';

const walls = mazeDoored(maze(planted.seed));
const rolled = traits(planted.seed);

/** The cabinets of floor `n` in rooms from its middle on, a room at a time. */
function* cabinetsOf(n: number): Generator<Cabinet> {
  const side = 2n ** BigInt(n - 1);
  const across = side < 30n ? side : 30n;
  for (let at = 0n; at < across * across; at += 1n) {
    const [x, y] = [(side - across) / 2n + (at % across), at / across];
    const room: Room = { n, x, y: (side - across) / 2n + y };
    const setting = settingOf(walls, rolled, room, null);
    yield* equipped(setting, themeOf(n).decor).cabinets;
  }
}

/** The one after `nth` others on floor `n`, counted from its middle. */
export function cabinetOf(n: number, nth: number): Cabinet {
  const found = [...cabinetsOf(n).take(nth + 1)].at(nth);
  if (found === undefined) throw new Error(`Floor ${String(n)} has too few`);
  return found;
}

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
