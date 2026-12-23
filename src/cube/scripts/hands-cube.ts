/**
 * Shoots the matchbox and what hands do with it, on the dev server: a box
 * lying on a crate, a barrel and the floor, from across the room and from
 * arm's length; one being taken, as a sheet; a match put to a mannequin, on a
 * light floor and on a dark one, as a sheet and in four frames whole; one lit
 * alone in the dark; and the inventory, on a desktop and on a phone. The
 * world's answers are given here, not by a server.
 *
 *   pnpm hands:cube                  # all of it, to tmp/cube-hands/
 *   pnpm hands:cube --only strike    # or lying, take, alone, inventory, by commas
 *   pnpm hands:cube --out <dir>      # frames there instead
 *   pnpm hands:cube --size 640x400   # that small, and several times as fast
 *   pnpm hands:cube --sheets none    # no sheets
 *   pnpm hands:cube --light 5 --dark 14 --unlit 43   # on those floors
 */

import path from 'node:path';

import { pick } from '@/kernel/shared/lib/collections';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import {
  fineOf,
  type Lying,
  matchboxPriceOf,
  maze,
  mazeDoored,
  planted,
  portalNear,
  type Pose,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  traits,
  UNALTERED,
  type Vec3,
} from '@/cube/entities/world';
import { matchboxIn } from '@/cube/features/decor';
import {
  mannequinFeet,
  mannequinIn,
  mannequinMet,
  POINTS_WITHIN,
} from '@/cube/features/happenings';
import {
  type Around,
  askedOf,
  EYE_HEIGHT,
  glowOf,
  handsOf,
  type Input,
  NONE_AROUND,
  plantedWalls,
  play,
  type Player,
  standingAt,
  STILL,
} from '@/cube/features/player';

import {
  type CubePage,
  type SheetFrame,
  VIEWPORT,
  withCubePage,
} from './lib/cube-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube-hands'),
);
const ONLY = (flag('only') ?? 'lying,take,strike,alone,inventory').split(',');

const frame = (name: string): string => path.join(FRAMES, name);

const [width = VIEWPORT.width, height = VIEWPORT.height] = (flag('size') ?? '')
  .split('x')
  .filter(Boolean)
  .map(Number);
const SHEETS = flag('sheets') !== 'none';

const FRAME = 1 / 60;
/** Simulated frames between two of a sheet, and how many it has across. */
const EVERY = 6;
const COLUMNS = 6;

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);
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

/** A matchbox on floor `n` lying `metres` up, which tells what it lies on. */
function boxOn(n: number, metres: number): Lying {
  const { decor } = themeOf(n);
  for (const { setting } of rooms(n)) {
    const box = matchboxIn(setting, decor);
    if (box !== null && Math.abs(box.at[1] * 5 - metres) < 0.01) return box;
  }
  throw new Error(`No matchbox ${String(metres)} m up on floor ${String(n)}`);
}

/** The eye in `room` `away` from `at` towards the room's middle, looking at it. */
function eyeOn(room: Room, at: Vec3, away: number, askew = 0): Pose {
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

/** What lies where, and so what it lies on. */
const LYING = [
  { what: 'crate', n: 6, up: 0.8 },
  { what: 'barrel', n: 7, up: 0.88 },
  { what: 'floor', n: 5, up: 0 },
] as const;

/**
 * An act from a standstill at `pose` with `around` in reach, every frame of
 * it: the hand pressed, the world saying
 * yes `ANSWERED_AFTER` seconds after it is asked.
 */
function acted(pose: Pose, around: Around): Player[] {
  const ANSWERED_AFTER = 0.3;
  const played = [standingAt(pose)];
  let waited = 0;
  do {
    const was = played.at(-1);
    if (was === undefined || played.length > 2000) {
      throw new Error('The act never played out');
    }
    if (askedOf(was) !== null) waited += FRAME;
    const input: Input = {
      ...STILL,
      use: played.length === 1,
      told: waited > ANSWERED_AFTER ? 'done' : null,
    };
    played.push(play(was, input, FRAME, plantedWalls, null, around));
  } while (played.at(-1)?.act !== null);
  return played;
}

const staged = (player: Player, taken: readonly string[] = []) =>
  [
    player.pose,
    {
      moving: handsOf(player),
      finds: { taken, asMatches: false },
      handLight: glowOf(player),
    },
  ] as const;

async function lying({ shoot, prompt }: CubePage): Promise<void> {
  await inTurn(LYING, async ({ what, n, up }) => {
    const { room, at } = boxOn(n, up);
    await shoot(frame(`lying-${what}-far.jpg`), eyeOn(room, at, 0.45, 0.3));
    await prompt({
      line: { says: 'take' },
      tag: { on: 'matchbox', price: matchboxPriceOf(n) },
    });
    await shoot(frame(`lying-${what}.jpg`), eyeOn(room, at, 0.15, 0.2));
    await prompt({
      line: { says: 'take' },
      tag: { on: 'match', price: matchboxPriceOf(n) },
    });
    await shoot(frame(`lying-${what}-match.jpg`), eyeOn(room, at, 0.15, 0.2), {
      finds: { taken: [], asMatches: true },
    });
    await prompt(null);
  });
}

/** The frames of a box taken shot whole: seconds from when it left where it lay. */
const HELD = [
  { what: 'in-hand', from: 0.5 },
  { what: 'opening', from: 1.15 },
  { what: 'open', from: 1.8 },
] as const;

async function take({ shoot, sheet }: CubePage): Promise<void> {
  const box = boxOn(6, 0.8);
  const start = eyeOn(box.room, box.at, 0.16, 0.2);
  const played = acted(start, {
    ...NONE_AROUND,
    find: { ...box, as: 'matchbox' },
  });
  const key = roomKey(box.room);
  const goneFrom = (player: Player): string[] =>
    player.act === null ||
    (player.act.act === 'pocketing' && player.act.stage === 'raising')
      ? [key]
      : [];
  const frames = played
    .filter((_, index) => index % EVERY === 0)
    .map(
      (player): SheetFrame => ({
        staged: staged(player, goneFrom(player)),
        prompt: null,
      }),
    );
  if (SHEETS) await sheet(frame('take.webp'), frames, COLUMNS);
  await inTurn(HELD, async ({ what, from }) => {
    const looked = played.find(
      ({ act }) =>
        act?.act === 'pocketing' &&
        act.stage === 'raising' &&
        act.actFor >= from,
    );
    if (looked === undefined) throw new Error(`Never ${what}`);
    await shoot(frame(`take-${what}.jpg`), ...staged(looked, [key]));
  });
}

/** The instant the search for a mannequin starts at, and how it steps, in seconds since the epoch. */
const FROM = 29_000_000 * 60;
const [STEP, STEPS] = [900, 40];

/** A room of floor `n` with a mannequin in it `at` an instant, and its feet. */
function mannequinOn(n: number) {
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

/** The frames of a match shot whole: seconds from when it comes out of the box. */
const PHASES = [
  { what: '1-held', at: 0.8, says: 'light' },
  { what: '2-striking', at: 1.4, says: null },
  { what: '3-flaring', at: 1.6, says: null },
  { what: '4-touching', at: 2.5, says: null },
] as const;

const LIT = [
  { what: 'light', n: Number(flag('light') ?? 5) },
  { what: 'dark', n: Number(flag('dark') ?? 14) },
] as const;

/**
 * A match out of its box and struck at a second, every frame of it, by the
 * mannequin a hand meets at `chest` or with none about.
 */
function lightingUp(start: Pose, chest: Vec3 | null): Player[] {
  const around = { ...NONE_AROUND, chest };
  const played = [standingAt(start)];
  for (let frames = 0; frames < 4 / FRAME; frames += 1) {
    const was = played.at(-1) ?? standingAt(start);
    const input: Input = {
      ...STILL,
      match: frames === 0 ? 'out of the box' : null,
      use: frames === Math.round(1 / FRAME),
      told: frames * FRAME > 2.8 ? 'done' : null,
    };
    played.push(play(was, input, FRAME, plantedWalls, null, around));
  }
  return played;
}

async function strike(page: CubePage): Promise<void> {
  const { shoot, sheet, setClock, prompt } = page;
  await inTurn(LIT, async ({ what, n }) => {
    const { setting, feet, at } = mannequinOn(n);
    await setClock(at * 1000);
    const start = { ...eyeOn(setting.room, feet, 0.19, 0.3), elevation: 0 };
    const chest = mannequinMet(
      {
        setting,
        epochNow: at,
        portalNear: (room) => portalNear(rolled, room, POINTS_WITHIN),
        ...pick(UNALTERED, 'mannequins'),
      },
      start,
    );
    const played = lightingUp(start, chest);
    await inTurn(PHASES, async ({ what: phase, at: when, says }) => {
      const found = played[Math.round(when / FRAME)];
      if (found === undefined) throw new Error(`No ${phase} frame`);
      await prompt({
        line: says === null ? null : { says },
        tag: { on: 'arson', price: fineOf(n) },
      });
      await shoot(frame(`strike-${what}-${phase}.jpg`), ...staged(found));
    });
    await prompt(null);
    if (!SHEETS) return;
    await sheet(
      frame(`strike-${what}.webp`),
      played
        .filter((_, index) => index % (EVERY * 2) === 0)
        .map(
          (player): SheetFrame => ({ staged: staged(player), prompt: null }),
        ),
      COLUMNS,
    );
  });
}

/** A room of floor `n` whose lamps are dead, like those of every room it opens to. */
function unlitOn(n: number): Room {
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

/** An unlit room by what light it has, then by a match's. */
async function alone({ shoot, prompt }: CubePage): Promise<void> {
  const n = Number(flag('unlit') ?? 43);
  const middle: Vec3 = [0.5, EYE_HEIGHT, 0.5];
  const start = eyeOn(unlitOn(n), middle, 0.2);
  const played = lightingUp(start, null);
  await inTurn(
    [
      { what: '1-held', at: 0.8 },
      { what: '2-lit', at: 2.5 },
    ],
    async ({ what, at }) => {
      const found = played[Math.round(at / FRAME)];
      if (found === undefined) throw new Error(`No ${what} frame`);
      await prompt(null);
      await shoot(frame(`alone-${what}.jpg`), ...staged(found));
    },
  );
}

const HAVING: Parameters<CubePage['openInventory']>[0] = {
  balance: 1840,
  carries: { matchbox: 1, match: 1 },
};

async function inventory(page: CubePage): Promise<void> {
  const { shoot, asPhone, openInventory } = page;
  const { room, at } = boxOn(6, 0.8);
  const pose = eyeOn(room, at, 0.3, 0.2);
  await openInventory(HAVING);
  await shoot(frame('inventory-desktop.jpg'), pose);
  await asPhone();
  await shoot(frame('inventory-phone.jpg'), pose);
}

const PARTS: Record<string, (page: CubePage) => Promise<void>> = {
  lying,
  take,
  strike,
  alone,
  inventory,
};

await withCubePage(
  async (page) =>
    inTurn(ONLY, async (name) => {
      const part = PARTS[name];
      if (part === undefined)
        throw new Error(`Nothing to shoot called ${name}`);
      await part(page);
    }),
  { width, height },
);
