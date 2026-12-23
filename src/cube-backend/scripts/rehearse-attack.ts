/**
 * Films an attack from the eyes of whoever it is on, in the browser and against
 * the cube's Worker on this machine: they stand in a room with one way in,
 * looking out by it, and what they set alight comes, stands by them, and has
 * them at their first step. The clock goes a frame at a time, so the frames
 * join into a film at `FPS` however long each took. What `rehearse-cube.ts`
 * says of the ports and the flags holds here.
 *
 *   pnpm rehearse:attack --out <dir> [--floor 20]
 */
import assert from 'node:assert/strict';
import path from 'node:path';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { roomAt } from '@/cube/entities/world';

import type { Life } from '@/cube-backend/features/beings';

import { FROM, say } from './lib/rehearsal-cues';
import { newsOf } from './lib/rehearsal-heard';
import { eyeOn, forSaleOn, walkFrom } from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';
import {
  courseEnd,
  FLOOR,
  lit,
  onTo,
  STAGE_FRAMES,
  stageOf,
} from './lib/rehearsal-stage';

const FPS = 25;

/** Whether the course of a being ends by its quarry. */
function isArriving({ plan, quarry }: Life): boolean {
  const last = plan.course.marks.at(-1);
  if (quarry === null || last === undefined) return false;
  const [from, to] = [roomAt(plan.course.room), roomAt(quarry.room)];
  if (from.n !== to.n) return false;
  const east = Number(to.x - from.x) + quarry.u - last.east;
  const south = Number(to.y - from.y) + quarry.v - last.south;
  return Math.hypot(east, south) < 1.2;
}

await rehearsed(async (rig) => {
  const { hurry, worldNow } = rig;
  await hurry(FROM, 1);
  const { page } = await lit(stageOf(rig), 0);
  const { room } = await forSaleOn(FLOOR, 40);
  const [, outside] = walkFrom(room, 1);
  assert.ok(outside !== undefined);
  const [east, south] = [
    Number(outside.x - room.x),
    Number(outside.y - room.y),
  ];
  await hurry(worldNow(), 0);
  await page.standAt(
    eyeOn(room, 0.5 - 0.2 * east, 0.5 - 0.2 * south, [
      0.5 + east,
      0.9 * EYE_HEIGHT,
      0.5 + south,
    ]),
  );

  let count = 0;
  /** Films until `isOver`, for `most` seconds at the most. */
  const film = async (
    most: number,
    isOver?: () => Promise<boolean>,
  ): Promise<void> => {
    if (most <= 0 || (await isOver?.()) === true) return;
    await hurry(worldNow() + 1000 / FPS, 0);
    await page.drawn(3);
    count += 1;
    const name = `film-${String(count).padStart(4, '0')}.jpg`;
    await page.shoot(path.join(STAGE_FRAMES, name));
    await film(most - 1 / FPS, isOver);
  };
  const hasDied = async () => (await newsOf(page, 'death')).length > 0;

  const arriving = await onTo(rig, isArriving);
  assert.ok(arriving);
  await hurry(Math.max(worldNow(), courseEnd(arriving) - 5000), 0);
  await page.drawn(8);
  await film(6, hasDied);
  say(`${String(count)} frames of it coming`);
  await page.hold('KeyW');
  await film(5, hasDied);
  await page.release('KeyW');
  say(`${String(count)} by the kill`);
  assert.ok(await hasDied());
  await film(1.2);
  say(`${String(count)} in all, at ${String(FPS)} a second`);
});
