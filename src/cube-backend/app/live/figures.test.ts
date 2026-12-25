import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Room } from '@/cube/entities/world';

import {
  deathIn,
  DEEP,
  idOf,
  type Page,
  standing,
  within,
} from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

/** The bodies `page` has in sight, by id, as it was told of them. */
function inSight(page: Page) {
  const seen = new Map<string, unknown>();
  for (const event of page.told) {
    if ('news' in event) continue;
    if (event.pose === null) seen.delete(event.id);
    else seen.set(event.id, event.pose);
  }
  return seen;
}

/** A world where Boris watches `room`, and Anna has stood in it. */
async function watching(room: Room = DEEP) {
  const world = standing();
  const boris = await world.signedIn(BORIS);
  await boris.watch(room);
  const anna = await world.signedIn(ANNA);
  await anna.stand(room);
  return { world, anna, boris };
}

describe('the figure of a player who is away', () => {
  it('stands where they left, under an id that is nothing of theirs', async () => {
    const { anna, boris } = await watching();
    const [body] = inSight(boris).keys();
    anna.close();
    const [[id, pose] = [], ...others] = [...inSight(boris)];
    assert.deepEqual(others, []);
    assert.deepEqual(pose, within(DEEP));
    assert.notEqual(id, body);
    assert.notEqual(id, ANNA);
  });

  it('waits for the last of their pages to go', async () => {
    const { world, anna, boris } = await watching();
    const other = await world.signedIn(ANNA);
    anna.close();
    assert.equal(inSight(boris).size, 0);
    other.close();
    assert.equal(inSight(boris).size, 1);
  });

  it('is there again when the world wakes', async () => {
    const { world, anna } = await watching();
    anna.close();
    world.restart();
    const late = await world.signedIn(BORIS);
    await late.watch(DEEP);
    assert.deepEqual([...inSight(late).values()], [within(DEEP)]);
  });

  it('stays through a hello, and goes at a move', async () => {
    const { world, anna, boris } = await watching();
    anna.close();
    const [figure] = inSight(boris).keys();
    const back = await world.signedIn(ANNA);
    assert.deepEqual([...inSight(boris).keys()], [figure]);
    await back.stand(DEEP);
    const now = [...inSight(boris).keys()];
    assert.equal(now.length, 1);
    assert.notEqual(now[0], figure);
  });

  it('is what a being looks at once no page of theirs is open', async () => {
    const { world, anna, boris } = await watching();
    anna.close();
    const [figure] = inSight(boris).keys();
    let looked: string | null = null;
    world.being(({ bodyOf }) => {
      looked = bodyOf(ANNA);
    });
    assert.equal(looked, figure);
  });

  it('is none of the dead’s', async () => {
    const { world, anna, boris } = await watching();
    world.being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    anna.close();
    assert.equal(inSight(boris).size, 0);
  });

  it('is gone once a being has them while they are away', async () => {
    const { world, anna, boris } = await watching();
    anna.close();
    assert.equal(inSight(boris).size, 1);
    world.being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    assert.equal(inSight(boris).size, 0);
  });

  it('is none of anybody’s out on the island', async () => {
    const { world, anna, boris } = await watching();
    await anna.hear(JSON.stringify({ pose: within(DEEP), ashore: true }));
    anna.close();
    assert.equal(inSight(boris).size, 0);
    world.restart();
    const late = await world.signedIn(BORIS);
    await late.watch(DEEP);
    assert.equal(inSight(late).size, 0);
  });

  it('is none on a floor where players do not meet', async () => {
    const { anna, boris } = await watching({ n: 3, x: 1n, y: 1n });
    anna.close();
    assert.equal(inSight(boris).size, 0);
  });

  it('goes with a player who deletes their data, away or not', async () => {
    const away = await watching();
    away.anna.close();
    away.world.forget(ANNA);
    assert.equal(inSight(away.boris).size, 0);
    const here = await watching();
    here.world.forget(ANNA);
    assert.equal(inSight(here.boris).size, 0);
    here.world.restart();
    const late = await here.world.signedIn(BORIS);
    await late.watch(DEEP);
    assert.equal(inSight(late).size, 0);
  });
});
