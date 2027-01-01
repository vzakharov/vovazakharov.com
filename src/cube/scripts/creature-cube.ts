/**
 * Films a night of a creature of `CREATURES` out of the restroom of `/cube` its
 * player pinned it in, on the dev server: a strip of frames, read left to right
 * and top to bottom, or each a picture of its own.
 *
 * An instant is a number of seconds after its night falls, or before it ends
 * where it is negative, or a share of that night, as `50%`. An eye is in the
 * room the creature is in just then: `u,v,up` in room sides, or one of `follow`,
 * a few steps off it, `corner`, under the ceiling, and in the restroom `door`,
 * just inside the doorway, and `pin`, before the sheet; elsewhere those two are
 * `follow`.
 *
 *   pnpm creature:cube <name>                         # 12 frames of it all, from the door
 *   pnpm creature:cube <name> --at 4,8,12,50%,-10     # those instants
 *   pnpm creature:cube <name> --from pin --to 0.5,0.5,0.1  # that eye, looking there
 *   pnpm creature:cube <name> --each                  # full pictures, one an instant
 *   pnpm creature:cube <name> --sketch                # in seconds, with no page: flat, and seen through what stands before it
 *   pnpm creature:cube <name> --hidden                # with its drawing hidden
 *   pnpm creature:cube <name> --elsewhere             # out of a restroom rolled by its name, on another floor
 *   pnpm creature:cube <name> --out <dir> --wide 640  # frames there, of that width
 *   pnpm creature:cube <name> --url http://localhost:3000  # against `pnpm dev vova`, already up
 */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import { clamp } from '@/scene/shared/lib/ease';

import { themeOf } from '@/cube/entities/theme';
import { type Pose, roomKey, type Vec3 } from '@/cube/entities/world';
import { CREATURES } from '@/cube/features/creatures';
import { equipped, pinSpotIn } from '@/cube/features/decor';

import { type Caught, firstNight } from './lib/creature-night';
import { VIEWPORT, withCubePage } from './lib/cube-page';
import { before, entranceOf, looking } from './lib/restroom-eyes';
import { sketched } from './lib/sketch';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, openTab, shotOf } from '@/scene/scripts/lib/cdp';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const [name] = process.argv.slice(2);
const creature = CREATURES.find((each) => each.name === name);
if (name === undefined || creature === undefined)
  throw new Error(`No creature is a ${String(name)}`);

const OUT = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/creatures', name),
);
const WIDE = Number(flag('wide') ?? VIEWPORT.width);
const INSTANTS = (
  flag('at') ?? '6,12,18,30,60,20%,35%,50%,65%,80%,-18,-6'
).split(',');

const isHidden = process.argv.includes('--hidden');
const isElsewhere = process.argv.includes('--elsewhere');
const { restroom, pinned, lasts, instantAt, caughtAt } = await firstNight(
  creature,
  { asHidden: isHidden, isElsewhere },
);

/** The instant `told` stands for, in ms since the epoch. */
function instantOf(told: string): number {
  const value = Number(told.replace('%', ''));
  if (Number.isNaN(value)) throw new Error(`${told} is no instant`);
  return instantAt(told.endsWith('%') ? (value / 100) * lasts : value);
}

type Place = readonly [u: number, v: number, up: number];

/** A place told in numbers, null for one that is not. */
function numbered(told: string): Place | null {
  const [u, v, up] = told.split(',').map(Number);
  return u === undefined || v === undefined || up === undefined
    ? null
    : [u, v, up];
}

const inside = (part: number): number => clamp(part, 0.05, 0.95);

/** Where `away` from the creature somebody follows it, on the side there is more of its room. */
function following([u, , v]: Vec3, away: number): Place {
  const [east, south] = [0.5 - u, 0.5 - v];
  const off = Math.hypot(east, south);
  const [along, across] = off < 0.02 ? [1, 0] : [east / off, south / off];
  return [inside(u + away * along), inside(v + away * across), 0.24];
}

/** The place `told` of the room the creature is `caught` in; those before its sheet and by the door are its restroom's. */
function placeIn({ within, whereabouts }: Caught, told: string): Place {
  const [u, up, v] = whereabouts;
  const place = numbered(told);
  if (place !== null) return place;
  const pin = pinSpotIn(within);
  const isHome = roomKey(within.room) === roomKey(restroom.room);
  if (told === 'self') return [u, v, up];
  if (told === 'middle') return [0.5, 0.5, 0.2];
  if (told === 'corner')
    return [u < 0.5 ? 0.95 : 0.05, v < 0.5 ? 0.95 : 0.05, 0.42];
  if (told === 'follow' || pin === null || !isHome)
    return following(whereabouts, 0.42);
  if (told === 'sheet') return [pin.at.u, pin.at.v, pin.hungAt];
  if (told === 'pin') {
    const at = before(pin, 0.24);
    return [at.u, at.v, 0.34];
  }
  if (told === 'door') {
    const at = before(entranceOf(restroom), 0.06);
    return [at.u, at.v, 0.34];
  }
  throw new Error(`${told} is nowhere`);
}

const from = flag('from') ?? 'door';
const to =
  flag('to') ??
  (from === 'pin' ? 'sheet' : from === 'door' ? 'middle' : 'self');

function eyeOn(caught: Caught): Pose {
  const [u, v, up] = placeIn(caught, from);
  const [toU, toV, toUp] = placeIn(caught, to);
  const { room } = caught.within;
  return looking(room, { u, v }, { u: toU, v: toV }, toUp, up);
}

const staged = { pinned };

const view = [
  from.replaceAll(',', '_'),
  ...(isHidden ? ['hidden'] : []),
  ...(isElsewhere ? ['elsewhere'] : []),
].join('-');

/** Sketches the instants side by side. */
async function sketch(): Promise<void> {
  const size = { wide: WIDE / 2, tall: (WIDE * 5) / 16 };
  const svgs = INSTANTS.map((told) => {
    const caught = caughtAt(instantOf(told));
    const { within, quads: moving } = caught;
    const { quads: still } = equipped(within, themeOf(within.room.n));
    return sketched(eyeOn(caught), { still, moving }, size);
  });
  const browser = await launch([]);
  try {
    const tab = await openTab(browser, (message) => {
      throw new Error(message);
    });
    await tab.send('Emulation.setDeviceMetricsOverride', {
      width: size.wide * 4,
      height: size.tall * Math.ceil(svgs.length / 4),
      deviceScaleFactor: 1,
      mobile: false,
    });
    const page = `<div style="display:grid;grid-template-columns:repeat(4,${String(size.wide)}px)">${svgs.join('')}</div>`;
    await tab.evaluate(
      `document.body.style.margin = 0; document.body.innerHTML = ${JSON.stringify(page)}; true`,
      z.boolean(),
    );
    const file = path.join(OUT, `${view}-sketch.png`);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(file, await shotOf(tab, { format: 'png' }));
    process.stdout.write(`sketched ${path.relative(REPO_ROOT, file)}\n`);
  } finally {
    await browser.close();
  }
}

/** Shoots them on the page. */
const film = async (): Promise<void> =>
  withCubePage(
    async ({ shoot, sheet, setClock }) => {
      if (process.argv.includes('--each')) {
        await inTurn(INSTANTS, async (told) => {
          const epochMs = instantOf(told);
          await setClock(epochMs);
          const eye = eyeOn(caughtAt(epochMs));
          await shoot(path.join(OUT, `${view}-${told}.png`), eye, staged);
        });
        return;
      }
      const frames = INSTANTS.map((told) => {
        const epochMs = instantOf(told);
        const eye = eyeOn(caughtAt(epochMs));
        return { staged: [eye, staged] as const, prompt: null, epochMs };
      });
      await sheet(path.join(OUT, `${view}.webp`), frames, 4);
    },
    { width: WIDE, height: (WIDE * VIEWPORT.height) / VIEWPORT.width },
  );

const show = process.argv.includes('--sketch') ? sketch : film;
await show();
