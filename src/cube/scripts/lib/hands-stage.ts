import { type Matchbox, MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';
import { roomsAcross } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import {
  type Find,
  maze,
  mazeDoored,
  planted,
  type Pose,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  traits,
  UNALTERED,
  type Vec3,
} from '@/cube/entities/world';
import { findIn, welcomeIn } from '@/cube/features/decor';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';
import { EYE_HEIGHT, labelWelcome } from '@/cube/features/player';

export const rolledMaze = maze(planted.seed);
const walls = mazeDoored(rolledMaze);
const roomTraits = traits(planted.seed);

/** How many rooms a side a floor is searched over, at most. */
const SEARCHED = 60;

function* rooms(n: number): Generator<{ room: Room; setting: Setting }> {
  const across = roomsAcross(n);
  const side = BigInt(Math.min(Number(across), SEARCHED));
  for (let x = 0n; x < side; x += 1n) {
    for (let y = 0n; y < side; y += 1n) {
      const room = { n, x, y };
      yield { room, setting: settingOf(walls, roomTraits, room, null) };
    }
  }
}

/** A find on floor `n` that is `as` asked, lying `metres` up, which tells what it lies on. */
export function findOn(as: Find['as'], n: number, metres: number): Find {
  const { decor } = themeOf(n);
  for (const { setting } of rooms(n)) {
    const find = findIn(setting, decor);
    if (find?.as === as && Math.abs(find.at[1] * 5 - metres) < 0.01) {
      return find;
    }
  }
  throw new Error(`No ${as} ${String(metres)} m up on floor ${String(n)}`);
}

/** The matchbox each player is welcomed with, its label known to the hands from here on. */
export async function welcomed(): Promise<Find> {
  const welcome = await welcomeIn(planted);
  labelWelcome(roomKey(welcome.room));
  return welcome;
}

/** `count` matchboxes, some full and some empty, as if found on floor 9. */
export const collection = (count: number): Matchbox[] =>
  Array.from({ length: count }, (_, i) => ({
    room: `9/${String(i)}/3`,
    matches: (i * 7) % (MATCHBOX_HOLDS + 1),
  }));

/** The eye in `room` `away` from `at` towards the room's middle, looking at it. */
export function eyeOn(room: Room, at: Vec3, away: number, askew = 0): Pose {
  const angle = Math.atan2(0.5 - at[2], 0.5 - at[0]) + askew;
  const [u, v] = [
    at[0] + Math.cos(angle) * away,
    at[2] + Math.sin(angle) * away,
  ];
  return {
    ...room,
    u,
    v,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: Math.atan2(at[2] - v, at[0] - u),
    elevation: Math.atan2(at[1] - EYE_HEIGHT, away),
  };
}

/** The instant the search for a mannequin starts at, and how it steps, in seconds since the epoch. */
const FROM = 29_000_000 * 60;
const [STEP, STEPS] = [900, 40];

/** A room of floor `n` with a mannequin in it `at` an instant, and its feet. */
export function mannequinOn(n: number) {
  for (const { setting } of rooms(n)) {
    for (let step = 0; step < STEPS; step += 1) {
      const at = FROM + step * STEP;
      const plan = mannequinIn(setting, n, at, UNALTERED.mannequins);
      if (plan !== null) {
        return { setting, feet: mannequinFeet(plan.chance), at };
      }
    }
  }
  throw new Error(`No mannequin on floor ${String(n)}`);
}

/** A room of floor `n` whose lamps are dead, like those of every room it opens to. */
export function unlitOn(n: number): Room {
  const isUnlit = (room: Room) =>
    roomTraits.room.at(room).lamp < themeOf(n).dark;
  for (const { room, setting } of rooms(n)) {
    const { x, y } = room;
    const beside = [
      { n, x: x + 1n, y },
      { n, x, y: y + 1n },
      { n, x: x - 1n, y },
      { n, x, y: y - 1n },
    ].filter((_, side) => setting.closed[side] === false);
    if (isUnlit(room) && beside.every((other) => isUnlit(other))) return room;
  }
  throw new Error(`No unlit room on floor ${String(n)}`);
}
