/**
 * Shoots restrooms of `/cube` at eye level, on the dev server: the door from
 * 5 m across the room before it and from 1 m off, where the plate beside it
 * reads, and standing open; then inside, from the doorway, from before the
 * stall a drawing hangs in and from within it, away from that stall, and the
 * whole room from under its ceiling. A blank sheet hangs where a drawing
 * would. Each floor's are those of its first blocks. Chromium runs WebGPU on
 * SwiftShader, so the frames say what the scene draws, not how fast.
 *
 *   pnpm restroom:cube                      # frames to tmp/cube/restroom/
 *   pnpm restroom:cube --out <dir>          # frames there instead
 *   pnpm restroom:cube --floors 3,20        # those floors instead
 *   pnpm restroom:cube --rooms 4            # so many restrooms of each
 *   pnpm restroom:cube --views doorway,pin  # those views alone
 *   pnpm restroom:cube --as jpg             # JPEGs instead of PNGs
 *   pnpm restroom:cube --wide 640           # smaller frames, and sooner
 */

import path from 'node:path';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  boardFacets,
  type InRoom,
  maze,
  mazeDoored,
  placed,
  planted,
  type Pose,
  type Restroom,
  restroomBy,
  type Room,
  roomKey,
  settingOf,
  traits,
  WALL_HALF,
  type WallMounted,
} from '@/cube/entities/world';
import { type PinSpot, pinSpotIn } from '@/cube/features/decor';
import { SHEET_SIDES } from '@/cube/features/happenings';
import { EYE_HEIGHT } from '@/cube/features/player';

import { type SheetFrame, VIEWPORT, withCubePage } from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/restroom'),
);
const KIND = flag('as') ?? 'png';

/** The floors shot: by default a shallow one, a bright, a dark and the deepest. */
const FLOORS = (flag('floors') ?? '3,20,27,58').split(',').map(Number);

/** How many restrooms of each floor are shot. */
const ROOMS = Number(flag('rooms') ?? '1');

const WIDE = Number(flag('wide') ?? VIEWPORT.width);

/** How far apart the points a restroom is asked for are, a block's sides. */
const BLOCK = { x: 32n, y: 16n };

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);
const traitsHere = traits(planted.seed);

/** The restrooms of floor `n`'s first blocks, west to east. */
function restroomsOf(n: number): Restroom[] {
  const found = new Set<Restroom>();
  for (let block = 0n; found.size < ROOMS && block < 64n; block += 1n) {
    const at = { n, x: (block % 8n) * BLOCK.x, y: (block / 8n) * BLOCK.y };
    const restroom = restroomBy(rolled, at);
    if (restroom !== null) found.add(restroom);
  }
  return [...found];
}

/**
 * The middle of `restroom`'s doorway in its room's frame and the way in from
 * it, by which of the room's sides, east to north, its door is in.
 */
function entranceOf({ room, door }: Restroom): WallMounted {
  const middle = DOORWAY_CUT.middle;
  const isNear = roomKey(door) === roomKey(room);
  const across = isNear ? 1 : 0;
  const inward = isNear ? -1 : 1;
  return door.isEast
    ? { at: { u: across, v: middle }, facing: { u: inward, v: 0 } }
    : { at: { u: middle, v: across }, facing: { u: 0, v: inward } };
}

/** The point `out` room sides before `mounted`, and `aside` to the right of one looking at it. */
const before = (
  { at, facing }: WallMounted,
  out: number,
  aside = 0,
): InRoom => ({
  u: at.u + facing.u * out - facing.v * aside,
  v: at.v + facing.v * out + facing.u * aside,
});

/** An eye `up` room sides over `from` in `room`'s frame, which may be past its walls, looking at the point `to`, `toUp` high. */
function looking(
  { n, x, y }: Room,
  from: InRoom,
  to: InRoom,
  toUp = EYE_HEIGHT - 0.04,
  up = EYE_HEIGHT,
): Pose {
  const [east, south] = [to.u - from.u, to.v - from.v];
  const [dx, dy] = [Math.floor(from.u), Math.floor(from.v)];
  return {
    n,
    x: x + BigInt(dx),
    y: y + BigInt(dy),
    u: from.u - dx,
    v: from.v - dy,
    eyeAbove: up,
    scale: 1,
    yaw: Math.atan2(south, east),
    elevation: Math.atan2(toUp - up, Math.hypot(east, south)),
  };
}

/** A blank sheet hung at `spot` of `room`, in the room's own frame. */
function sheetAt(room: Room, { at, facing, hungAt }: PinSpot) {
  const [width, , height] = SHEET_SIDES;
  const mount = {
    at: { u: at.u - facing.u * WALL_HALF, v: at.v - facing.v * WALL_HALF },
    facing,
    onPost: false,
  };
  const place = placed(room, room);
  return boardFacets(mount, { width, height, hungAt }, room, place).map(
    (facet) => ({ ...facet, surface: 'paper', paint: 0xf4_f2_ea }) as const,
  );
}

/** Every view of `restroom`, by its name: what its frame is staged with. */
function viewsOf(
  restroom: Restroom,
): Readonly<Record<string, SheetFrame['staged']>> {
  const { room, door } = restroom;
  const entrance = entranceOf(restroom);
  const pin = pinSpotIn(settingOf(walls, traitsHere, room, null));
  if (pin === null) throw new Error(`No pin spot in ${roomKey(room)}`);
  const toward = roomKey(door) === roomKey(room) ? -1 : 1;
  const moving = sheetAt(room, pin);
  const open = { door: { ...door, toward, angle: Math.PI / 2 } } as const;
  const middle = { u: 0.5, v: 0.5 };
  const corridor = looking(room, before(entrance, -0.75, 0.12), entrance.at);
  // The plate beside the door, and the point of the room it is in 5 m off it.
  const along = DOORWAY_CUT.from - 0.015;
  const plate = {
    ...entrance,
    at: door.isEast
      ? { ...entrance.at, v: along }
      : { ...entrance.at, u: along },
  };
  const far = before(plate, -0.92);
  const across = door.isEast
    ? { ...far, v: along - 0.4 }
    : { ...far, u: along - 0.4 };
  // The corner across the room from the door, from which all of it is in view.
  const corner = {
    u: Math.min(0.95, Math.max(0.05, 1 - entrance.at.u)),
    v: Math.min(0.95, Math.max(0.05, 1 - entrance.at.v)),
  };
  return {
    corridor: [looking(room, across, plate.at)],
    plate: [looking(room, before(plate, -0.2), plate.at, 0.3)],
    open: [corridor, open],
    doorway: [looking(room, before(entrance, 0.06), middle), { moving }],
    towards: [looking(room, before(pin, 0.6), pin.at), { moving }],
    away: [looking(room, before(pin, 0.4), before(pin, 0.7))],
    pin: [looking(room, before(pin, 0.24), pin.at, 0.28), { moving }],
    above: [looking(room, corner, middle, 0.12, 0.42), { moving }],
  };
}

const VIEWS = flag('views')?.split(',');

await withCubePage(
  async ({ shoot }) =>
    inTurn(FLOORS, async (n) =>
      inTurn(restroomsOf(n), async (restroom) => {
        const { x, y } = restroom.room;
        const views = Object.entries(viewsOf(restroom)).filter(
          ([view]) => VIEWS?.includes(view) ?? true,
        );
        await inTurn(views, async ([view, staged]) =>
          shoot(
            path.join(FRAMES, `floor-${String(n)}-${x}-${y}-${view}.${KIND}`),
            ...staged,
          ),
        );
      }),
    ),
  { width: WIDE, height: (WIDE * VIEWPORT.height) / VIEWPORT.width },
);
