import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FRAME_CHARACTERS } from '@/cube/shared/backend-protocol';
import { stoodUp } from '@/cube/features/link/index.test-only';

import { type Body, visitorAt } from '../../../others';
import { type VoiceEars, voicesHeard } from './voices';

const EAR = visitorAt({
  room: '9/5/5',
  u: 0.3,
  v: 0.5,
  yaw: 0,
  eyeAbove: 0.33,
  scale: 1,
});
const HERE = { ...EAR, elevation: 0 };

/** The body `id` of whoever wears `badge`, `off` room sides before the ear. */
const body = (id: string, badge?: string, off = 0.3): Body => ({
  id,
  badge,
  at: { ...EAR, u: EAR.u + off },
  gait: 0,
});

/** What an outlet was told: when each stretch begins, how loud each frame has it, and that it is done with. */
type Outlet = { said: number[]; loud: number[]; isGone: boolean };

/** Something that sounds, as far as a voice is concerned: what it was told, by a clock the test sets. */
function heardHere(isDeaf: boolean) {
  const context = { currentTime: 5 };
  const outlets: Outlet[] = [];
  const outlet = (): ReturnType<VoiceEars['outlet']> => {
    const one: Outlet = { said: [], loud: [], isGone: false };
    outlets.push(one);
    return {
      context,
      sound: (_, at) => {
        one.said.push(at);
      },
      place: ({ levels }) => {
        one.loud.push(levels.heard);
      },
      letGo: () => {
        one.isGone = true;
      },
    };
  };
  const speaker = () => (isDeaf ? null : { context });
  return { context, outlets, ears: { speaker, outlet } };
}

/** A page that has the voices of `names` on, and what it hears. */
function listening(names: Set<string>, isDeaf = false) {
  const link = stoodUp(null);
  link.server().open();
  const heard = heardHere(isDeaf);
  const voices = voicesHeard(link.world, heard.ears, (name) => names.has(name));
  /** All that has been said of whom the page hears. */
  const asked = () => link.server().said.flatMap((said) => said['hears'] ?? []);
  const tell = (id: string, at = 0): void => {
    const sound = { at, mouth: 'A'.repeat(8 * FRAME_CHARACTERS) };
    link.server().tell({ id, talk: 'signs', signs: [], sound });
  };
  return { ...link, ...heard, voices, asked, tell };
}

describe('voices heard', () => {
  it('are asked for of whoever is on and in sight, and again as that changes', () => {
    const names = new Set(['Mey Buzbof']);
    const { voices, asked, server } = listening(names);
    const both = [body('a', 'Mey Buzbof'), body('b', 'Ro Tik'), body('c')];
    voices.hear(both, HERE);
    voices.hear(both, HERE);
    assert.deepEqual(asked(), ['a']);
    names.add('Ro Tik');
    voices.hear(both, HERE);
    assert.deepEqual(asked(), ['a', 'a', 'b']);
    voices.hear([], HERE);
    assert.deepEqual(server().said.at(-1), { hears: [] });
  });

  it('are asked for while near enough, and by nobody who hears next to nothing', () => {
    const { voices, asked, server } = listening(new Set(['Ro Tik']));
    const at = (off: number): void => {
      voices.hear([body('b', 'Ro Tik', off)], HERE);
    };
    at(3.1);
    assert.deepEqual(asked(), []);
    for (const off of [2.8, 3.1, 2.8]) at(off);
    assert.deepEqual(asked(), ['b']);
    at(3.3);
    assert.deepEqual(server().said.at(-1), { hears: [] });
  });

  it('are asked for afresh over a new connection', () => {
    const { voices, world, server, asked } = listening(new Set(['Ro Tik']));
    voices.hear([body('b', 'Ro Tik')], HERE);
    server().close();
    world.tend();
    server().open();
    voices.hear([body('b', 'Ro Tik')], HERE);
    assert.deepEqual(asked(), ['b']);
  });

  it('are asked for by no page that cannot sound', () => {
    const { voices, asked } = listening(new Set(['Ro Tik']), true);
    voices.hear([body('b', 'Ro Tik')], HERE);
    assert.deepEqual(asked(), []);
  });

  it('sound one after another, from where the body is', () => {
    const { voices, tell, outlets } = listening(new Set(['Ro Tik']));
    voices.hear([body('b', 'Ro Tik')], HERE);
    tell('b');
    tell('b', 8);
    voices.hear([body('b', 'Ro Tik')], HERE);
    voices.hear([body('b', 'Ro Tik', 1.6)], HERE);
    const [one] = outlets;
    assert.equal(outlets.length, 1);
    assert.ok(one);
    const [first = 0, second = 0] = one.said;
    assert.ok(first > 5 && Math.abs(second - first - 0.08) < 1e-9);
    const [near = 0, far = 0] = one.loud;
    assert.ok(near > 2 * far && far > 0);
  });

  it('are let go of as they are turned off, and what still comes is dropped', () => {
    const names = new Set(['Ro Tik']);
    const { voices, tell, outlets } = listening(names);
    voices.hear([body('b', 'Ro Tik')], HERE);
    tell('b');
    names.clear();
    voices.hear([body('b', 'Ro Tik')], HERE);
    tell('b', 8);
    assert.deepEqual(
      outlets.map(({ isGone, said }) => [isGone, said.length]),
      [[true, 1]],
    );
  });

  it('are let go of with their body, and once they have been quiet for long', () => {
    const { voices, tell, outlets, context } = listening(new Set(['Ro Tik']));
    const bodies = [body('b', 'Ro Tik')];
    voices.hear(bodies, HERE);
    tell('b');
    voices.hear([], HERE);
    voices.hear(bodies, HERE);
    tell('b');
    voices.hear(bodies, HERE);
    assert.deepEqual(
      outlets.map(({ isGone }) => isGone),
      [true, false],
    );
    context.currentTime += 10;
    voices.hear(bodies, HERE);
    assert.ok(outlets.every(({ isGone }) => isGone));
  });
});
