import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FRAME_CHARACTERS,
  type Talked,
  type Talking,
} from '@/cube/shared/backend-protocol';

import { stoodUp } from './fake-world';

const SIGNS = [{ sign: 3, at: 0, high: 0, loud: 2 }];
const SOUND = { at: 0, mouth: 'A'.repeat(FRAME_CHARACTERS) };

/** A page whose connection is up, and the server's end of it. */
function connected() {
  const stood = stoodUp(null);
  stood.server().open();
  return { ...stood, last: () => stood.server().said.at(-1) };
}

describe('the page’s end of players’ talk', () => {
  it('passes on what is said here, and all that others say', () => {
    const { world, server, last } = connected();
    const heard: Talked[] = [];
    const stop = world.onTalked((talked) => {
      heard.push(talked);
    });
    const said: Talking = { talk: 'signs', signs: SIGNS };
    assert.ok(world.talk(said));
    assert.deepEqual(last(), said);
    const told: Talked[] = [
      { id: 'you', ...said, sound: SOUND },
      { id: 'you', talk: 'hush', at: 40 },
    ];
    for (const one of told) server().tell(one);
    stop();
    server().tell({ id: 'you', talk: 'hush', at: 41 });
    assert.deepEqual(heard, told);
  });

  it('sends the sound of what is said only while somebody hears it', () => {
    const { world, server, last } = connected();
    const both: Talking = { talk: 'signs', signs: SIGNS, sound: SOUND };
    const sound: Talking = { ...both, signs: [] };
    assert.ok(world.talk(both));
    assert.deepEqual(last(), { talk: 'signs', signs: SIGNS });
    const count = server().said.length;
    assert.ok(world.talk(sound));
    assert.equal(server().said.length, count);

    server().tell({ isHeard: true });
    assert.ok(world.hasHearers());
    world.talk(sound);
    assert.deepEqual(last(), sound);

    server().close();
    assert.ok(!world.hasHearers());
    assert.ok(!world.talk(sound));
  });

  it('says whom it hears', () => {
    const { world, last } = connected();
    assert.ok(world.hear(['you']));
    assert.deepEqual(last(), { hears: ['you'] });
  });
});
