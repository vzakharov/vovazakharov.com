import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ARCADE_KEY,
  type Coin,
  type Location,
  MOST_AT_ONCE,
  type Pressed,
  type Seated,
  seatedSchema,
} from '@/cube/shared/backend-protocol';

import { Rooms } from './rooms';
import { MOST_KEPT, Seats } from './seats';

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

/** Follows a play by keeping all it is told of it. */
function following({ seed }: Coin) {
  const heard: Pressed[] = [];
  let isDropped = false;
  return {
    seed,
    heard,
    isDropped: () => isDropped,
    press: (pressed: Pressed): void => {
      heard.push(pressed);
    },
    drop: (): void => {
      isDropped = true;
    },
  };
}

const anew = () => new Seats(new Rooms(), following);

type Sat = ReturnType<typeof anew>;

/** Somebody who stands nowhere, and all they are told of machines. */
function outside(seats: Sat, id: string) {
  const events: Seated[] = [];
  const body = seats.join(id, (event) => {
    if ('seat' in event) events.push(seatedSchema.parse(event));
  });
  return { ...body, told: () => events.splice(0) };
}

/** Somebody in `room` who watches it and `NEXT`, and all they were told of machines since last asked. */
function join(seats: Sat, id: string, room = ROOM) {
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

/** Somebody who has played as long as a play is kept, and somebody who watched it. */
function longPlayed() {
  const seats = anew();
  const [first, second] = [join(seats, 'first'), join(seats, 'second')];
  first.sit({ seat: 'take', machine: MACHINE });
  first.sit({ seat: 'coin', ...COIN });
  for (const some of FULL) first.sit({ seat: 'press', ...some });
  second.told();
  return { seats, first, second };
}

/** The presses among `events`. */
const pressesOf = (events: Seated[]) =>
  events.filter((event): event is Seated & Pressed => event.seat === 'press');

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
      first.sit({ seat: 'coin', ...COIN });
      const followed = first.playing()?.followed;
      second.told();
      go(first);
      assert.equal(followed?.isDropped(), true);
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
      [first, second].map((each) => {
        const { machine, coin, followed } = each.playing() ?? {};
        return { machine, coin, heard: followed?.heard };
      }),
      [0, 1].map((seed) => ({
        machine: ARCADE_KEY,
        coin: { ...COIN, seed },
        heard: [{ presses: [33], until: 6 }],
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
    assert.equal(second.playing()?.coin.seed, COIN.seed);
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
    const parts = pressesOf(join(seats, 'late').told());
    assert.deepEqual(
      parts.flatMap(({ presses: some }) => some),
      [...presses, ...presses],
    );
    assert.deepEqual(
      parts.map(({ until }) => until),
      [0, 0, 9000],
    );
  });

  it('tells whoever comes later of all a play is kept with, and past that of its player alone', () => {
    const { seats, first, second } = longPlayed();
    const told = pressesOf(join(seats, 'late').told());
    assert.equal(told.flatMap(({ presses }) => presses).length, MOST_KEPT);
    const more = { presses: [32], until: 200 };
    first.sit({ seat: 'press', ...more });
    const machine = MACHINE;
    assert.deepEqual(second.told(), [{ seat: 'press', machine, ...more }]);
    assert.deepEqual(join(seats, 'later').told(), [{ seat: 'taken', machine }]);
  });

  it('has a play followed however long it is, from its coin to the next', () => {
    const { first } = longPlayed();
    const followed = first.playing()?.followed;
    assert.ok(followed !== undefined);
    const more = { presses: [32], until: 60 * 60 * 60 * 30 };
    first.sit({ seat: 'press', ...more });
    assert.deepEqual(followed.heard, [...FULL, more]);
    first.sit({ seat: 'coin', ...COIN, seed: 8 });
    assert.ok(followed.isDropped());
    const next = first.playing()?.followed;
    assert.equal(next?.seed, 8);
    first.sit({ seat: 'leave' });
    assert.ok(next.isDropped());
  });

  it('keeps no play that runs backwards', () => {
    const { first, second } = longPlayed();
    const followed = first.playing()?.followed;
    first.sit({ seat: 'press', presses: [], until: 89 });
    assert.equal(followed?.isDropped(), true);
    assert.equal(first.playing(), null);
    assert.deepEqual(second.told(), [{ seat: 'taken', machine: MACHINE }]);
    first.sit({ seat: 'press', presses: [], until: 95 });
    assert.deepEqual(second.told(), []);
  });
});
