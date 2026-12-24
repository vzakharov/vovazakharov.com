/**
 * Plays, in the browser and against the cube's Worker on this machine, three
 * avengers of one player: how they stand round them, how they back off from a
 * lit match, and what is left of the player when it is out. Two others look on
 * from corners of the room. What `rehearse-cube.ts` says of the clock, the
 * ports and the flags holds here.
 *
 *   pnpm rehearse:pack [--out <dir>] [--floor 20]
 */
import assert from 'node:assert/strict';
import { z } from 'zod';

import type { Location } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import { distance, type Life, sampled } from '@/cube-backend/features/beings';

import { FROM, once, say } from './lib/rehearsal-cues';
import { newsOf } from './lib/rehearsal-heard';
import { eyeOn, openestOn } from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import {
  FLOOR,
  ignited,
  lit,
  minuteOn,
  onToAll,
  SLOWLY,
  stageOf,
} from './lib/rehearsal-stage';

import { inTurn } from '@/scene/scripts/lib/in-turn';

/** Matches in the box: one for each mannequin, one to keep them off, one over. */
const MATCHES = 5;

await rehearsed(async (rig) => {
  const { hurry, worldNow } = rig;
  const stage = stageOf(rig);
  const { shoot, until } = stage;
  await hurry(FROM, 1);
  const { page } = await lit(stage, 0, MATCHES);
  await ignited(stage, page, 1);
  await ignited(stage, page, 2);

  const room = openestOn(FLOOR, 40);
  const pose = eyeOn(room, 0.5, 0.5, [1, 0.25, 0.7]);
  // Slowly rather than stopped: a page tries its connection again by this clock.
  await hurry(worldNow(), SLOWLY);
  await page.standAt(pose);
  const [one, other] = [await rig.player(), await rig.player()];
  await one.standAt(eyeOn(room, 0.09, 0.09, [0.5, 0.2, 0.5]));
  await other.standAt(eyeOn(room, 0.91, 0.91, [0.5, 0.2, 0.5]));

  /** Shoots what each of the three sees, and says where the avengers are. */
  const shotBy = async (what: string): Promise<Location[]> => {
    const now = worldNow();
    const lives: Life[] = await hurry(now, 0);
    const bodies = lives.map(({ plan }) => sampled(plan.course, now));
    const { n, x, y } = room;
    for (const { room: key, u, v } of bodies) {
      const at = roomAt(key);
      const east = Number(at.x - x) + u - 0.5;
      const south = Number(at.y - y) + v - 0.5;
      say(
        at.n === n
          ? `  one ${east.toFixed(2)} east, ${south.toFixed(2)} south of them`
          : `  one on floor ${String(at.n)}`,
      );
    }
    await hurry(now, SLOWLY);
    await shoot(page, what);
    await shoot(one, `${what}-from-one-corner`);
    await shoot(other, `${what}-from-the-other`);
    return bodies;
  };

  await onToAll(rig);
  await minuteOn(rig, [page, one, other]);
  const stood = await shotBy('three-stand-round');
  assert.equal(stood.length, 3);
  for (const [nth, body] of stood.entries()) {
    for (const next of stood.slice(nth + 1)) {
      assert.ok(distance(body, next) > 0.29, 'Two stand in one place');
    }
  }

  // The match, held up by one who does not stir.
  await page.press('Digit1');
  await once(
    async () =>
      page.evaluate(
        `document.body.innerText.includes('to light a match')`,
        z.boolean(),
      ),
    'No match was ever held up',
  );
  await page.press('KeyE');
  const struck = worldNow();
  await inTurn([900, 2500, 6000], async (after) => {
    await until(struck + after);
    await shotBy(`they-back-off-${String(after)}`);
  });
  assert.deepEqual(await newsOf(page, 'death'), []);
});
