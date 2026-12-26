import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Presence } from '@/cube/shared/backend-protocol';
import { type Room, roomKey } from '@/cube/entities/world';
import type { NearPortals } from '@/cube/features/happenings';
import { stoodUp } from '@/cube/features/link/index.test-only';

import { filmed } from './filmed';

const HERE = { n: 37, x: 5n, y: 7n };
const THERE = { ...HERE, x: 90n };

const inView = (room: Room) => ({
  rooms: new Map([[roomKey(room), room]]),
  settingOf: () => null,
  isAfar: () => false,
});

const at = (room: Room) => ({
  room: roomKey(room),
  u: 0.5,
  v: 0.5,
  yaw: 0,
  eyeAbove: 0.32,
  scale: 1,
});

const lit = { state: 'lit', since: 0 } as const;

const portalNear: NearPortals['portalNear'] = () => null;

/** A camera in a world whose every word is the test's. */
function onSet() {
  const { world, server } = stoodUp(null);
  server().open();
  const { draw, dispose } = filmed(world);
  return {
    dispose,
    shoot: (view: ReturnType<typeof inView>) =>
      draw(view, new Set([HERE.n]), { epochMs: 1000, portalNear }),
    tell: (presence: Presence): void => {
      server().tell(presence);
    },
    /** Loses the connection, and stands up another. */
    reconnect: (): void => {
      world.attend()();
      world.tend();
      server().open();
    },
    asked: () =>
      server().said.flatMap(({ film }) => (film === undefined ? [] : [film])),
  };
}

describe('what a camera films', () => {
  it('has the beings in its rooms in it, with their fires, and no player', () => {
    const { shoot, tell } = onSet();
    const view = inView(HERE);
    const isEmpty = (): boolean => shoot(view).quads.length === 0;
    assert.ok(isEmpty());
    tell({ id: 'player', pose: at(HERE) });
    tell({ id: 'elsewhere', pose: at(THERE), being: lit });
    assert.ok(isEmpty());
    tell({ id: 'being', pose: at(HERE), being: lit });
    assert.ok(!isEmpty());
    assert.equal(shoot(view).fires.length, 1);
    tell({ id: 'being', pose: null });
    assert.ok(isEmpty());
  });

  it('asks the world about its rooms once, and about none when it is over', () => {
    const { asked, shoot, dispose } = onSet();
    const [here, there] = [inView(HERE), inView(THERE)];
    shoot(here);
    shoot(here);
    shoot(there);
    dispose();
    assert.deepEqual(asked(), [[roomKey(HERE)], [roomKey(THERE)], []]);
  });

  it('asks again over a new connection, whatever it had been told', () => {
    const { asked, shoot, tell, reconnect } = onSet();
    const view = inView(HERE);
    shoot(view);
    tell({ id: 'being', pose: at(HERE), being: lit });
    reconnect();
    assert.equal(shoot(view).quads.length, 0);
    assert.deepEqual(asked(), [[roomKey(HERE)]]);
  });

  it('says nothing to the world where it never showed a picture', () => {
    const { asked, dispose } = onSet();
    dispose();
    assert.deepEqual(asked(), []);
  });
});
