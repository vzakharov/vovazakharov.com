import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stayAt } from '@/cube/features/creatures';

import { nightsOut, seconds } from '../../creatures/index.test-only';
import { bandAt } from './band';

await describe('the music of a night', async () => {
  const nights = await nightsOut('dancing-one', 3);

  await it('is in whichever room they are in', () => {
    for (const { stays, nightLasts } of nights) {
      for (const second of seconds(0, nightLasts, 3.3)) {
        const { room, at } = bandAt(stays, second);
        assert.deepEqual(room, stayAt(stays, second).room);
        assert.ok(at.every((part) => part >= 0 && part <= 1));
      }
    }
  });

  await it('goes from room to room without a jump', () => {
    const step = 0.1;
    for (const { stays, nightLasts } of nights) {
      for (const second of seconds(0, nightLasts - step, step)) {
        const [one, next] = [second, second + step].map((t) =>
          bandAt(stays, t),
        );
        assert.ok(one && next);
        const far = Math.hypot(
          Number(next.room.x - one.room.x) + next.at[0] - one.at[0],
          Number(next.room.y - one.room.y) + next.at[2] - one.at[2],
        );
        assert.ok(far < 0.03, `${String(far)} at ${String(second)}`);
      }
    }
  });
});
