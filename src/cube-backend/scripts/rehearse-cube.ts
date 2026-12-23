/**
 * Plays a mannequin's whole story in the browser, against the cube's Worker
 * on this machine: a match taken and struck, a mannequin set alight, followed
 * through a portal, put out on the shower floor, standing by whoever lit it
 * while they stand still or are away, killing them at a step, and walking
 * home; then once more with the page closed in the middle of its lunge. The
 * clock leaps between the scenes and goes slowly in them, since a page with no
 * GPU draws two frames a second and moves a body at most 0.1 s in each.
 *
 *   pnpm rehearse:cube                 # frames to tmp/cube/rehearsal/
 *   pnpm rehearse:cube --out <dir>     # frames there instead
 *   pnpm rehearse:cube --floor 20      # the floor it is lit on
 *
 * It takes ports 3000 and 8787, the one pair at which page and Worker let each
 * other in. It signs in by sessions it seals with a secret of its own, made
 * for the run.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import type { Location, News } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { themeOf } from '@/cube/entities/theme';
import {
  type Facing,
  type Pose,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';
import { matchboxIn } from '@/cube/features/decor';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';
import type { Living } from '@/cube/features/sound';

import type { Life } from '@/cube-backend/features/beings';

import {
  eyeBefore,
  eyeBy,
  eyeOn,
  nthIn,
  settingsOf,
  walkFrom,
} from './lib/rehearsal-places';
import {
  type Clocked,
  type PlayerPage,
  rehearsed,
  type Rig,
} from './lib/rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/rehearsal'),
);
const FLOOR = Number(flag('floor') ?? '20');
const FROM = Date.UTC(2026, 11, 23, 12);

/** How fast the clock goes in a scene, against the machine's. */
const SLOWLY = 0.1;

/** How long a scene is given to come to what it is about, on the machine's clock. */
const SCENE_MS = 180_000;

const say = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

const settings = await settingsOf(FLOOR, 40);

/** When the course a being is on ends. */
const courseEnd = ({ plan }: Life): number =>
  plan.course.starts + 1000 * (plan.course.marks.at(-1)?.t ?? 0);

/** Whether a being stands by its quarry, to go on at their first step: no other course takes an hour. */
const isStandingBy = (life: Life): boolean =>
  life.being.state === 'hunting' &&
  courseEnd(life) - life.plan.course.starts > 3_600_000;

/** All `page` has heard of one kind of news. */
async function newsOf<Kind extends News['news']>(page: PlayerPage, kind: Kind) {
  const heard = await page.heard();
  return heard.filter(
    (said): said is Extract<News, { news: Kind }> =>
      'news' in said && said.news === kind,
  );
}

type Seen = Living & { pose: Location };

/** The being as `page` last heard of it, null while it hears of none. */
async function beingSeenBy(page: PlayerPage): Promise<Seen | null> {
  const last = (await page.heard()).findLast(
    (said) => 'id' in said && said.id.startsWith('being:'),
  );
  if (last === undefined || !('id' in last)) return null;
  const { pose, being } = last;
  return pose === null || being === undefined ? null : { pose, being };
}

/** Resolves once `isSo`, or fails with `missing`. */
const once = async (
  isSo: () => Promise<boolean>,
  missing: string,
): Promise<void> => {
  await poll(isSo, { timeoutMs: SCENE_MS, everyMs: 50, missing });
};

/** What the scenes are told with: the rig, and a camera numbering its frames. */
type Stage = Rig & {
  shoot: (page: PlayerPage, what: string) => Promise<void>;
  /** Waits for the world's clock, going slowly, to read `at`. */
  until: (at: number) => Promise<void>;
};

/** Has a new player take a match, strike it and light a mannequin, the `turn`th of each on the floor; they stand `at` it. */
async function lit(
  { hurry, worldNow, player, shoot, until }: Stage,
  turn: number,
): Promise<{ page: PlayerPage; at: Pose }> {
  const page = await player();
  const box = nthIn(
    settings,
    (setting) => matchboxIn(setting, themeOf(FLOOR).decor),
    turn,
  );
  await hurry(worldNow(), SLOWLY);
  await page.standAt(eyeBy(box.room, box.found.at, 0.17));
  await page.evaluate('void cube.giveCubles(100000)', z.unknown());
  await once(
    async () =>
      (await newsOf(page, 'entries')).some(({ entries }) =>
        entries.some(
          (entry) => entry.about === 'player' && entry.balance >= 100_000,
        ),
      ),
    'The cubles never came',
  );
  await page.drawn(2);
  await shoot(page, 'the-matchbox');
  await page.press('KeyE');
  await once(
    async () =>
      (await newsOf(page, 'entries')).some(({ entries }) =>
        entries.some(
          (entry) => entry.about === 'player' && (entry.carries.match ?? 0) > 0,
        ),
      ),
    'The match was never taken',
  );
  await until(worldNow() + 700);
  await shoot(page, 'the-match-taken');
  const mannequin = nthIn(
    settings,
    (setting) => {
      const [here, later] = [0, 90].map((seconds) =>
        mannequinIn(setting, FLOOR, worldNow() / 1000 + seconds, new Map()),
      );
      return later === null ? null : (here ?? null);
    },
    turn,
  );
  const { room, found } = mannequin;
  const at = eyeBy(room, mannequinFeet(found.chance), 0.18);
  await page.standAt(at);
  await page.press('KeyI');
  await page.click('Take a match');
  await until(worldNow() + 2500);
  await shoot(page, 'the-mannequin');
  await page.press('KeyE');
  await once(
    async () => (await beingSeenBy(page)) !== null,
    'The mannequin never burnt',
  );
  await until(worldNow() + 1500);
  await shoot(page, 'alight');
  await until(worldNow() + 3000);
  await shoot(page, 'it-runs');
  return { page, at };
}

/** Has whoever stands on `page` step back, until the being that stands by them lunges. */
async function steppedBack(page: PlayerPage): Promise<void> {
  await page.hold('KeyS');
  await once(
    async () => (await beingSeenBy(page))?.being.state === 'lunging',
    'It never lunged',
  );
  await page.release('KeyS');
}

/** Hurries the being on, a course at a time, until `isIt`, and stops the clock; null once it is gone. */
const onTo = async (
  rig: Clocked,
  isIt: (life: Life) => boolean,
): Promise<Life | null> => {
  const { hurry, worldNow } = rig;
  const [life] = await hurry(worldNow(), 0);
  if (life === undefined || isIt(life)) return life ?? null;
  await hurry(Math.max(worldNow(), courseEnd(life)) + 1, 0);
  return onTo(rig, isIt);
};

await rehearsed(async (rig) => {
  const { hurry, worldNow } = rig;
  let count = 0;
  const stage: Stage = {
    ...rig,
    shoot: async (page, what) => {
      const at = worldNow();
      await hurry(at, 0);
      await page.drawn(8);
      count += 1;
      const number = String(count).padStart(2, '0');
      await page.shoot(path.join(FRAMES, `${number}-${what}.jpg`));
      const seen = await beingSeenBy(page);
      say(
        seen === null
          ? '  it hears of no being'
          : `  ${seen.being.state} in ${seen.pose.room}, ${JSON.stringify(seen.pose)}, after ${JSON.stringify(seen.being.prey)}`,
      );
      await hurry(at, SLOWLY);
    },
    until: async (at) => sleep(Math.max(0, (at - worldNow()) / SLOWLY)),
  };
  const { shoot, until } = stage;
  await hurry(FROM, 1);
  const { page } = await lit(stage, 0);
  const began = worldNow();

  // Behind it, to its first portal and through.
  const leaving = await onTo(rig, ({ plan }) => plan.next.do === 'through');
  const next = leaving?.plan.next;
  assert.ok(leaving && next?.do === 'through');
  const { room, isEast, toward } = next.door;
  const door: Facing = { ...roomAt(room), isEast, toward };
  const through = courseEnd(leaving);
  say(`through ${room}, ${((through - began) / 1000).toFixed(1)} s after`);
  await hurry(Math.max(worldNow(), through - 3000), 0);
  await page.standAt(eyeBefore(door, 0.42));
  await hurry(worldNow(), SLOWLY);
  await inTurn([-700, -150, 150, 500], async (after) => {
    await until(through + after);
    await shoot(page, `the-portal-${String(after)}`);
  });
  await page.press('KeyE');
  await page.hold('KeyW');
  await until(through + 4500);
  await page.release('KeyW');
  await shoot(page, 'through-after-it');
  const followed = await beingSeenBy(page);
  say(`it is in ${followed?.pose.room ?? 'nowhere it hears of'}`);

  // Onto the shower floor, and out.
  const bathing = await onTo(rig, ({ plan }) => plan.next.do === 'douse');
  assert.ok(bathing);
  const wet = courseEnd(bathing);
  const { course } = bathing.plan;
  const last = course.marks.at(-1);
  assert.ok(last);
  const { n, x, y } = roomAt(course.room);
  const [east, south] = [Math.floor(last.east), Math.floor(last.south)];
  const bath: Room = {
    n,
    x: x + BigInt(east),
    y: y + BigInt(south),
  };
  say(
    `doused ${((wet - began) / 60_000).toFixed(1)} min after, in ${roomKey(bath)}`,
  );
  await hurry(Math.max(worldNow(), wet - 1500), 0);
  await page.standAt(
    eyeBy(bath, [last.east - east, 0.23, last.south - south], 0.5),
  );
  await hurry(worldNow(), SLOWLY);
  await inTurn([-400, 1200, 4000], async (after) => {
    await until(wet + after);
    await shoot(page, `the-shower-${String(after)}`);
  });

  // Past another player, to stand by the one it hunts, there or away.
  const way = walkFrom(bath, 4);
  const [stands, watches] = [way.at(-1), way.at(-2)];
  assert.ok(stands !== undefined && watches !== undefined);
  await hurry(worldNow(), 0);
  const spot = eyeOn(stands, 0.5, 0.5, [
    0.5 + Number(watches.x - stands.x),
    0.9 * EYE_HEIGHT,
    0.5 + Number(watches.y - stands.y),
  ]);
  await page.standAt(spot);
  const other = await rig.player();
  await other.standAt(eyeOn(watches, 0.2, 0.2, [0.7, 0.2, 0.7]));
  assert.ok(await onTo(rig, isStandingBy));
  await hurry(worldNow() + 60_000, SLOWLY);
  await shoot(page, 'it-stands-by');
  await shoot(other, 'it-stands-by-seen-by-another');
  await page.leave();
  await hurry(worldNow() + 600_000, 0);
  await page.standAt(spot);
  await hurry(worldNow(), SLOWLY);
  await shoot(page, 'come-back-to-it');
  assert.deepEqual(await newsOf(page, 'death'), []);

  // One step, and the kill.
  const stepped = worldNow();
  await steppedBack(page);
  await shoot(page, 'lunging');
  await shoot(other, 'lunging-seen-by-another');
  await once(
    async () => (await newsOf(page, 'death')).length > 0,
    'It never killed',
  );
  const had = worldNow();
  await inTurn([0, 120, 240, 360, 480, 600], async (after) => {
    await until(had + after);
    await shoot(page, `the-kill-${String(after)}`);
  });
  await shoot(other, 'the-kill-seen-by-another');
  say(`killed ${((had - stepped) / 1000).toFixed(1)} s after the step`);
  // A page that opened a socket anew goes by the last it was given.
  const bodies = (await newsOf(page, 'welcome')).map(({ body }) => body);
  const prey = new Set(
    (await other.heard()).flatMap((said) =>
      'id' in said && said.being?.prey !== undefined ? [said.being.prey] : [],
    ),
  );
  say(
    `its prey was ${[...prey].join(', ')}, the one it hunted went by ${bodies.join(', then ')}`,
  );
  await page.leave();

  // Home, its soot going, and a mannequin again.
  await hurry(had + 18_000, 0);
  await other.drawn(2);
  const sooty = await beingSeenBy(other);
  assert.equal(sooty?.being.state, 'homing');
  const { pose: walks } = sooty;
  await other.standAt(
    eyeBy(roomAt(walks.room), [walks.u, 0.23, walks.v], 0.45),
  );
  await hurry(worldNow(), SLOWLY);
  await shoot(other, 'half-clean');
  const homing = await onTo(rig, ({ plan }) => plan.next.do === 'stand');
  const stood = homing?.home.stood;
  assert.ok(homing && stood);
  const back = courseEnd(homing);
  say(`home ${((back - had) / 60_000).toFixed(1)} min after the kill`);
  await hurry(Math.max(worldNow(), back - 1500), 0);
  await other.standAt(eyeBy(roomAt(stood.room), [stood.u, 0.23, stood.v], 0.5));
  await hurry(worldNow(), SLOWLY);
  await inTurn([-600, 1000, 3000], async (after) => {
    await until(back + after);
    await shoot(other, `back-on-its-stand-${String(after)}`);
  });
  await once(
    async () => (await beingSeenBy(other)) === null,
    'It never was a mannequin again',
  );
  await shoot(other, 'the-mannequin-again');
  await other.leave();

  // Once more, the page closed as it lunges.
  await hurry(worldNow() + 60_000, 1);
  const { page: absent, at: left } = await lit(stage, 1);
  await absent.leave();
  assert.ok(await onTo(rig, isStandingBy));
  await hurry(worldNow() + 600_000, 0);
  await absent.standAt(left);
  assert.deepEqual(await newsOf(absent, 'death'), []);
  await hurry(worldNow(), SLOWLY);
  await steppedBack(absent);
  await hurry(worldNow(), 0);
  await absent.leave();
  const lunged = worldNow();
  await onTo(rig, () => false);
  say(
    `over ${((worldNow() - lunged) / 60_000).toFixed(1)} min after the lunge, the page closed`,
  );
  await hurry(worldNow(), SLOWLY);
  await absent.standAt(left);
  await shoot(absent, 'the-death-that-waited');
  const [first] = await absent.heard();
  const [death] = await newsOf(absent, 'death');
  say(`first it hears ${JSON.stringify(first)}, then ${JSON.stringify(death)}`);
  assert.ok(death);
});
