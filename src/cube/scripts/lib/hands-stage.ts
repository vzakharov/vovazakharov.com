import { type Matchbox, MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';
import { UNALTERED } from '@/cube/entities/ledger';
import { themeOf } from '@/cube/entities/theme';
import {
  type Find,
  type LyingPen,
  planted,
  type Pose,
  type Room,
  roomKey,
  type Vec3,
} from '@/cube/entities/world';
import { findIn, lyingIn, penLyingIn, welcomeIn } from '@/cube/features/decor';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';
import {
  EYE_HEIGHT,
  labelWelcome,
  plantedTraits,
} from '@/cube/features/player';

import { SEARCHED_FROM, settingsOn } from './planted-rooms';

/** How many rooms a side a floor is searched over, at most. */
const SEARCHED = 60;

/** A find on floor `n` that is `as` asked, lying `metres` up, which tells what it lies on. */
export function findOn(as: Find['as'], n: number, metres: number): Find {
  const { decor } = themeOf(n);
  for (const setting of settingsOn(n, SEARCHED)) {
    const find = findIn(setting, decor);
    if (find?.as === as && Math.abs(find.at[1] * 5 - metres) < 0.01) {
      return find;
    }
  }
  throw new Error(`No ${as} ${String(metres)} m up on floor ${String(n)}`);
}

/** A pen of floor `n`, of whatever kind it is there. */
export async function penOn(n: number): Promise<LyingPen> {
  const welcome = await welcomeIn(planted);
  for (const setting of settingsOn(n, SEARCHED)) {
    const pen = penLyingIn(setting, lyingIn(setting, welcome), welcome);
    if (pen !== null) return pen;
  }
  throw new Error(`No pen on floor ${String(n)}`);
}

/** The matchbox each player is welcomed with, its label known to the hands from here on. */
export async function welcomed(): Promise<Find> {
  const { box } = await welcomeIn(planted);
  labelWelcome(roomKey(box.room));
  return box;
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

/** How the search for a mannequin steps on from `SEARCHED_FROM`, in seconds, and how often. */
const [STEP, STEPS] = [900, 40];

/** A room of floor `n` with a mannequin in it `at` an instant, and its feet. */
export function mannequinOn(n: number) {
  for (const setting of settingsOn(n, SEARCHED)) {
    for (let step = 0; step < STEPS; step += 1) {
      const at = SEARCHED_FROM + step * STEP;
      const plan = mannequinIn(setting, n, at, UNALTERED.mannequins);
      if (plan !== null) {
        return { setting, feet: mannequinFeet(setting, plan.chance), at };
      }
    }
  }
  throw new Error(`No mannequin on floor ${String(n)}`);
}

/** A room of floor `n` whose lamps are dead, like those of every room it opens to. */
export function unlitOn(n: number): Room {
  const isUnlit = (room: Room) =>
    plantedTraits.room.at(room).lamp < themeOf(n).dark;
  for (const { room, closed } of settingsOn(n, SEARCHED)) {
    const { x, y } = room;
    const beside = [
      { n, x: x + 1n, y },
      { n, x, y: y + 1n },
      { n, x: x - 1n, y },
      { n, x, y: y - 1n },
    ].filter((_, side) => closed[side] === false);
    if (isUnlit(room) && beside.every((other) => isUnlit(other))) return room;
  }
  throw new Error(`No unlit room on floor ${String(n)}`);
}
