/**
 * Plays, in the browser and against the cube's Worker on this machine, the two
 * things that keep a revenant off: whoever lit it buys a room and stands in it,
 * the revenant outside, on the room's camera too, then walks out at it with a
 * lit match, till that is out. What `rehearse-cube.ts` says of the clock, the
 * ports and the flags holds here.
 *
 *   pnpm rehearse:refuge [--out <dir>] [--floor 20]
 */
import assert from 'node:assert/strict';

import { roomKey } from '@/cube/entities/world';

import { FROM, isSo, once } from './lib/rehearsal-cues';
import { beingSeenBy, newsOf, sold } from './lib/rehearsal-heard';
import {
  eyeBy,
  eyeOn,
  eyeToward,
  forSaleOn,
  walkFrom,
} from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import {
  FLOOR,
  heldUp,
  isOffered,
  lit,
  minuteOn,
  onTo,
  stageOf,
} from './lib/rehearsal-stage';
import { isStandingBy } from './lib/standing-by';

import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

await rehearsed(async (rig) => {
  const { hurry, worldNow } = rig;
  const stage = stageOf(rig);
  const { closely, shoot, until } = stage;
  await hurry(FROM, 1);
  const { page } = await lit(stage, 0, 2);

  // A room of their own, bought at its sign.
  const { room, sign } = await forSaleOn(FLOOR, 40);
  await page.standAt(eyeBy(room, [sign.at.u, 0.3, sign.at.v], 0.2));
  await shoot(page, 'for-sale');
  await page.press('KeyE');
  await page.click('Buy');
  await sold(page, roomKey(room));
  await hurry(worldNow(), 0);
  // Looking out by its one opening, with somebody else in the room beyond.
  const [, outside] = walkFrom(room, 1);
  assert.ok(outside !== undefined);
  await page.standAt(eyeToward(room, outside, 0.2));
  const [east, south] = [
    Number(outside.x - room.x),
    Number(outside.y - room.y),
  ];
  const other = await rig.player();
  await other.standAt(
    eyeOn(
      outside,
      0.5 + 0.35 * east + 0.3 * south,
      0.5 + 0.35 * south + 0.3 * east,
      [0.5 - 0.5 * east, 0.2, 0.5 - 0.5 * south],
    ),
  );
  assert.ok(await onTo(rig, isStandingBy));
  await minuteOn(stage, [page, other]);
  await shoot(page, 'it-stands-outside');
  await shoot(other, 'it-stands-outside-seen-by-another');
  const seen = await beingSeenBy(page);
  assert.equal(seen?.pose.room, roomKey(outside));

  // What the camera over the room shows of it.
  await page.press('Escape');
  await page.click('Your rooms');
  await once(
    async () =>
      isSo(
        page,
        `document.querySelector('section canvas[data-drawn]') !== null`,
      ),
    'The camera showed nothing',
  );
  // The clock stands still for a frame shot, and the camera takes one so often.
  await until(worldNow() + 500);
  await shoot(page, 'it-stands-outside-on-camera');
  await page.click('Close');
  await page.press('Escape');

  // Up to it, and it does nothing.
  await page.hold('KeyW');
  await until(worldNow() + 1200);
  await page.release('KeyW');
  await until(worldNow() + 1000);
  await shoot(page, 'however-near-they-come');
  assert.equal((await beingSeenBy(page))?.being.state, 'hunting');

  // A match lit, and out at it.
  await heldUp(page);
  const backsOff = async (struck: number, after: number): Promise<void> => {
    await until(struck + after);
    await shoot(page, `it-backs-off-${String(after)}`);
    await shoot(other, `it-backs-off-${String(after)}-seen-by-another`);
  };
  const struck = await closely(async () => {
    await page.press('Space');
    await once(
      async () => (await beingSeenBy(page))?.pose.u !== seen.pose.u,
      'It never backed off',
    );
    const began = worldNow();
    await page.hold('KeyW');
    await inTurn([700, 2000], async (after) => backsOff(began, after));
    // Any longer and, where frames are quick, they are up against the far wall,
    // with no step left to set it off by.
    await page.release('KeyW');
    return began;
  });
  await inTurn([3500, 5500], async (after) => backsOff(struck, after));
  await other.leave();
  assert.deepEqual(await newsOf(page, 'death'), []);

  // The match out, it comes back to stand by them. A frame counts for a tenth
  // of a second at most, so drawn slowly the page's match outlasts the world's.
  await once(
    async () => !(await isOffered(page, 'to throw it away')),
    'The match never went out',
  );
  await until(struck + 11_500);
  assert.ok(await onTo(rig, isStandingBy));
  await minuteOn(stage, [page]);
  assert.deepEqual(await newsOf(page, 'death'), []);

  // And a step at it sets it off.
  await closely(async () => {
    const stepped = worldNow();
    await page.hold('KeyW');
    await once(
      async () => (await beingSeenBy(page))?.being.state === 'lunging',
      'It never lunged',
    );
    say(
      `it lunged ${((worldNow() - stepped) / 1000).toFixed(1)} s after the step`,
    );
    await page.release('KeyW');
    await shoot(page, 'the-match-out');
  });
});
