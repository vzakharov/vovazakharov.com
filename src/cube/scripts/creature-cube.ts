/**
 * Films a night of a creature of `CREATURES` in its own restroom of `/cube`, on
 * the dev server, its drawing pinned there as its world has it: a strip of
 * frames, read left to right and top to bottom, or each a picture of its own.
 *
 * An instant is a number of seconds after its night falls, or before it ends
 * where it is negative, or a share of that night, as `50%`. An eye is a place of
 * the restroom, `u,v,up` in room sides, or one of `door`, just inside the
 * doorway, `pin`, before the sheet, and `corner`, under the ceiling.
 *
 *   pnpm creature:cube <name>                         # 12 frames of it all, from the door
 *   pnpm creature:cube <name> --at 4,8,12,50%,-10     # those instants
 *   pnpm creature:cube <name> --from pin --to 0.5,0.5,0.1  # that eye, looking there
 *   pnpm creature:cube <name> --each                  # full pictures, one an instant
 *   pnpm creature:cube <name> --sketch                # in seconds, with no page: flat, and seen through what stands before it
 *   pnpm creature:cube <name> --hidden                # with its drawing hidden
 *   pnpm creature:cube <name> --out <dir> --wide 640  # frames there, of that width
 *   pnpm creature:cube <name> --url http://localhost:3000  # against `pnpm dev vova`, already up
 */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import { backendOf } from '@/cube/shared/backend-protocol';
import { UNALTERED } from '@/cube/entities/ledger';
import {
  maze,
  mazeDoored,
  NIGHT,
  planted,
  type Pose,
  restroomsFrom,
  roomAt,
  roomKey,
  settingOf,
  traits,
  whenItSays,
} from '@/cube/entities/world';
import { furnish, pinSpotIn, restroomClockIn } from '@/cube/features/decor';
import { CREATURES } from '@/cube/features/happenings';
import {
  creaturesOut,
  PLAY_INSTANT,
  worldWith,
} from '@/cube/pages/cube/index.node-safe';

import { VIEWPORT, withCubePage } from './lib/cube-page';
import { before, entranceOf, looking } from './lib/restroom-eyes';
import { sketched } from './lib/sketch';
import { shownIn } from './lib/told';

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

const rolled = maze(planted);
const [restroom] = restroomsFrom(rolled, roomAt(creature.restroom), 1);
if (restroom === undefined || roomKey(restroom.room) !== creature.restroom)
  throw new Error(`${creature.restroom} is no restroom`);
const { room } = restroom;
const setting = settingOf(mazeDoored(rolled), traits(planted.seed), room, null);
const [pin, clock] = [pinSpotIn(setting), restroomClockIn(setting)];
if (pin === null || clock === null) throw new Error('Nowhere to pin one');
const haunt = { setting, clock, spot: pin };

const { pace } = clock;
/** When its first night from the page's own instant on falls, and how many seconds that lasts. */
const fallsAt = whenItSays(
  pace,
  pace.isBackwards ? 24 - NIGHT.falls : NIGHT.falls,
  { epochMs: PLAY_INSTANT },
);
const LASTS = (NIGHT.hours * 3600) / pace.speedup;

/** The instant `told` stands for, in ms since the epoch. */
function instantOf(told: string): number {
  const value = Number(told.replace('%', ''));
  if (Number.isNaN(value)) throw new Error(`${told} is no instant`);
  const seconds = told.endsWith('%') ? (value / 100) * LASTS : value;
  return fallsAt + 1000 * (seconds < 0 ? LASTS + seconds : seconds);
}

type Place = readonly [u: number, v: number, up: number];

/** Where `told`, one of `named` or three numbers, is. */
function placeOf(told: string, named: Readonly<Record<string, Place>>): Place {
  const [u, v, up] = told.split(',').map(Number);
  const place =
    named[told] ??
    (u === undefined || v === undefined || up === undefined
      ? undefined
      : ([u, v, up] as const));
  if (place === undefined) throw new Error(`${told} is nowhere`);
  return place;
}

const entrance = entranceOf(restroom);
const inside = before(entrance, 0.06);
const atPin = before(pin, 0.24);
const PLACES = {
  door: [inside.u, inside.v, 0.34],
  pin: [atPin.u, atPin.v, 0.34],
  corner: [
    Math.min(0.95, Math.max(0.05, 1 - entrance.at.u)),
    Math.min(0.95, Math.max(0.05, 1 - entrance.at.v)),
    0.42,
  ],
  middle: [0.5, 0.5, 0.2],
  sheet: [pin.at.u, pin.at.v, pin.hungAt],
} as const satisfies Record<string, Place>;

const from = flag('from') ?? 'door';
const [u, v, up] = placeOf(from, PLACES);
const [toU, toV, toUp] = placeOf(
  flag('to') ?? (from === 'pin' ? 'sheet' : 'middle'),
  PLACES,
);
const eye: Pose = looking(room, { u, v }, { u: toU, v: toV }, toUp, up);

const { restroom: key, pinnedAt, hangsIn } = creature;
const drawing = await shownIn(backendOf(hangsIn), key);
const isHidden = process.argv.includes('--hidden');
const staged = {
  pinned: {
    restroom: key,
    pinnedAt,
    drawing,
    ...(isHidden ? { fate: 'hidden' as const } : {}),
  },
};

const view = `${from.replaceAll(',', '_')}${isHidden ? '-hidden' : ''}`;

/** Sketches the instants side by side. */
async function sketch(): Promise<void> {
  const size = { wide: WIDE / 2, tall: (WIDE * 5) / 16 };
  const still = furnish(setting, []);
  const world = worldWith(UNALTERED, staged.pinned);
  const svgs = INSTANTS.map((told) => {
    const at = { world, epochMs: instantOf(told) };
    const { quads } = creaturesOut(haunt, at);
    return sketched(eye, { still, moving: quads }, size);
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
          await setClock(instantOf(told));
          await shoot(path.join(OUT, `${view}-${told}.png`), eye, staged);
        });
        return;
      }
      const frames = INSTANTS.map((told) => ({
        staged: [eye, staged] as const,
        prompt: null,
        epochMs: instantOf(told),
      }));
      await sheet(path.join(OUT, `${view}.webp`), frames, 4);
    },
    { width: WIDE, height: (WIDE * VIEWPORT.height) / VIEWPORT.width },
  );

const show = process.argv.includes('--sketch') ? sketch : film;
await show();
