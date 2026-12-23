import assert from 'node:assert/strict';
import { it } from 'node:test';

import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { beingsIn, sensed } from '@/cube-backend/features/beings';

import { idOf, mannequinOn, standing } from './world.test-kit';

const ANNA = idOf(1);
const inhabited = beingsIn(await sensed(showerIn, SHOWER_FLOOR));

it('has a mannequin set alight run, hunt and kill whoever lit it, over restarts and with them away', async () => {
  const world = standing({ inhabited });
  const { room, at, beat } = await mannequinOn(20);
  world.clock.now = at;
  const anna = await world.signedIn(ANNA);
  await anna.stand(room);
  await anna.ask({ do: 'take', room: '20/3/3' });
  await anna.ask({ do: 'strike', box: '20/3/3' });
  assert.equal(
    await anna.ask({ do: 'light', room: '20/3/3', box: '20/3/3' }),
    null,
  );
  const states = () =>
    new Set(
      anna.told.flatMap((event) =>
        'being' in event && event.being !== undefined
          ? [event.being.state]
          : [],
      ),
    );
  assert.deepEqual(states(), new Set(['lit']));

  anna.close();
  world.restart();
  world.elapse(24);
  world.restart();

  const back = await world.signedIn(ANNA);
  const [died] = back.news('death');
  assert.equal(died?.death.pose.room, '20/3/3');
  const entry = back
    .news('entries')
    .flatMap(({ entries }) => entries)
    .findLast(({ about }) => about === 'mannequin');
  assert.ok(entry?.about === 'mannequin');
  assert.equal(entry.beat, beat);
});
