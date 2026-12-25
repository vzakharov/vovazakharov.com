import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FIRST_SHARED_FLOOR,
  type Presence,
  shownId,
} from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';

import {
  burning,
  deathIn,
  DEEP,
  idOf,
  type Page,
  standing,
} from './world.test-kit';

const ANNA = idOf(1);
const BORIS = idOf(2);

const presences = ({ told }: Page): Presence[] =>
  told.flatMap((event) => ('news' in event ? [] : [event]));

/** The badges on the bodies `page` has in sight, null for one that wears none. */
function badgesSeen(page: Page) {
  const seen = new Map<string, string | null>();
  for (const { id, pose, badge = null } of presences(page)) {
    if (pose === null) seen.delete(id);
    else seen.set(id, badge);
  }
  return [...seen.values()];
}

/** A world where Boris watches `room`. */
async function watched(room: Room = DEEP) {
  const world = standing();
  const boris = await world.signedIn(BORIS);
  await boris.watch(room);
  return { world, boris };
}

/** Says hello on `page`, as the player of public ID `id` or as nobody. */
async function greets(
  { sessionOf }: ReturnType<typeof standing>,
  page: Page,
  id?: string,
): Promise<void> {
  const as = id === undefined ? {} : { session: await sessionOf(id) };
  await page.ask({ do: 'hello', since: 0, ...as });
}

describe('the badge on a player’s body', () => {
  it('says the shown name of whoever is signed in, and nothing more of their ID', async () => {
    const { world, boris } = await watched();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    assert.deepEqual(badgesSeen(boris), [shownId(ANNA)]);
    assert.ok(!JSON.stringify(presences(boris)).includes(ANNA));
  });

  it('is on nobody who is signed out, whose closed page leaves nothing', async () => {
    const { world, boris } = await watched();
    const page = world.page();
    await greets(world, page);
    await page.stand(DEEP);
    assert.deepEqual(badgesSeen(boris), [null]);
    page.close();
    assert.deepEqual(badgesSeen(boris), []);
  });

  it('goes on and comes off as they sign in and out where they stand', async () => {
    const { world, boris } = await watched();
    const page = world.page();
    await page.stand(DEEP);
    assert.deepEqual(badgesSeen(boris), [null]);
    await greets(world, page, ANNA);
    assert.deepEqual(badgesSeen(boris), [shownId(ANNA)]);
    await page.stand(DEEP);
    await greets(world, page);
    // The body goes on with nobody's name, and the player's figure keeps theirs.
    assert.deepEqual(
      new Set(badgesSeen(boris)),
      new Set([null, shownId(ANNA)]),
    );
  });

  it('is the same on their figure, over a restart too', async () => {
    const { world, boris } = await watched();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    anna.close();
    assert.deepEqual(badgesSeen(boris), [shownId(ANNA)]);
    world.restart();
    const late = await world.signedIn(BORIS);
    await late.watch(DEEP);
    assert.deepEqual(badgesSeen(late), [shownId(ANNA)]);
    const back = await world.signedIn(ANNA);
    await back.stand(DEEP);
    assert.deepEqual(badgesSeen(late), [shownId(ANNA)]);
  });

  it('is gone with whoever deletes their data, over a restart too', async () => {
    const { world, boris } = await watched();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    anna.close();
    world.forget(ANNA);
    assert.deepEqual(badgesSeen(boris), []);
    world.restart();
    const late = await world.signedIn(BORIS);
    await late.watch(DEEP);
    assert.deepEqual(badgesSeen(late), []);
  });

  it('shows no body of the dead who say hello', async () => {
    const { world, boris } = await watched();
    const anna = await world.signedIn(ANNA);
    await anna.stand(DEEP);
    world.being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    await greets(world, anna, ANNA);
    assert.deepEqual(badgesSeen(boris), []);
  });

  it('is told of on no floor where players do not meet', async () => {
    const above = { ...DEEP, n: FIRST_SHARED_FLOOR - 1 };
    const { world, boris } = await watched(above);
    const anna = await world.signedIn(ANNA);
    await anna.stand(above);
    anna.close();
    assert.deepEqual(presences(boris), []);
  });

  it('is on no being, whoever lit it', async () => {
    const { world, room } = await burning(ANNA);
    const boris = await world.signedIn(BORIS);
    await boris.watch(room);
    world.being(({ show }) => {
      const pose = {
        room: '20/3/3',
        u: 0,
        v: 0,
        eyeAbove: 0,
        scale: 1,
        yaw: 0,
      };
      show({ id: 'being', pose, being: { state: 'lit', since: 0 } });
    });
    const beings = presences(boris).filter((body) => body.being !== undefined);
    assert.equal(beings.length, 1);
    assert.ok(beings.every(({ badge }) => badge === undefined));
  });
});
