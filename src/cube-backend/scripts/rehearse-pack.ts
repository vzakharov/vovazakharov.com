/**
 * Plays, in the browser and against the cube's Worker on this machine, three
 * avengers of one player: the one that shows itself and backs off from a lit
 * match, seen by the player, and one of the two that hide the while, seen by
 * somebody in the room it hides in. What `rehearse-cube.ts` says of the clock,
 * the ports and the flags holds here.
 *
 *   pnpm rehearse:pack [--out <dir>] [--floor 20]
 */
import assert from 'node:assert/strict';
import { z } from 'zod';

import type { Location } from '@/cube/shared/backend-protocol';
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

  /** Where the avengers are now, no more than one of them where the player sees into. */
  const stood = async (): Promise<Location[]> => {
    const now = worldNow();
    const lives: Life[] = await hurry(now, 0);
    const bodies = lives.map(({ plan }) => sampled(plan.course, now));
    assert.equal(bodies.length, 3);
    assert.ok(bodies.filter((body) => isShown(body)).length <= 1);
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
    return bodies;
  };

  await onToAll(rig);
  await minuteOn(rig, [page]);
  const bodies = await stood();
  const shows = bodies.find((body) => isShown(body));
  const hides = bodies.find((body) => !isShown(body));
  assert.ok(shows !== undefined && hides !== undefined);
  const { n, x, y } = roomAt(shows.room);
  await page.standAt(
    eyeOn(room, 0.5, 0.5, [
      Number(x - room.x) + shows.u,
      0.25,
      Number(y - room.y) + shows.v,
    ]),
  );
  assert.equal(n, room.n);
  await shoot(page, 'one-shows-itself');
  // One alone: with no GPU, a third page is never drawn in time.
  const other = await rig.player();
  await other.standAt(eyeOn(roomAt(hides.room), 0.12, 0.12, [0.5, 0.2, 0.5]));
  await shoot(other, 'another-hides');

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
