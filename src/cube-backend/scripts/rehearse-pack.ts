/**
 * Plays, in the browser and against the cube's Worker on this machine, three
 * avengers of one player: the player turns to each they have in sight, no two
 * of them in one look, then keeps them off with a lit match; one that is out
 * of sight is seen by somebody in the room it hides in. What
 * `rehearse-cube.ts` says of the clock, the ports and the flags holds here.
 *
 *   pnpm rehearse:pack [--out <dir>] [--floor 20]
 */
import assert from 'node:assert/strict';
import { z } from 'zod';

import type { Location } from '@/cube/shared/backend-protocol';
import { HALF_LOOK } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import {
  maze,
  mazeDoored,
  planted,
  roomAt,
  roomKey,
  seenFrom,
} from '@/cube/entities/world';

import { type Life, sampled } from '@/cube-backend/features/beings';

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
  const seen = new Set(
    seenFrom(room, 24, mazeDoored(maze(planted.seed))).map((one) =>
      roomKey(one),
    ),
  );
  const isShown = ({ room: key }: Location): boolean => seen.has(key);
  const pose = eyeOn(room, 0.5, 0.5, [1, 0.25, 0.7]);
  await hurry(worldNow(), 0);
  await page.standAt(pose);

  /** Where `at` is from the player, in room sides east and south. */
  const offFrom = ({ room: key, u, v }: Location): [number, number] => {
    const { x, y } = roomAt(key);
    return [Number(x - room.x) + u - 0.5, Number(y - room.y) + v - 0.5];
  };

  /** Where the avengers are now, no two of those where the player sees into in one look of theirs. */
  const stood = async (): Promise<Location[]> => {
    const now = worldNow();
    const lives: Life[] = await hurry(now, 0);
    const bodies = lives.map(({ plan }) => sampled(plan.course, now));
    assert.equal(bodies.length, 3);
    for (const body of bodies) {
      assert.equal(roomAt(body.room).n, room.n);
      const [east, south] = offFrom(body);
      const isIn = isShown(body) ? 'in' : 'out of';
      say(
        `  one ${east.toFixed(2)} east, ${south.toFixed(2)} south of them, ${isIn} sight`,
      );
    }
    const ways = bodies
      .filter((body) => isShown(body))
      .map((body) => {
        const [east, south] = offFrom(body);
        return Math.atan2(south, east);
      });
    for (const [index, way] of ways.entries())
      for (const other of ways.slice(index + 1))
        assert.ok(Math.abs(shortTurn(way - other)) >= HALF_LOOK);
    await hurry(now, SLOWLY);
    return bodies;
  };

  await onToAll(rig);
  await minuteOn(rig, [page]);
  const bodies = await stood();
  const shown = bodies.filter((body) => isShown(body));
  assert.ok(shown.length > 0);
  await inTurn(shown, async (body) => {
    const [east, south] = offFrom(body);
    await page.standAt(eyeOn(room, 0.5, 0.5, [0.5 + east, 0.25, 0.5 + south]));
    await shoot(page, 'one-in-sight');
  });
  const hides = bodies.find((body) => !isShown(body));
  if (hides !== undefined) {
    // One alone: with no GPU, a third page is never drawn in time.
    const other = await rig.player();
    await other.standAt(eyeOn(roomAt(hides.room), 0.12, 0.12, [0.5, 0.2, 0.5]));
    await shoot(other, 'another-hides');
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
    await stood();
    await shoot(page, `it-backs-off-${String(after)}`);
  });
  assert.deepEqual(await newsOf(page, 'death'), []);
});
