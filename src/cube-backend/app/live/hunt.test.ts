import assert from 'node:assert/strict';
import { it } from 'node:test';

import { roomKey } from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';
import { beingsIn } from '@/cube-backend/features/beings/index.no-browser';

import { idOf, mannequinOn, standing } from './world.test-kit';

const ANNA = idOf(1);
const inhabited = beingsIn(sensed(showerIn, SHOWER_FLOOR));

it('has a mannequin set alight run, wait by whoever lit it while they are away, and kill them at a step of theirs, over restarts', async () => {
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
  assert.equal(anna.news('welcome')[0]?.sins, 0);
  assert.deepEqual(anna.news('sins'), [{ news: 'sins', sins: 1 }]);

  anna.close();
  world.restart();
  world.elapse(24);
  world.restart();

  const back = await world.signedIn(ANNA);
  const [welcome] = back.news('welcome');
  assert.equal(welcome?.left?.room, roomKey(room), 'told where they left');
  assert.equal(welcome.left.u, 0.5);
  assert.equal(welcome.sins, 1);
  await back.watch(room);
  const last = back.told.at(-1);
  assert.ok(last !== undefined && 'news' in last && last.news === 'answer');
  assert.ok(
    back.told.some((event) => 'being' in event),
    'told who waits there before the answer',
  );
  world.elapse(1);
  assert.deepEqual(back.news('death'), []);
  const other = await world.signedIn(ANNA);
  assert.equal(other.news('welcome')[0]?.left, undefined, 'walking elsewhere');
  await back.stand(room, 0.6);
  world.elapse(1);
  const [died] = back.news('death');
  assert.equal(died?.death.pose.room, '20/3/3');
  assert.deepEqual(back.news('sins'), [{ news: 'sins', sins: 0 }]);
  const entry = back
    .news('entries')
    .flatMap(({ entries }) => entries)
    .findLast(({ about }) => about === 'mannequin');
  assert.ok(entry?.about === 'mannequin');
  assert.equal(entry.beat, beat);
});
