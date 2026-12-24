/**
 * Shoots the matchbox and what hands do with it, on the dev server: a box
 * lying on a crate, a lab bench and the floor, from across the room and from
 * arm's length; one being taken, as a sheet, and by a body running past; a
 * match put to a mannequin, on a light floor and on a dark one, as a sheet and
 * in four frames whole; the same match thrown away; one lit alone in the dark,
 * down to its end; a box in the hands looked at, a full one and an empty; the
 * row of matchboxes and the inventory, on a desktop and on a phone; and the
 * welcome matchbox lying, taken and carried. The world's answers are given
 * here, not by a server.
 *
 *   pnpm hands:cube                  # all of it, to tmp/cube-hands/
 *   pnpm hands:cube --only strike    # or lying, take, run, throw, alone, view, row, inventory, welcome, by commas
 *   pnpm hands:cube --out <dir>      # frames there instead
 *   pnpm hands:cube --size 640x400   # that small, and several times as fast
 *   pnpm hands:cube --sheets none    # no sheets
 *   pnpm hands:cube --light 5 --dark 14 --unlit 43   # on those floors
 */

import path from 'node:path';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import {
  type Find,
  fineOf,
  matchboxPriceOf,
  matchesPriceOf,
  roomKey,
  type Vec3,
} from '@/cube/entities/world';
import { EYE_HEIGHT, type Player } from '@/cube/features/player';
import { halfAcrossOf } from '@/cube/pages/cube/index.node-safe';

import {
  type CubePage,
  PHONE,
  type SheetFrame,
  VIEWPORT,
  withCubePage,
} from './lib/cube-page';
import {
  lightingUp,
  lookedInto,
  lookedOnce,
  PLAYED_FRAME,
  setAlight,
  stagedHands,
  takenFind,
} from './lib/hands-played';
import {
  collection,
  eyeOn,
  findOn,
  unlitOn,
  welcomed,
} from './lib/hands-stage';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube-hands'),
);
const ONLY = (
  flag('only') ?? 'lying,take,run,strike,throw,alone,view,row,inventory,welcome'
).split(',');

const frame = (name: string): string => path.join(FRAMES, name);

const [width = VIEWPORT.width, height = VIEWPORT.height] = (flag('size') ?? '')
  .split('x')
  .filter(Boolean)
  .map(Number);
const SHEETS = flag('sheets') !== 'none';

/** Simulated frames between two of a sheet, and how many it has across. */
const EVERY = 6;
const COLUMNS = 6;

/** What lies where, and so what it lies on. */
const LYING = [
  { what: 'crate', n: 6, up: 0.8 },
  { what: 'bench', n: 11, up: 0.9 },
  { what: 'floor', n: 5, up: 0 },
] as const;

async function lying({ shoot, prompt }: CubePage): Promise<void> {
  await inTurn(LYING, async ({ what, n, up }) => {
    const box = findOn('matchbox', n, up);
    await shoot(
      frame(`lying-${what}-far.jpg`),
      eyeOn(box.room, box.at, 0.45, 0.3),
    );
    await prompt({
      line: { says: 'take' },
      tag: { on: 'matchbox', price: matchboxPriceOf(n, box.matches) },
    });
    await shoot(frame(`lying-${what}.jpg`), eyeOn(box.room, box.at, 0.15, 0.2));
    const { room, at } = findOn('matches', n, up);
    await prompt({
      line: { says: 'take' },
      tag: { on: 'match', price: matchesPriceOf(n, 1) },
    });
    await shoot(frame(`lying-${what}-matches.jpg`), eyeOn(room, at, 0.15, 0.2));
    await prompt(null);
  });
}

/** The frames of a find taken shot whole: seconds from when it left where it lay. */
const HELD = {
  matches: [{ what: 'in-hand', from: 0.5 }],
  matchbox: [
    { what: 'in-hand', from: 0.5 },
    { what: 'opening', from: 1.15 },
    { what: 'open', from: 1.8 },
  ],
} as const;

/** Takes `find`, as frames named after `name`. */
async function taking(
  { shoot, sheet }: CubePage,
  name: string,
  find: Find,
): Promise<void> {
  const start = eyeOn(find.room, find.at, 0.16, 0.2);
  const played = takenFind(start, find);
  const key = roomKey(find.room);
  const goneFrom = (player: Player): string[] =>
    player.found?.told === 'done' || player.found === null ? [key] : [];
  const frames = played
    .filter((_, index) => index % EVERY === 0)
    .map(
      (player): SheetFrame => ({
        staged: stagedHands(player, goneFrom(player)),
        prompt: null,
      }),
    );
  if (SHEETS) await sheet(frame(`${name}.webp`), frames, COLUMNS);
  await inTurn(HELD[find.as], async ({ what, from }) => {
    const looked = played.find(
      ({ found }) => found?.stage === 'raising' && found.foundFor >= from,
    );
    if (looked === undefined) throw new Error(`Never ${what}`);
    await shoot(frame(`${name}-${what}.jpg`), ...stagedHands(looked, [key]));
  });
}

async function take(page: CubePage): Promise<void> {
  await taking(page, 'take', findOn('matchbox', 6, 0.8));
  await taking(page, 'take-loose', findOn('matches', 6, 0.8));
}

/** The moments of a find taken by a body that runs by it, in seconds from the press. */
const RUNNING = [
  { what: '1-reaching', at: 0.12 },
  { what: '2-asking', at: 0.28 },
  { what: '3-taken', at: 0.45 },
  { what: '4-in-hand', at: 0.85 },
  { what: '5-open', at: 2 },
] as const;

/** A matchbox taken by a body running past it. */
async function running({ shoot, prompt }: CubePage): Promise<void> {
  await prompt(null);
  const find = findOn('matchbox', 6, 0.8);
  const start = eyeOn(find.room, find.at, 0.19, 0.2);
  const by = { ...start, yaw: start.yaw + 0.35 };
  const played = takenFind(by, find, { walk: 1, running: true });
  await inTurn(RUNNING, async ({ what, at }) => {
    const found = played[Math.round(at / PLAYED_FRAME)];
    if (found === undefined) throw new Error(`Never ${what}`);
    const gone = found.found?.told === 'done' ? [roomKey(find.room)] : [];
    await shoot(frame(`run-${what}.jpg`), ...stagedHands(found, gone));
  });
}

/** The frames of a match shot whole: seconds from when it comes out of the box. */
const PHASES = [
  { what: '1-held', at: 0.8, says: 'light' },
  { what: '2-striking', at: 1.4, says: null },
  { what: '3-flaring', at: 1.6, says: null },
  { what: '4-touching', at: 2.5, says: null },
] as const;

const LIT = [
  { what: 'light', n: Number(flag('light') ?? 6) },
  { what: 'dark', n: Number(flag('dark') ?? 14) },
] as const;

/** The moments of a match thrown away: seconds from when the fingers let go of it. */
const THROWN = [
  { what: '1-held', at: -0.27 },
  { what: '2-cocked', at: -0.1 },
  { what: '3-snapped', at: -PLAYED_FRAME },
  { what: '4-let-go', at: 0.07 },
  { what: '5-flying', at: 0.25 },
  { what: '6-falling', at: 0.5 },
  { what: '7-landed', at: 0.75 },
  { what: '8-lying', at: 1.6 },
  { what: '9-gone', at: 2.8 },
] as const;

/** The frames `THROWN` tells of, from `played`, each under the name it goes by. */
async function throwing(
  { shoot }: CubePage,
  name: string,
  played: readonly Player[],
): Promise<void> {
  const letGo = played.findIndex(({ thrown }) => thrown !== null);
  await inTurn(THROWN, async ({ what, at }) => {
    const found = played[letGo + Math.round(at / PLAYED_FRAME)];
    if (letGo < 0 || found === undefined) throw new Error(`Never ${what}`);
    await shoot(frame(`${name}-${what}.jpg`), ...stagedHands(found));
  });
}

async function throwAway(page: CubePage): Promise<void> {
  await page.prompt(null);
  await inTurn(LIT, async ({ what, n }) => {
    const { played, at } = setAlight(n, 9);
    await page.setClock(at * 1000);
    await throwing(page, `throw-${what}`, played);
  });
}

async function strike(page: CubePage): Promise<void> {
  const { shoot, sheet, setClock, prompt } = page;
  await inTurn(LIT, async ({ what, n }) => {
    const { played, at } = setAlight(n, 4);
    await setClock(at * 1000);
    await inTurn(PHASES, async ({ what: phase, at: when, says }) => {
      const found = played[Math.round(when / PLAYED_FRAME)];
      if (found === undefined) throw new Error(`No ${phase} frame`);
      await prompt({
        line: says === null ? null : { says },
        tag: { on: 'arson', price: fineOf(n) },
      });
      await shoot(frame(`strike-${what}-${phase}.jpg`), ...stagedHands(found));
    });
    await prompt(null);
    if (!SHEETS) return;
    await sheet(
      frame(`strike-${what}.webp`),
      played
        .filter((_, index) => index % (EVERY * 2) === 0)
        .map(
          (player): SheetFrame => ({
            staged: stagedHands(player),
            prompt: null,
          }),
        ),
      COLUMNS,
    );
  });
}

/** An unlit room by what light it has, then by a match's, down to its end. */
async function alone({ shoot, prompt }: CubePage): Promise<void> {
  const n = Number(flag('unlit') ?? 43);
  const middle: Vec3 = [0.5, EYE_HEIGHT, 0.5];
  const start = eyeOn(unlitOn(n), middle, 0.2);
  const played = lightingUp(start, null, MATCH_BURNS_FOR + 3);
  await inTurn(
    [
      { what: '1-held', at: 0.8, says: 'strike' },
      { what: '2-lit', at: 2.5, says: 'burn' },
      { what: '3-burnt-down', at: MATCH_BURNS_FOR - 1, says: 'burn' },
      { what: '4-guttering', at: MATCH_BURNS_FOR + 0.6, says: 'burn' },
      { what: '5-out', at: MATCH_BURNS_FOR + 1.8, says: null },
    ] as const,
    async ({ what, at, says }) => {
      const found = played[Math.round(at / PLAYED_FRAME)];
      if (found === undefined) throw new Error(`No ${what} frame`);
      await prompt(
        says === null ? null : { line: { says, key: '1' }, tag: null },
      );
      await shoot(frame(`alone-${what}.jpg`), ...stagedHands(found));
    },
  );
}

/** A box looked at, from a second in, and an empty one, from the first; and the first again on a phone. */
async function view({ shoot, asPhone, prompt }: CubePage): Promise<void> {
  await prompt(null);
  const { room, at } = findOn('matchbox', 6, 0.8);
  const start = eyeOn(room, at, 0.3, 0.2);
  const full = lookedInto(start, '9/1/3', 11);
  const empty = lookedOnce(start, '6/2/2');
  await inTurn(
    [
      { what: '1-raising', at: 1.2, from: full },
      { what: '2-label', at: 1.6, from: full },
      { what: '3-opening', at: 2.2, from: full },
      { what: '4-open', at: 2.8, from: full },
      { what: '5-empty', at: 1.8, from: empty },
    ],
    async ({ what, at: when, from }) => {
      const found = from[Math.round(when / PLAYED_FRAME)];
      if (found === undefined) throw new Error(`Never ${what}`);
      await shoot(frame(`view-${what}.jpg`), ...stagedHands(found));
    },
  );
  await asPhone();
  const open = full[Math.round(2.8 / PLAYED_FRAME)];
  if (open === undefined) throw new Error('Never open');
  await shoot(
    frame('view-phone.jpg'),
    ...stagedHands(open, [], halfAcrossOf(PHONE.width / PHONE.height)),
  );
}

const HAVING = {
  balance: 1840,
  matchboxes: collection(20),
};

/** The row a number key brings up with a box in the hands, and on a phone the buttons by them. */
async function row(page: CubePage): Promise<void> {
  const { shoot, asPhone, carry, prompt } = page;
  const out = HAVING.matchboxes[2]?.room ?? null;
  const { room, at } = findOn('matchbox', 6, 0.8);
  const held = lightingUp(eyeOn(room, at, 0.3, 0.2), null, 1).at(-1);
  if (held === undefined) throw new Error('No box ever came up');
  await prompt({ line: { says: 'strike', key: '2' }, tag: null });
  const shown = async (what: string): Promise<void> => {
    await carry({ held: HAVING, out });
    await shoot(frame(`row-${what}.jpg`), ...stagedHands(held));
  };
  await shown('desktop');
  await asPhone();
  await shown('phone');
}

async function inventory(page: CubePage): Promise<void> {
  const { shoot, asPhone, openInventory } = page;
  const { room, at } = findOn('matchbox', 6, 0.8);
  const pose = eyeOn(room, at, 0.3, 0.2);
  await openInventory(HAVING);
  await shoot(frame('inventory-desktop.jpg'), pose);
  await asPhone();
  await shoot(frame('inventory-phone.jpg'), pose);
}

/** Where it lies, as one comes upon it; taken; and among the player's others. */
async function welcome(page: CubePage): Promise<void> {
  const { shoot, prompt, openInventory } = page;
  const find = await welcomed();
  const { room, at } = find;
  await shoot(frame('welcome-far.jpg'), eyeOn(room, at, 0.42, 0.2));
  await prompt({ line: { says: 'take' }, tag: { on: 'welcome', price: 0 } });
  await shoot(frame('welcome-near.jpg'), eyeOn(room, at, 0.14));
  await prompt(null);
  await taking(page, 'welcome', find);
  const first = { room: roomKey(room), matches: 1 };
  const matchboxes = [first, ...HAVING.matchboxes.slice(0, 5)];
  await openInventory({ ...HAVING, matchboxes });
  await shoot(frame('welcome-inventory.jpg'), eyeOn(room, at, 0.3));
}

const PARTS: Record<string, (page: CubePage) => Promise<void>> = {
  lying,
  take,
  run: running,
  strike,
  throw: throwAway,
  alone,
  view,
  row,
  inventory,
  welcome,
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
