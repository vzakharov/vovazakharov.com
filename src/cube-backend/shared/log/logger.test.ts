import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { errorFields, logger, rayHeaders, rayOf, type Sink } from './logger';

/** A sink keeping every line it is given. */
function recorder(): { sink: Sink; lines: object[] } {
  const lines: object[] = [];
  const keep = (line: object): void => {
    lines.push(line);
  };
  return { sink: { info: keep, warn: keep, error: keep }, lines };
}

describe('logger', () => {
  it('writes one object a line, with its context and its own fields', () => {
    const { sink, lines } = recorder();
    logger(sink, { route: '/session' })
      .with({ ray: 'r1' })
      .warn('refused', { reason: 'other' });
    assert.deepEqual(lines, [
      {
        reason: 'other',
        route: '/session',
        ray: 'r1',
        level: 'warn',
        event: 'refused',
      },
    ]);
  });

  it('keeps the context and the level over a line’s own fields', () => {
    const { sink, lines } = recorder();
    logger(sink, { route: '/session' }).info('answered', {
      route: '/elsewhere',
      level: 'error',
      event: 'other',
    });
    assert.deepEqual(lines, [
      { route: '/session', level: 'info', event: 'answered' },
    ]);
  });
});

describe('errorFields', () => {
  it('reads an error, and makes one of anything else thrown', () => {
    const { name, message } = errorFields(new TypeError('bad'));
    assert.deepEqual([name, message], ['TypeError', 'bad']);
    const thrown = errorFields('a string');
    assert.deepEqual([thrown.name, thrown.message], ['Error', 'a string']);
  });
});

describe('rayOf', () => {
  it('reads Cloudflare’s ray, and the one forwarded to a Durable Object', () => {
    const atWorker = new Request('https://w/', { headers: { 'cf-ray': 'r1' } });
    const atObject = new Request('https://o/', { headers: rayHeaders('r1') });
    assert.deepEqual([rayOf(atWorker), rayOf(atObject)], ['r1', 'r1']);
    assert.equal(
      rayOf(new Request('https://o/', { headers: rayHeaders(null) })),
      null,
    );
  });
});
