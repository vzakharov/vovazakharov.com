import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ARCADE_KEY } from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';

import {
  deathIn,
  DEEP,
  idOf,
  inSight,
  type Page,
  standing,
  within,
} from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

/** A world where Boris watches `room`, and Anna has stood in it. */
async function watching(room: Room = DEEP) {
  const world = standing();
  const boris = await world.signedIn(BORIS);
  await boris.watch(room);
  const anna = await world.signedIn(ANNA);
  await anna.stand(room);
  return { world, anna, boris };
}

/** Where `page` was told, as it was welcomed, that its player left. */
const leftOf = (page: Page) => page.news('welcome')[0]?.left;

describe('where a player left, as they are told on coming back', () => {
  it('is where they last stood, a day and a restart later', async () => {
    const { world, anna } = await watching();
    anna.close();
    world.restart();
    world.elapse(24);
    const back = await world.signedIn(ANNA);
    assert.deepEqual(leftOf(back), within(DEEP));
    assert.equal(back.news('welcome')[0]?.isHunted, false);
  });

  it('is nowhere for one new here', async () => {
    const { anna } = await watching();
    const [welcome] = anna.news('welcome');
    assert.equal(welcome?.left, undefined);
    assert.equal(welcome?.isAshore, undefined);
  });

  it('is the island for one last out there, whether or not they still are', async () => {
    const { world, anna } = await watching();
    await anna.hear(JSON.stringify({ pose: within(DEEP), ashore: true }));
    const beside = await world.signedIn(ANNA);
    anna.close();
    const after = await world.signedIn(ANNA);
    for (const page of [beside, after]) {
      assert.equal(leftOf(page), undefined);
      assert.equal(page.news('welcome')[0]?.isAshore, true);
    }
  });

  it('is where another page of theirs has them walking', async () => {
    const { world } = await watching();
    assert.deepEqual(leftOf(await world.signedIn(ANNA)), within(DEEP));
  });
});

describe('the figure of a player who is away', () => {
  it('stands where they left, under an id that is nothing of theirs', async () => {
    const { anna, boris } = await watching();
    const [body] = inSight(boris).keys();
    anna.close();
    const [[id, figure] = [], ...others] = [...inSight(boris)];
    assert.deepEqual(others, []);
    assert.deepEqual(figure?.pose, within(DEEP));
    assert.notEqual(id, body);
    assert.notEqual(id, ANNA);
  });

  it('waits for the last page they walk on to go', async () => {
    const { world, anna, boris } = await watching();
    const other = await world.signedIn(ANNA);
    await other.stand(DEEP);
    const [, body] = inSight(boris).keys();
    anna.close();
    assert.deepEqual([...inSight(boris).keys()], [body]);
    other.close();
    const now = [...inSight(boris).keys()];
    assert.equal(now.length, 1);
    assert.notEqual(now[0], body);
  });

  it('is there while they are at the arcade, on a page that walks nowhere', async () => {
    const { world, anna, boris } = await watching();
    const arcade = await world.signedIn(ANNA);
    await arcade.sit({ seat: 'take', machine: ARCADE_KEY });
    anna.close();
    const figures = [...inSight(boris).keys()];
    assert.equal(figures.length, 1);
    arcade.close();
    assert.deepEqual([...inSight(boris).keys()], figures);
  });

  it('is there again when the world wakes', async () => {
    const { world, anna } = await watching();
    anna.close();
    world.restart();
    const late = await world.signedIn(BORIS);
    await late.watch(DEEP);
    const poses = [...inSight(late).values()].map(({ pose }) => pose);
    assert.deepEqual(poses, [within(DEEP)]);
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

  it('goes at the hello of a page that already stands somewhere', async () => {
    const { world, anna, boris } = await watching();
    anna.close();
    const page = world.page();
    await page.stand(DEEP);
    assert.equal(inSight(boris).size, 2);
    const session = await world.sessionOf(ANNA);
    await page.ask({ do: 'hello', since: 0, session });
    assert.equal(inSight(boris).size, 1);
    page.close();
    assert.equal(inSight(boris).size, 1);
  });

  it('is not left beside a body whose page says hello again', async () => {
    const { world, anna, boris } = await watching();
    const [body] = inSight(boris).keys();
    const session = await world.sessionOf(ANNA);
    await anna.ask({ do: 'hello', since: 0, session });
    assert.deepEqual([...inSight(boris).keys()], [body]);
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

  it('is none of whoever left on a train, which has gone', async () => {
    const { world, anna, boris } = await watching();
    const seat = { line: 7, train: 0, carriage: 1, ahead: 0, right: 0 };
    const pose = { ...within(DEEP), aboard: { ...seat, turned: 1 } };
    await anna.hear(JSON.stringify({ pose }));
    assert.equal(inSight(boris).size, 1);
    anna.close();
    assert.equal(inSight(boris).size, 0);
    assert.deepEqual(leftOf(await world.signedIn(ANNA)), pose);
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
