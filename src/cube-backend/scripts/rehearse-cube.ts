/**
 * Plays a mannequin's whole story in the browser, against the cube's Worker
 * on this machine: a matchbox taken and a match of it struck, a mannequin set
 * alight, followed through a portal, put out on the shower floor, standing by
 * whoever lit it while they stand still or are away, killing them at a step,
 * and walking home; then once more with the page closed in the middle of its
 * lunge. The clock leaps between the scenes, and goes slowly in them where no
 * card draws.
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

import { type Facing, type Room, roomAt, roomKey } from '@/cube/entities/world';

import { endOf } from '@/cube-backend/features/beings';

import { FROM, once } from './lib/rehearsal-cues';
import { beingSeenBy, newsOf } from './lib/rehearsal-heard';
import type { PlayerPage } from './lib/rehearsal-page';
import {
  eyeBefore,
  eyeBy,
  eyeToward,
  inSightOf,
  walkFrom,
} from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import { lit, minuteOn, onTo, stageOf } from './lib/rehearsal-stage';
import { isStandingBy } from './lib/standing-by';

import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

/** Has whoever stands on `page` step back, until the being that stands by them lunges. */
async function steppedBack(page: PlayerPage): Promise<void> {
  await page.hold('KeyS');
  await once(
    async () => (await beingSeenBy(page))?.being.state === 'lunging',
    'It never lunged',
  );
  await page.release('KeyS');
}

await rehearsed(async (rig) => {
  const { hurry, worldNow } = rig;
  const stage = stageOf(rig);
  const { closely, goOn, shoot, until } = stage;
  await hurry(FROM, 1);
  const { page } = await lit(stage, 0);
  const began = worldNow();

  // Behind it, to its first portal and through.
  const leaving = await onTo(rig, ({ plan }) => plan.next.do === 'through');
  const next = leaving?.plan.next;
  assert.ok(leaving && next?.do === 'through');
  const { room, isEast, toward } = next.door;
  const door: Facing = { ...roomAt(room), isEast, toward };
  const through = endOf(leaving.plan.course);
  say(`through ${room}, ${((through - began) / 1000).toFixed(1)} s after`);
  await hurry(Math.max(worldNow(), through - 3000), 0);
  await page.standAt(eyeBefore(door, 0.42));
  await goOn();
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
  const { course } = bathing.plan;
  const wet = endOf(course);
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
  await goOn();
  await inTurn([-400, 1200, 4000], async (after) => {
    await until(wet + after);
    await shoot(page, `the-shower-${String(after)}`);
  });

  // Past another player, to stand by the one it hunts, there or away.
  const way = walkFrom(bath, 4);
  const [stands, watches] = [way.at(-1), way.at(-2)];
  assert.ok(stands !== undefined && watches !== undefined);
  // A walk goes through doors as well, and none is seen through.
  assert.ok(inSightOf(watches, 1).has(roomKey(stands)));
  await hurry(worldNow(), 0);
  const spot = eyeToward(stands, watches);
  await page.standAt(spot);
  const other = await rig.player();
  await other.standAt(eyeToward(watches, stands, 0.3));
  assert.ok(await onTo(rig, isStandingBy));
  await minuteOn(stage, [page, other]);
  await shoot(page, 'it-stands-by');
  await shoot(other, 'it-stands-by-seen-by-another');
  await page.leave();
  await hurry(worldNow() + 600_000, 0);
  await minuteOn(stage, [other]);
  await hurry(worldNow(), 0);
  await page.standAt(spot);
  await goOn();
  await shoot(page, 'come-back-to-it');
  assert.deepEqual(await newsOf(page, 'death'), []);

  // One step, and the kill.
  const stepped = worldNow();
  const had = await closely(async () => {
    await steppedBack(page);
    await shoot(page, 'lunging');
    await shoot(other, 'lunging-seen-by-another');
    await once(
      async () => (await newsOf(page, 'death')).length > 0,
      'It never killed',
    );
    const killed = worldNow();
    await inTurn([0, 120, 240, 360, 480, 600], async (after) => {
      await until(killed + after);
      await shoot(page, `the-kill-${String(after)}`);
    });
    return killed;
  });
  await shoot(other, 'the-kill-seen-by-another');
  say(`killed ${((had - stepped) / 1000).toFixed(1)} s after the step`);
  // A page that opened a socket anew goes by the last it was given.
  const bodies = (await newsOf(page, 'welcome')).map(({ body }) => body);
  const prey = new Set(
    (await other.heard()).flatMap((said) =>
      'pose' in said && said.being?.prey !== undefined ? [said.being.prey] : [],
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
  await goOn();
  await shoot(other, 'half-clean');
  const homing = await onTo(rig, ({ plan }) => plan.next.do === 'stand');
  const stood = homing?.home.stood;
  assert.ok(homing && stood);
  const back = endOf(homing.plan.course);
  say(`home ${((back - had) / 60_000).toFixed(1)} min after the kill`);
  await hurry(Math.max(worldNow(), back - 1500), 0);
  await other.standAt(eyeBy(roomAt(stood.room), [stood.u, 0.23, stood.v], 0.5));
  await goOn();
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
  await closely(async () => {
    await steppedBack(absent);
    await hurry(worldNow(), 0);
    await absent.leave();
  });
  await hurry(worldNow(), 0);
  const lunged = worldNow();
  await onTo(rig, () => false);
  say(
    `over ${((worldNow() - lunged) / 60_000).toFixed(1)} min after the lunge, the page closed`,
  );
  // Opened while the clock stands, or the death would be over before it is looked at.
  await absent.standAt(left);
  const opened = worldNow();
  await goOn();
  // The death begins 0.9 s in (`UNAWARES`), and the bite is within 0.5 s of that.
  await inTurn([0, 1100, 1300, 1600, 2400, 3200, 6000], async (after) => {
    await until(opened + after);
    await shoot(absent, `the-death-that-waited-${String(after)}`);
  });
  const [first] = await absent.heard();
  const [death] = await newsOf(absent, 'death');
  say(`first it hears ${JSON.stringify(first)}, then ${JSON.stringify(death)}`);
  assert.ok(death);
});
