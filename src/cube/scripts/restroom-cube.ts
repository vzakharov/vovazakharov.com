/**
 * Shoots restrooms of `/cube` at eye level, on the dev server: the door from
 * 5 m across the room before it and from 1 m off, where the toilet on it can be
 * made out, and standing open; then inside, from the doorway, from before the
 * stall a drawing hangs in and from within it, away from that stall, and the
 * whole room from under its ceiling. A scribble of the script's own hangs there,
 * and in one view the note that takes its place while it is hidden.
 *
 * The clock is shot across the room, and the rest comes in strips: the clock
 * close by at four of its hours, the clocks of eight restrooms of the floor, a
 * whole cry of the drawing's in the evening and at night, one at night with its
 * paper seen from aside, and its lines going off the sheet and coming back.
 *
 * Each floor's restrooms are the first from its north-west corner. Chromium runs
 * WebGPU on SwiftShader, so the frames say what the scene draws, not how fast.
 *
 *   pnpm restroom:cube                      # frames to tmp/cube/restroom/
 *   pnpm restroom:cube --out <dir>          # frames there instead
 *   pnpm restroom:cube --floors 7,20        # those floors instead
 *   pnpm restroom:cube --rooms 4            # so many restrooms of each
 *   pnpm restroom:cube --views doorway,cry  # those views alone
 *   pnpm restroom:cube --as jpg             # JPEGs instead of PNGs
 *   pnpm restroom:cube --wide 640           # smaller frames, and sooner
 */

import path from 'node:path';

import type { Drawing } from '@/cube/shared/backend-protocol';
import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type InRoom,
  maze,
  mazeDoored,
  planted,
  type Pose,
  type Restroom,
  restroomsFrom,
  type Room,
  roomKey,
  settingOf,
  traits,
  type WallMounted,
  whenItSays,
} from '@/cube/entities/world';
import {
  clockHandQuads,
  pinSpotIn,
  type RestroomClock,
  restroomClockIn,
} from '@/cube/features/decor';
import { EYE_HEIGHT } from '@/cube/features/player';
import {
  cryAt,
  firstOf,
  PLAY_INSTANT,
  sheetId,
} from '@/cube/pages/cube/index.node-safe';

import { type SheetFrame, VIEWPORT, withCubePage } from './lib/cube-page';
import { SCRIBBLE } from './lib/scribble';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/restroom'),
);
const KIND = flag('as') ?? 'png';

/** The floors shot: by default a shallow one, a bright, a dark and the deepest. */
const FLOORS = (flag('floors') ?? '7,20,27,58').split(',').map(Number);

/** How many restrooms of each floor are shot, and the clocks of how many. */
const ROOMS = Number(flag('rooms') ?? '1');
const CLOCKS = 8;

const WIDE = Number(flag('wide') ?? VIEWPORT.width);

/** A strip: how many frames of a cry, and how many of any across. */
const STRIP = { frames: 12, columns: 4 };

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const traitsHere = traits(planted.seed);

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

/** The first instant from the page's own on that `clock` says it is `oclock`. */
const whenSays = ({ pace }: RestroomClock, oclock: number): number =>
  whenItSays(pace, oclock, { epochMs: PLAY_INSTANT });

/** Where `clock` hangs, in its room's frame: the middle of its hands at noon. */
function placeOf(clock: RestroomClock): WallMounted {
  const corners = clockHandQuads(clock, {
    epochMs: whenSays(clock, 12),
  }).flatMap((hand) => hand.corners);
  const [u, v] = ([0, 2] as const).map(
    (axis) =>
      corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length,
  );
  if (u === undefined || v === undefined) throw new Error('A clock is nowhere');
  // The room's sides are a quarter turn apart, east the first.
  const out = (clock.wall + 2) * (Math.PI / 2);
  return { at: { u, v }, facing: { u: Math.cos(out), v: Math.sin(out) } };
}

/** The clock of the restroom `room`, seen from `out` room sides before it when it says it is `oclock`. */
function clockAt(room: Room, oclock: number, out: number): SheetFrame {
  const clock = restroomClockIn(settingOf(walls, traitsHere, room, null));
  if (clock === null) throw new Error(`${roomKey(room)} is no restroom`);
  const place = placeOf(clock);
  return {
    staged: [looking(room, before(place, out), place.at, clock.hungAt)],
    prompt: null,
    epochMs: whenSays(clock, oclock),
  };
}

/** Every view of `restroom`, by its name: the frame it is of, or a strip of them. */
function viewsOf(
  restroom: Restroom,
): Readonly<Record<string, readonly SheetFrame[]>> {
  const { room, door } = restroom;
  const entrance = entranceOf(restroom);
  const setting = settingOf(walls, traitsHere, room, null);
  const [pin, clock] = [pinSpotIn(setting), restroomClockIn(setting)];
  if (pin === null || clock === null)
    throw new Error(`${roomKey(room)} is no restroom`);
  /** The `nth` drawing to hang here. */
  const hung = (drawing: Drawing = SCRIBBLE, nth = 0) => ({
    pinned: { restroom: roomKey(room), pinnedAt: PLAY_INSTANT + nth, drawing },
  });
  const hidden = { pinned: { ...hung().pinned, fate: 'hidden' } } as const;
  const one = (
    staged: SheetFrame['staged'],
    epochMs = PLAY_INSTANT,
  ): SheetFrame[] => [{ staged, prompt: null, epochMs }];
  const toward = roomKey(door) === roomKey(room) ? -1 : 1;
  const open = { door: { ...door, toward, angle: Math.PI / 2 } } as const;
  const middle = { u: 0.5, v: 0.5 };
  const corridor = looking(room, before(entrance, -0.75, 0.12), entrance.at);
  // The corner across the room from the door, from which all of it is in view.
  const corner = {
    u: Math.min(0.95, Math.max(0.05, 1 - entrance.at.u)),
    v: Math.min(0.95, Math.max(0.05, 1 - entrance.at.v)),
  };
  const atPin = looking(room, before(pin, 0.24), pin.at, 0.28);
  const upClose = looking(room, before(pin, 0.09), pin.at, 0.29, 0.29);
  const aside = looking(room, before(pin, 0.075, 0.06), pin.at, 0.29, 0.28);
  /** The first cry there is once the clock says it is `oclock`, from its start to its end, as an eye at `from` sees it. */
  const cryFrom = (from: Pose, oclock: number): SheetFrame[] => {
    const { pinned } = hung();
    const id = sheetId(pinned.restroom, pinned);
    let epochMs = whenSays(clock, oclock);
    let cry = cryAt(id, clock.pace, { epochMs });
    while (cry === null) {
      epochMs += 1000;
      cry = cryAt(id, clock.pace, { epochMs });
    }
    const { sinceEpoch, seconds } = cry;
    return Array.from({ length: STRIP.frames }, (_, i) => ({
      staged: [from, hung()],
      prompt: null,
      epochMs: 1000 * (sinceEpoch + ((i + 0.5) * seconds) / STRIP.frames),
    }));
  };
  return {
    corridor: one([looking(room, before(entrance, -0.92), entrance.at)]),
    glyph: one([looking(room, before(entrance, -0.2), entrance.at, 0.3)]),
    open: one([corridor, open]),
    doorway: one([looking(room, before(entrance, 0.06), middle), hung()]),
    towards: one([looking(room, before(pin, 0.6), pin.at), hung()]),
    away: one([looking(room, before(pin, 0.4), before(pin, 0.7))]),
    pin: one([atPin, hung()]),
    note: one([atPin, hidden]),
    above: one([looking(room, corner, middle, 0.12, 0.42), hung()]),
    clock: [clockAt(room, 10.15, 0.7)],
    hours: [10.15, 12.4, 19.2, 2.7].map((oclock) =>
      clockAt(room, oclock, 0.16),
    ),
    evening: cryFrom(upClose, 19.6),
    cry: cryFrom(upClose, 23),
    aside: cryFrom(aside, 23),
    leaving: [1, 0.8, 0.6, 0.4, 0.2, 0, 0.5, 1].map((left, nth) => ({
      staged: [upClose, hung(firstOf(SCRIBBLE, left), nth)],
      prompt: null,
      epochMs: whenSays(clock, 12),
    })),
  };
}

const VIEWS = flag('views')?.split(',');
const isAsked = (view: string): boolean => VIEWS?.includes(view) ?? true;

/** How much of the middle of a frame a strip keeps, in pixels. */
const KEPT = [WIDE * 0.34, WIDE * 0.42] as const;

await withCubePage(
  async ({ shoot, sheet, setClock }) =>
    inTurn(FLOORS, async (n) => {
      const file = path.join(FRAMES, `floor-${String(n)}`);
      const corner = { n, x: 0n, y: 0n };
      if (isAsked('clocks')) {
        const clocks = restroomsFrom(rolled, corner, CLOCKS).map(({ room }) =>
          clockAt(room, 10.15, 0.16),
        );
        await sheet(`${file}-clocks.webp`, clocks, STRIP.columns, KEPT);
      }
      await inTurn(restroomsFrom(rolled, corner, ROOMS), async (restroom) => {
        const { x, y } = restroom.room;
        const views = Object.entries(viewsOf(restroom)).filter(([view]) =>
          isAsked(view),
        );
        await inTurn(views, async ([view, frames]) => {
          const named = `${file}-${x}-${y}-${view}`;
          const [first, ...rest] = frames;
          if (first === undefined) return;
          if (rest.length > 0) {
            await sheet(`${named}.webp`, frames, STRIP.columns, KEPT);
            return;
          }
          await setClock(first.epochMs ?? PLAY_INSTANT);
          await shoot(`${named}.${KIND}`, ...first.staged);
        });
      });
    }),
  { width: WIDE, height: (WIDE * VIEWPORT.height) / VIEWPORT.width },
);
