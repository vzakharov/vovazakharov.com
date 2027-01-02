import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SHOWN_PATH } from '@/cube/shared/backend-protocol';

import { worker } from './answer.test-kit';

const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';

describe('POST /shown', () => {
  it('tells the world which browser has shown a push, answers nothing, and logs nothing', async () => {
    const { call, shownIn, lines } = worker();
    const answer = await call(SHOWN_PATH, { endpoint });
    assert.equal(answer.status, 204);
    assert.deepEqual(shownIn, [{ endpoint }]);
    assert.deepEqual(lines, []);
  });

  it('turns away what is no address', async () => {
    const { call, shownIn } = worker();
    const said = [{}, { endpoint: 'abc' }, { endpoint: endpoint.repeat(60) }];
    const answers = await Promise.all(
      said.map(async (each) => call(SHOWN_PATH, each)),
    );
    assert.deepEqual(
      answers.map(({ status }) => status),
      [400, 400, 400],
    );
    assert.deepEqual(shownIn, []);
  });
});
