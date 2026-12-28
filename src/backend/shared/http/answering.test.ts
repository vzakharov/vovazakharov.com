import assert from 'node:assert/strict';
import { it } from 'node:test';

import { answering, RefusedError } from './answering';

it('answers plain data as JSON no cache keeps', async () => {
  const answer = await answering((n: number) => ({ doubled: n * 2 }))(21);
  assert.equal(answer.status, 200);
  assert.equal(answer.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await answer.json(), { doubled: 42 });
});

it('answers a refusal with its status, and passes a Response through', async () => {
  const refused = await answering(() => {
    throw new RefusedError(409, 'Busy');
  })();
  assert.equal(refused.status, 409);
  assert.equal(await refused.text(), 'Busy');
  const built = new Response(null, { status: 204 });
  assert.equal(await answering(() => built)(), built);
});

it('leaves any other failure to the runtime', async () => {
  const broken = answering(() => {
    throw new TypeError('a bug');
  });
  await assert.rejects(broken(), TypeError);
});

it('decorates a method, which keeps its object', async () => {
  class Door {
    private readonly sign = 'Open';

    @answering
    fetch(guest: string): unknown {
      return { sign: `${this.sign} to ${guest}` };
    }
  }
  const answer = await new Door().fetch('you');
  assert.ok(answer instanceof Response);
  assert.deepEqual(await answer.json(), { sign: 'Open to you' });
});
