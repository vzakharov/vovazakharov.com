import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ARCADE_KEY,
  type Location,
  LONGEST_PLAY,
  MOST_AT_ONCE,
  MOST_KEPT,
  type Pressed,
  type Seated,
  seatedSchema,
} from '@/cube/shared/backend-protocol';

import { Rooms } from './rooms';
import { Seats } from './seats';

const ROOM = '10/3/4';
const NEXT = '10/4/4';
const MACHINE = `${ROOM}/2`;
const COIN = { seed: 7, text: 'hunt by shoot #7' };

/** As many presses as a play is kept with, told of in as few words as they may be. */
const FULL = Array.from(
  { length: MOST_KEPT / MOST_AT_ONCE },
  (): Pressed => ({
    presses: Array.from({ length: MOST_AT_ONCE }, () => 32),
    until: 90,
  }),
);

const at = (room: string): Location => ({
  room,
  u: 0.5,
  v: 0.5,
  eyeAbove: 0.3,
  scale: 1,
  yaw: 0,
});

/** Somebody who stands nowhere, and all they are told of machines. */
function outside(seats: Seats, id: string) {
  const events: Seated[] = [];
  const body = seats.join(id, (event) => {
    if ('seat' in event) events.push(seatedSchema.parse(event));
  });
  return { ...body, told: () => events.splice(0) };
}

/** Somebody in `room` who watches it and `NEXT`, and all they were told of machines since last asked. */
function join(seats: Seats, id: string, room = ROOM) {
  const body = outside(seats, id);
  const watch = [ROOM, NEXT];
  body.move({ pose: at(room), watch });
  return {
    ...body,
    stand: (where: string) => {
      body.move({ pose: at(where), watch });
    },
  };
}

const anew = (): Seats => new Seats(new Rooms());

describe('Seats', () => {
  it('gives a machine to whoever comes first, and refuses the second alone', () => {
    const seats = anew();
    const [first, second] = [join(seats, 'first'), join(seats, 'second')];
    const third = join(seats, 'third');
    first.sit({ seat: 'take', machine: MACHINE });
    assert.deepEqual(second.told(), [{ seat: 'taken', machine: MACHINE }]);
    third.told();
    second.sit({ seat: 'take', machine: MACHINE });
    assert.deepEqual(second.told(), [{ seat: 'refused', machine: MACHINE }]);
    assert.deepEqual([first.told(), third.told()], [[], []]);
    second.sit({ seat: 'coin', ...COIN });
    assert.equal(second.playing(), null);
    second.sit({ seat: 'take', machine: `${ROOM}/3` });
    assert.deepEqual(second.told(), []);
  });

  const goings = {
    'getting up': (one: ReturnType<typeof join>) => {
      one.sit({ seat: 'leave' });
    },
    'leaving the room': (one: ReturnType<typeof join>) => {
      one.stand(NEXT);
    },
    'going out on the island': (one: ReturnType<typeof join>) => {
      one.move({ pose: at(ROOM), ashore: true, watch: [] });
    },
    'losing their body': (one: ReturnType<typeof join>) => {
      one.leave();
    },
    'the end of their socket': (one: ReturnType<typeof join>) => {
      one.close();
    },
    'taking another machine': (one: ReturnType<typeof join>) => {
      one.sit({ seat: 'take', machine: `${ROOM}/3` });
    },
  };
  for (const [how, go] of Object.entries(goings)) {
    it(`lets go of it on ${how}`, () => {
      const seats = anew();
      const [first, second] = [join(seats, 'first'), join(seats, 'second')];
      first.sit({ seat: 'take', machine: MACHINE });
      second.told();
      go(first);
      assert.deepEqual(second.told()[0], { seat: 'free', machine: MACHINE });
      second.sit({ seat: 'take', machine: MACHINE });
      assert.deepEqual(
        second.told().filter(({ seat }) => seat === 'refused'),
        [],
      );
    });
  }

  it('refuses a machine of another room than the one they stand in', () => {
    const seats = anew();
    const one = join(seats, 'one', NEXT);
    one.sit({ seat: 'take', machine: MACHINE });
    assert.deepEqual(one.told(), [{ seat: 'refused', machine: MACHINE }]);
    const unplaced = outside(seats, 'nowhere');
    unplaced.sit({ seat: 'take', machine: MACHINE });
    assert.deepEqual(unplaced.told(), [{ seat: 'refused', machine: MACHINE }]);
  });

  it('gives each the arcade to themselves, and tells nobody of it', () => {
    const seats = anew();
    const [first, second] = [outside(seats, 'one'), outside(seats, 'two')];
    const inside = join(seats, 'inside');
    for (const [nth, each] of [first, second].entries()) {
      each.sit({ seat: 'take', machine: ARCADE_KEY });
      each.sit({ seat: 'coin', ...COIN, seed: nth });
      each.sit({ seat: 'press', presses: [33], until: 6 });
    }
    join(seats, 'late');
    assert.deepEqual(
      [first, second].map((each) => each.playing()),
      [0, 1].map((seed) => ({
        machine: ARCADE_KEY,
        play: { ...COIN, seed, presses: [33], until: 6 },
      })),
    );
    first.sit({ seat: 'leave' });
    assert.equal(first.playing(), null);
    for (const each of [first, second, inside]) {
      assert.deepEqual(each.told(), []);
    }
  });

  it('has nobody at the arcade and in a room at once', () => {
    const seats = anew();
    const one = join(seats, 'one');
    one.sit({ seat: 'take', machine: ARCADE_KEY });
    assert.deepEqual(one.told(), [{ seat: 'refused', machine: ARCADE_KEY }]);
    const other = outside(seats, 'other');
    other.sit({ seat: 'take', machine: ARCADE_KEY });
    other.sit({ seat: 'coin', ...COIN });
    // A death takes them out of the rooms, where they are not.
    other.leave();
    assert.notEqual(other.playing(), null);
    other.move({ pose: at(ROOM) });
    assert.equal(other.playing(), null);
  });

  it('gives each a machine to themselves where players do not meet', () => {
    const seats = anew();
    const machine = '6/1/1/0';
    const [first, second] = [
      join(seats, 'first', '6/1/1'),
      join(seats, 'second', '6/1/1'),
    ];
    const below = join(seats, 'below', '7/2/2');
    below.move({ pose: at('7/2/2'), watch: ['6/1/1', '7/2/2'] });
    first.sit({ seat: 'take', machine });
    second.sit({ seat: 'take', machine });
    second.sit({ seat: 'coin', ...COIN });
    assert.deepEqual([first.told(), second.told(), below.told()], [[], [], []]);
    assert.equal(first.playing(), null);
    assert.equal(second.playing()?.play.seed, COIN.seed);
  });

  it('relays the presses to whoever watches, and the whole play to who comes later', () => {
    const seats = anew();
    const [first, second] = [join(seats, 'first'), join(seats, 'second')];
    first.sit({ seat: 'take', machine: MACHINE });
    first.sit({ seat: 'coin', ...COIN });
    first.sit({ seat: 'press', presses: [33, 64], until: 6 });
    first.sit({ seat: 'press', presses: [], until: 12 });
    const machine = MACHINE;
    assert.deepEqual(second.told(), [
      { seat: 'taken', machine },
      { seat: 'coin', machine, ...COIN },
      { seat: 'press', machine, presses: [33, 64], until: 6 },
      { seat: 'press', machine, presses: [], until: 12 },
    ]);
    const late = join(seats, 'late');
    assert.deepEqual(late.told(), [
      { seat: 'coin', machine, ...COIN },
      { seat: 'press', machine, presses: [33, 64], until: 12 },
    ]);
    late.move({ pose: at('10/9/9'), watch: ['10/9/9'] });
    assert.deepEqual(late.told(), [{ seat: 'free', machine }]);
    first.sit({ seat: 'press', presses: [32], until: 20 });
    assert.deepEqual(late.told(), []);
    assert.deepEqual(first.told(), []);
  });

  it('tells of a long play in parts, none of them past its own presses', () => {
    const seats = anew();
    const first = join(seats, 'first');
    first.sit({ seat: 'take', machine: MACHINE });
    first.sit({ seat: 'coin', ...COIN });
    const presses = Array.from({ length: MOST_AT_ONCE }, (_, nth) => 32 + nth);
    first.sit({ seat: 'press', presses, until: 5000 });
    first.sit({ seat: 'press', presses, until: 9000 });
    const parts = join(seats, 'late')
      .told()
      .filter((event): event is Seated & Pressed => event.seat === 'press');
    assert.deepEqual(
      parts.flatMap(({ presses: some }) => some),
      [...presses, ...presses],
    );
    assert.deepEqual(
      parts.map(({ until }) => until),
      [0, 0, 9000],
    );
  });

  it('keeps a play to the last press and tick there is room for', () => {
    const one = join(anew(), 'one');
    one.sit({ seat: 'take', machine: MACHINE });
    one.sit({ seat: 'coin', ...COIN });
    for (const some of FULL) one.sit({ seat: 'press', ...some });
    one.sit({ seat: 'press', presses: [], until: LONGEST_PLAY - 1 });
    const kept = one.playing()?.play;
    assert.deepEqual(
      [kept?.presses.length, kept?.until],
      [MOST_KEPT, LONGEST_PLAY - 1],
    );
  });

  it('keeps no play longer than it has room for, nor one that runs backwards', () => {
    for (const last of [
      { presses: [32], until: 90 },
      { presses: [], until: 89 },
      { presses: [], until: LONGEST_PLAY },
    ]) {
      const seats = anew();
      const [first, second] = [join(seats, 'first'), join(seats, 'second')];
      first.sit({ seat: 'take', machine: MACHINE });
      first.sit({ seat: 'coin', ...COIN });
      for (const some of FULL) first.sit({ seat: 'press', ...some });
      second.told();
      first.sit({ seat: 'press', ...last });
      assert.equal(first.playing(), null);
      assert.deepEqual(second.told(), [{ seat: 'taken', machine: MACHINE }]);
      first.sit({ seat: 'press', presses: [], until: 95 });
      assert.deepEqual(second.told(), []);
    }
  });
});
