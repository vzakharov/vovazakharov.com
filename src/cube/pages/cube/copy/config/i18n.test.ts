import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  DAILY_GIFT,
  FIRST_GIFT,
  FIRST_SHARED_FLOOR,
  GIFTED_TO,
} from '@/cube/shared/backend-protocol';

import { COPY } from './i18n';

it('names the gifts the server gives, and leaves no slot for one', () => {
  const first = `get ${String(FIRST_GIFT)} to start with`;
  const daily = `${String(DAILY_GIFT)} on every day you come by with ${String(GIFTED_TO - DAILY_GIFT)} or less`;
  const more = daily.replace(' on', ' more on');
  const { offer, menu } = COPY;
  assert.ok(offer.short.includes(daily));
  assert.ok(offer.nobody.includes(first));
  const about = menu.aboutText.join('\n');
  assert.ok(about.includes(first));
  assert.ok(about.includes(more));
  assert.doesNotMatch([offer.short, offer.nobody, about].join('\n'), /[{}]/);
});

it('names the floor players meet from, and of talking leaves a slot for its key alone', () => {
  const { talk, tapped } = COPY;
  assert.ok(
    talk.notes.high.includes(`floor ${String(FIRST_SHARED_FLOOR)} down`),
  );
  for (const note of Object.values(talk.notes)) {
    assert.doesNotMatch(note.replaceAll('{R}', ''), /[{}]/);
  }
  for (const note of Object.values(tapped.talk)) {
    assert.doesNotMatch(note, /[{}]/);
  }
});

/** The names of the slots in `words`. */
const slotsOf = (words: string): string[] =>
  [...words.matchAll(/\{(\w+)\}/gu)].map(([, slot = '']) => slot);

it('has a slot in each line about a voice for what it is given, and for the key only where there are keys', () => {
  const { voices, tapped } = COPY;
  const given = {
    talks: ['name'],
    muted: ['name'],
    undo: ['name'],
    nobody: [],
    everybody: [],
    brief: ['name', 'loudspeaker'],
  };
  for (const says of [
    'talks',
    'muted',
    'undo',
    'nobody',
    'everybody',
    'brief',
  ] as const) {
    assert.deepEqual(slotsOf(tapped.voices[says]), given[says]);
    assert.deepEqual(slotsOf(voices[says]), [...given[says], 'X']);
  }
});
