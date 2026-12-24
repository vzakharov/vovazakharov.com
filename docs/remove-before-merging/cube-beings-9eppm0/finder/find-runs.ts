/**
 * Rooms of floors 10, 11, 12 and 20 where a match lies and a mannequin stands that, lit
 * within a stretch, runs through one portal straight to 13 and is under water
 * there soon after, as the server's own beings choose and time it, one after
 * another for `hours` from `after` hours on, as JSON.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { themeOf } from '@/cube/entities/theme';
import {
  encodeAddress,
  farSideOf,
  HOLE_SIDE,
  holeMiddle,
  holesOf,
  maze,
  mazeDoored,
  planted,
  portalsNear,
  type Room,
  roomAt,
  roomKey,
  type Setting,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { furnish, findIn } from '@/cube/features/decor';
import {
  mannequinFeet,
  mannequinIn,
  SHOWER_FLOOR,
  showerIn,
} from '@/cube/features/happenings/staging';
import {
  endOf,
  type Life,
  sensed,
} from '@/cube-backend/features/beings/course';
import { ignited } from '@/cube-backend/features/beings/hunt/model/chase';
import { arrived } from '@/cube-backend/features/beings/mind';

const [after = 0, hours = 3, every = 45] = process.argv.slice(2, 5).map(Number);
const out = process.argv[5] ?? 'runs';
/** Seconds between the instants tried, and how long a stretch must last. */
const [STEP, LASTS] = [10, Number(process.env['LASTS'] ?? 60)];
/** How long before a stretch one may come to its room and take the match meanwhile. */
const SOON = 75;
/** Seconds to the portal, those left of its minute to follow through it, and from there to the water. */
const TO_PORTAL = [8, 60];
const LEFT = 8;
/** And from lighting it to the water at most. */
const WHOLE = 125;
const walls = mazeDoored(maze(planted.seed));
const looks = traits(planted.seed);
const START = Math.floor(Date.now() / 1000) + 60 + after * 3600;
const END = START + hours * 3600;
const NONE = new Map<string, number | null>();
const at = (room: Room, hole: Setting['hole'] = null) =>
  settingOf(walls, looks, room, hole);
const senses = await sensed(showerIn, SHOWER_FLOOR);

type Fire = {
  from: number;
  to: number;
  room: Room;
  feet: readonly [number, number];
  beat: number;
};
const fires: Fire[] = [];
for (const n of (process.env['FLOORS'] ?? '10,11,12,20,27,34')
  .split(',')
  .map(Number)) {
  const list = `tmp/fires/matches-${n}.json`;
  if (!existsSync(list)) continue;
  const rooms: Array<[number, number]> = JSON.parse(readFileSync(list, 'utf8'));
  for (const [x, y] of rooms) {
    if (Math.max(x, y) >= 2 ** (n - 1)) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    const setting = at(room);
    let done = 0;
    for (let t = START; t < END; t += 120) {
      if (t < done) continue;
      const plan = mannequinIn(setting, n, t, NONE);
      if (plan === null) continue;
      done = plan.sinceEpoch + plan.lastsFor;
      const [u, , v] = mannequinFeet(plan.chance);
      fires.push({
        from: plan.sinceEpoch,
        to: done,
        room,
        feet: [u, v],
        beat: 0,
      });
    }
  }
}
fires.sort((a, b) => a.from - b.from);
console.log(`${fires.length} mannequins by a match`);

type Run = { portal: number; water: number };

/** The run of `fire` lit at `lit`, null where it is not the one looked for. */
function runOf({ room, feet: [u, v] }: Fire, lit: number): Run | null {
  const feet = { room: roomKey(room), u, v, eyeAbove: 0.32, scale: 1, yaw: 0 };
  let life: Life = ignited({ room, beat: 0, feet, by: 'who' }, lit * 1000);
  let portal: number | null = null;
  let last = room.n;
  for (let step = 0; step < 8; step += 1) {
    const ends = endOf(life.plan.course) / 1000 - lit;
    if (ends > WHOLE) return null;
    life = arrived(life, senses, () => false);
    if (life.being.state === 'doused')
      return portal === null ? null : { portal, water: ends - portal };
    const { n } = roomAt(life.plan.course.room);
    if (n === room.n) continue;
    if (n === last) continue;
    last = n;
    if ((lit + ends) % 60 > 60 - LEFT) return null;
    if (portal !== null) continue;
    portal = ends;
    if (portal < (TO_PORTAL[0] ?? 0) || portal > (TO_PORTAL[1] ?? 0))
      return null;
  }
  return null;
}
const fits = (run: Run | null): run is Run => run !== null && run.water >= 4;

type Stretch = { from: number; to: number; run: Run };

/** The longest stretch of `fire` through which whoever lights it sees it run so. */
function stretchOf(fire: Fire): Stretch | null {
  // Only the minutes in which a portal nearby leads straight to 13 are worth following a run through.
  const minutes = new Set<number>();
  for (const wall of portalsNear(senses.rolled, fire.room, 9)) {
    const toward = wall.isEast
      ? fire.room.x <= wall.x
        ? 1
        : -1
      : fire.room.y <= wall.y
        ? 1
        : -1;
    for (
      let minute = Math.floor(fire.from / 60);
      minute * 60 < fire.to + 60;
      minute += 1
    ) {
      if (
        farSideOf({ ...wall, toward }, minute * 60_000 + 1)?.n === SHOWER_FLOOR
      )
        minutes.add(minute);
    }
  }
  if (minutes.size === 0) return null;
  const isWorth = (lit: number): boolean => {
    const minute = Math.floor(lit / 60);
    return minutes.has(minute) || minutes.has(minute + 1);
  };
  // A stretch long enough holds two or three of these instants in a row, so most fires are turned down cheaply.
  let row = 0;
  let held = 0;
  for (let lit = fire.from + 15; lit < fire.to; lit += 30) {
    row = isWorth(lit) && fits(runOf(fire, lit)) ? row + 1 : 0;
    held = Math.max(held, row);
  }
  if (held < 2) return null;
  let best: Stretch | null = null;
  let runs: Run[] = [];
  const close = (to: number): void => {
    const from = to - runs.length * STEP;
    const [middle] = runs.slice(Math.floor(runs.length / 2));
    if (
      middle &&
      to - from >= LASTS &&
      (best === null || to - from > best.to - best.from)
    )
      best = { from, to, run: middle };
    runs = [];
  };
  let lit = fire.from;
  for (; lit < fire.to; lit += STEP) {
    const run = isWorth(lit) ? runOf(fire, lit) : null;
    if (fits(run)) runs.push(run);
    else close(lit);
  }
  close(Math.min(lit, fire.to));
  return best;
}

/** Where to stand and look from, the match before the eye and the mannequin past it. */
async function eye({ room, feet: [mu, mv] }: Fire) {
  const hole = (await holesOf(planted, [room]))(room);
  const setting = at(room, hole);
  const { decor } = themeOf(room.n);
  const box = findIn(setting, decor);
  if (box === null) return null;
  const [bu, , bv] = box.at;
  if (Math.hypot(mu - bu, mv - bv) < 0.18) return null;
  const solid = furnish(setting, decor)
    .map(({ corners }) => ({
      least: [0, 1, 2].map((i) => Math.min(...corners.map((c) => c[i] ?? 0))),
      most: [0, 1, 2].map((i) => Math.max(...corners.map((c) => c[i] ?? 0))),
    }))
    .filter(
      ({ least, most }) => (most[1] ?? 0) > 0.03 && (least[1] ?? 0) < 0.34,
    );
  const hollow = hole === null ? null : holeMiddle(hole);
  const straight = Math.atan2(bv - mv, bu - mu);
  const stands = [0.18, 0.15].flatMap((away) =>
    [
      0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4, 3.1,
    ].map((off) => ({ away, off })),
  );
  for (const { away, off } of stands) {
    const u = bu + Math.cos(straight + off) * away;
    const v = bv + Math.sin(straight + off) * away;
    if (Math.min(u, v) < 0.1 || Math.max(u, v) > 0.9) continue;
    const hits = solid.some(
      ({ least, most }) =>
        u > (least[0] ?? 0) - 0.07 &&
        u < (most[0] ?? 0) + 0.07 &&
        v > (least[2] ?? 0) - 0.07 &&
        v < (most[2] ?? 0) + 0.07,
    );
    if (hits) continue;
    if (
      hollow !== null &&
      Math.max(Math.abs(u - hollow.u), Math.abs(v - hollow.v)) <
        HOLE_SIDE / 2 + 0.08
    )
      continue;
    // Its hand must find the match at once, so the gaze leans to the mannequin by no more than a little.
    const [low, past] = [
      Math.atan2(bv - v, bu - u),
      Math.atan2(mv - v, mu - u),
    ];
    const lean = Math.atan2(Math.sin(past - low), Math.cos(past - low));
    if (Math.abs(lean) > 1.2) continue;
    return {
      ...room,
      u,
      v,
      yaw: low + Math.max(-0.4, Math.min(0.4, lean)),
      elevation: -0.5,
    };
  }
  return null;
}

type Row = [
  open: number,
  from: number,
  to: number,
  address: string,
  portal: number,
  water: number,
  floor: number,
];
const chosen: Row[] = [];
/** Whether somebody who comes has a room to go to, for each five seconds from START. */
const GRAIN = 5;
const served = Array.from(
  { length: Math.ceil((END - START) / GRAIN) },
  () => false,
);
/** The moments between two at which nobody has. */
function bareOf(from: number, to: number): number[] {
  const [first, last] = [from, to].map((t) => Math.ceil((t - START) / GRAIN));
  return served.flatMap((is, i) =>
    is || i < (first ?? 0) || i >= (last ?? 0) ? [] : [i],
  );
}
// The gaps another run left, where one is named, are all this one fills.
const before: Row[] =
  process.env['OVER'] === undefined
    ? []
    : JSON.parse(readFileSync(process.env['OVER'], 'utf8'));
for (const [open, from, to] of before)
  for (const i of bareOf(Math.max(open + 3, from - SOON), to - 50))
    served[i] = true;
let looked = 0;
for (const fire of fires) {
  if (
    fire.to - fire.from < 120 ||
    bareOf(fire.from + 3, fire.to - 100).length < every / GRAIN
  )
    continue;
  looked += 1;
  const stretch = stretchOf(fire);
  if (stretch === null) continue;
  const gains = bareOf(
    Math.max(fire.from + 3, stretch.from - SOON),
    stretch.to - 50,
  );
  if (gains.length < every / GRAIN) continue;
  const pose = await eye(fire);
  if (pose === null) continue;
  const address = await encodeAddress(planted, {
    hatch: null,
    fell: 1,
    at: pose,
  });
  const { portal, water } = stretch.run;
  chosen.push([
    Math.ceil(fire.from),
    Math.ceil(stretch.from),
    Math.floor(stretch.to),
    address,
    Math.round(portal),
    Math.round(water),
    fire.room.n,
  ]);
  for (const i of gains) served[i] = true;
}
mkdirSync('tmp/fires/runs', { recursive: true });
writeFileSync(
  `tmp/fires/runs/${out}.json`,
  `[\n${chosen.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`,
);
const bare = served.filter((is) => !is).length / served.length;
console.log(
  `looked at ${looked}, chose ${chosen.length}; none up ${(bare * 100).toFixed(1)}% of the time`,
);
