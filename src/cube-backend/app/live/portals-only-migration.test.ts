import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';
import { beingsIn } from '@/cube-backend/features/beings/index.no-browser';

import { idOf, standing } from './world.test-kit';

const ANNA = idOf(1);
const inhabited = beingsIn(sensed(showerIn, SHOWER_FLOOR));
const NOON = Date.UTC(2026, 11, 23, 12);

const placeIn = (room: string) => ({
  room,
  u: 0.5,
  v: 0.5,
  eyeAbove: 0.32,
  scale: 1,
  yaw: 0,
});

/** What a row the migration meets says of a being of Anna's. */
type Row = {
  home?: string;
  at?: string;
  state?: string;
  quarry?: string | null;
  loose?: boolean;
  next?: Record<string, unknown>;
  marks?: Array<Record<string, number>>;
};

const STOOD = [{ t: 0, east: 0.5, south: 0.5, up: 0, scale: 1 }];

/** A being in the shape the migration meets, lit in `beat`. */
const lifeOf = (
  {
    home = '9/1/1',
    at = '13/700/900',
    state = 'hunting',
    quarry = '13/702/900',
    loose = false,
    next = { do: 'look' },
    marks = STOOD,
  }: Row,
  beat: number,
) => ({
  id: `being:${home}/${String(beat)}`,
  by: ANNA,
  home: { room: home, beat, stood: placeIn(home) },
  being: { state, since: NOON - 1000 },
  plan: {
    course: { room: at, starts: NOON - 1000, yaw: 0, faces: null, marks },
    next,
  },
  heading: 0,
  legs: 3,
  quarry: quarry === null ? null : placeIn(quarry),
  stirred: 0,
  aimed: null,
  fallen: { room: '3/1/1', into: '4/2/2' },
  loose,
  refuge: false,
  burns: 0,
  rests: 0,
});

/** A world that wakes on a being for each of `rows`, its mannequin out. */
function woken(...rows: Row[]) {
  const lives = rows.map((row, beat) => lifeOf(row, beat));
  return standing({
    inhabited,
    old: {
      before: '0004_portals-only',
      fill: (database) => {
        const beings = database.prepare('INSERT INTO being VALUES (?, ?)');
        const entries = database.prepare('INSERT INTO entry VALUES (?, ?, ?)');
        for (const [index, life] of lives.entries()) {
          const { room } = life.home;
          const seq = index + 1;
          const entry = { about: 'mannequin', room, beat: null, seq };
          beings.run(life.id, JSON.stringify(life));
          entries.run(`mannequin/${room}`, seq, JSON.stringify(entry));
        }
      },
    },
  });
}

/** The sins Anna is told of as she comes in. */
async function welcomed(world: ReturnType<typeof standing>) {
  const [welcome] = (await world.signedIn(ANNA)).news('welcome');
  assert.ok(welcome !== undefined);
  return welcome.sins;
}

describe('the migration of beings that went through holes', () => {
  it('has those above floor 6, in a hole or lit up there as mannequins at home, forgiven', async () => {
    const falling = STOOD.map((mark) => ({ ...mark, up: -0.6, scale: 0.5 }));
    const out = { do: 'come-out', at: placeIn('4/2/2') };
    const world = woken(
      { home: '9/1/1', at: '3/1/1', quarry: '4/2/2' },
      { home: '9/2/1', at: '5/1/1', next: out, marks: falling },
      { home: '9/3/1', at: '7/1/1', next: out, marks: falling },
      { home: '4/1/1' },
      { home: '9/4/1', at: '1/0/0', quarry: null },
      { home: '9/5/1' },
    );
    world.restart();
    assert.equal(await welcomed(world), 1);
    assert.deepEqual(
      world
        .entries()
        .filter(({ seq }) => seq > 5)
        .map((entry) => (entry.about === 'player' ? null : entry))
        .filter((entry) => entry !== null),
      [
        { about: 'mannequin', room: '9/5/1', beat: null, seq: 6 },
        ...['4/1/1', '9/1/1', '9/2/1', '9/3/1', '9/4/1'].map((room, index) => ({
          about: 'mannequin',
          room,
          beat: [3, 0, 1, 2, 4][index],
          seq: 7 + index,
        })),
      ],
    );
  });

  it('leaves every other as it was, after its quarry or after nobody', async () => {
    const world = woken(
      { home: '9/1/1', loose: true },
      { home: '9/2/1', quarry: '4/2/2' },
      { home: '9/3/1', state: 'homing', quarry: '9/3/1' },
      { home: '9/4/1', state: 'lit' },
    );
    world.restart();
    assert.equal(await welcomed(world), 3);
    world.elapse(24);
    const settled = world
      .entries()
      .filter((entry) => entry.about === 'mannequin' && entry.beat !== null);
    assert.deepEqual(
      settled.map((entry) => entry.about === 'mannequin' && entry.room),
      ['9/3/1'],
    );
  });
});
