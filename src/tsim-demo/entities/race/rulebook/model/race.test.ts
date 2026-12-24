import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  COLUMNS,
  LAYERS,
  LIVE_AHEAD,
  LONGEST_WAIT,
  NEURONS,
  TICK,
} from '../config/settings';
import { play } from './bot';
import { brainAfter, changesOn } from './brain';
import { sure } from './chance';
import { type Frame, frameOf } from './frame';
import { advance, newRace } from './race';
import type { Race } from './race-state';
import { jump, ride } from './riding';
import { steer, wireAhead } from './steering';
import { goneFrom, leaving, wiresFrom } from './track';
import { fill, kindAt, land, ringAt } from './traffic';
import { endsSentence, exitsAfter, FIRST_WORD } from './words';

const DESK = frameOf(1280, 800, 150, 560);
const PHONE = frameOf(750, 342, 60, 220);

/** A race that has begun. */
function begun(frame: Frame, number: string, traffic = 1): Race {
  const race = newRace(frame, number, traffic);
  race.phase = 'on';
  return race;
}

/** Plays a race with a bot until it ends, or `most` ticks are over. */
function played(number: string, traffic = 1, most = 60_000): Race {
  const race = begun(DESK, number, traffic);
  for (let i = 0; i < most && race.phase === 'on'; i += 1) {
    play(race, 'busiest');
    advance(race, TICK);
  }
  return race;
}

/** The spikes the game's neurons of a layer send when all of them fire, each standing for a real one that sends `real`. */
function sentBy(real: number): number {
  const race = begun(DESK, '21');
  const column = 2;
  race.spikes = [];
  sure(race.runs[0]).stretch.sends[column - 1] = Array.from(
    { length: NEURONS },
    () => real,
  );
  for (let i = 0; i < NEURONS; i += 1) fill(race, column, i, 1);
  return race.spikes.length;
}

/** Plays until somebody has said a word. */
function oneWordLater(number: string): Race {
  const race = begun(DESK, number);
  while (race.runs.length === 1) {
    play(race, 'busiest');
    advance(race, TICK);
  }
  return race;
}

/** Every word a race can come to that another one follows. */
function placesWithWordsAfter(): Set<number> {
  const seen = new Set<number>();
  const todo = [FIRST_WORD];
  for (let place = todo.pop(); place !== undefined; place = todo.pop()) {
    if (seen.has(place)) continue;
    seen.add(place);
    for (const exit of exitsAfter(place)) {
      if (!endsSentence(exit)) todo.push(exit.place);
    }
  }
  return seen;
}

/** All of a race that has to be the same for everyone in it. */
const shared = ({ spikes, rings, you, friend, sky, runs }: Race) => ({
  spikes: spikes.map(({ caughtBy, wire, ...spike }) => ({
    ...spike,
    ...wire,
    caughtBy: caughtBy?.who,
  })),
  rings,
  riders: [you, friend].map(
    ({ column, wire, along, offMiddle, hurt, leap }) => ({
      column,
      wire,
      along,
      offMiddle,
      hurt,
      leap,
    }),
  ),
  sky,
  runs,
});

/**
 * Runs a race for 60 seconds with the same moves at the same ticks, drawing a
 * frame every `perFrame` ticks, which may be a fraction.
 */
function watched(frame: Frame, number: string, perFrame: number): Race {
  const race = begun(frame, number);
  const last = 60 / TICK;
  let ticks = 0;
  for (let at = 0; at < last; at += perFrame) {
    // Moves are made at whole ticks, whatever the screen's own pace.
    while (ticks < Math.min(last, at + perFrame) && race.phase === 'on') {
      if (ticks % 90 === 0) jump(race.you);
      if (ticks % 400 === 0) steer(race, ticks % 800 === 0 ? 1 : -1);
      const step = Math.min(1, at + perFrame - ticks);
      advance(race, step * TICK);
      ticks += step;
    }
  }
  return race;
}

describe('a race', () => {
  it('is the same for everyone who knows its number and the moves made in it', () => {
    const onDesk = watched(DESK, '1234567890123', 4);
    const onPhone = watched(PHONE, '1234567890123', 0.5);
    assert.ok(onDesk.spikes.length > 100);
    assert.ok(onDesk.lessons.you + onDesk.lessons.friend > 0);
    assert.deepEqual(shared(onPhone), shared(onDesk));
  });

  it('is another one under another number', () => {
    assert.notDeepEqual(
      shared(watched(DESK, '1', 1)).spikes,
      shared(watched(DESK, '2', 1)).spikes,
    );
  });

  it('ends once somebody ends the sentence', () => {
    const race = played('5');
    assert.equal(race.phase, 'over');
    assert.equal(race.news?.kind, 'ended');
    assert.match(race.sky, /[!.?]$|\n$/);
  });

  it('never jams, however heavy the traffic', () => {
    for (const traffic of [1, 2, 3]) {
      const race = begun(DESK, '8', traffic);
      let longest = 0;
      for (let i = 0; i < 60 / TICK && race.phase === 'on'; i += 1) {
        play(race, 'any');
        advance(race, TICK);
        longest = Math.max(longest, race.you.waited, race.friend.waited);
      }
      assert.ok(
        longest <= LONGEST_WAIT + TICK,
        `waited for ${String(longest)} s`,
      );
    }
  });

  it('teaches the brain each word somebody says, and starts from it anew', () => {
    const race = oneWordLater('3');
    const [first, second] = race.runs;
    const said = sure(sure(first).gates[sure(sure(first).said)]);
    assert.equal(race.sky, said.word);
    assert.equal(race.lessons.you + race.lessons.friend, 1);
    assert.deepEqual(sure(second).stretch, brainAfter(said.place));
    assert.deepEqual(race.changes, changesOn(sure(second).stretch));
  });

  it('puts spikes on the wires of a run as soon as its first word is said', () => {
    const race = oneWordLater('3');
    advance(race, TICK);
    assert.ok(race.spikes.some(({ column }) => column > COLUMNS));
  });
});

describe('steering', () => {
  it('takes you down the wire you picked', () => {
    const race = begun(DESK, '11');
    steer(race, 1);
    const picked = wireAhead(race);
    const { you } = race;
    const from = you.column;
    while (you.column === from) advance(race, TICK);
    assert.equal(you.wire, picked);
  });
});

describe('waiting', () => {
  it('lets you go from a neuron no spike reaches, and leaves its charge alone', () => {
    const race = begun(DESK, '11');
    const { you } = race;
    while (you.column < 3 || you.waited === 0) advance(race, TICK);
    const ring = ringAt(race, you.column + 1, you.wire.target);
    ring.fullness = 0;
    const firedBefore = ring.fired;
    const from = you.column;
    let waited = 0;
    // Riding alone moves no spike, so nothing but time is on the racer's side.
    while (you.column === from) {
      ({ waited } = you);
      ride(race, you, () => null);
    }
    assert.ok(Math.abs(waited - LONGEST_WAIT) <= TICK * 2);
    assert.deepEqual([ring.fullness, ring.fired], [0, firedBefore]);
  });
});

describe('spikes', () => {
  it('fill a ring if they are white and empty it if they are black', () => {
    const race = begun(DESK, '21');
    for (const spike of race.spikes) {
      const { column, wire, kind } = spike;
      if (column >= LIVE_AHEAD) continue;
      const ring = ringAt(race, column + 1, wire.target);
      ring.fullness = 0.01;
      ring.silent = 0;
      const before = { ...ring };
      land(race, { ...spike });
      if (kind > 0) assert.ok(ring.fullness > before.fullness);
      else
        assert.ok(
          ring.fullness < before.fullness && ring.fired === before.fired,
        );
    }
    assert.ok(race.spikes.some(({ kind }) => kind < 0));
  });

  it('are all of one kind on every wire out of a neuron', () => {
    const race = played('4', 2, 4000);
    for (const { column, wire, kind } of race.spikes) {
      assert.equal(kind, kindAt(race, column, wire.source));
    }
  });
});

describe('a neuron that sends more in the real net', () => {
  it('sends longer trains, black or white', () => {
    assert.ok(sentBy(16) > sentBy(4));
    assert.ok(sentBy(45) > sentBy(16));
    assert.equal(sentBy(-16), sentBy(16));
  });
});

describe('the brain', () => {
  const taught = Array.from(placesWithWordsAfter(), (place) => ({
    place,
    ...brainAfter(place),
  }));

  it('has two ways out of every neuron, and one into it, on every run', () => {
    for (const { place, wiring, gone } of taught) {
      assert.equal(wiring.length, LAYERS - 1);
      for (const [layer, wires] of wiring.entries()) {
        for (let i = 0; i < NEURONS; i += 1) {
          const where = `after ${String(place)}, layer ${String(layer + 1)}, neuron ${String(i)}`;
          assert.ok(wires.filter((w) => w.source === i).length > 1, where);
          assert.ok(
            wires.some((w) => w.target === i),
            where,
          );
        }
        for (const { strands, untaught } of [...wires, ...sure(gone[layer])]) {
          assert.ok(strands <= 5 && untaught <= 5 && strands + untaught > 0);
        }
      }
    }
  });

  it('has a kind and a number of spikes for every neuron', () => {
    for (const { sends } of taught) {
      assert.equal(sends.length, LAYERS);
      for (const layer of sends) {
        assert.equal(layer.length, NEURONS);
        assert.ok(layer.every((n) => Number.isInteger(n) && Math.abs(n) <= 45));
      }
    }
  });

  it('starts every race untaught', () => {
    const untaught = changesOn(brainAfter(FIRST_WORD));
    assert.deepEqual(untaught, { added: 0, removed: 0 });
    const race = begun(DESK, '1');
    for (let column = 0; column <= LAYERS; column += 1) {
      assert.deepEqual(goneFrom(race, column), []);
      assert.ok(leaving(race, column, 0).length > 0);
      assert.ok(wiresFrom(race, column).every((w) => w.strands === w.untaught));
    }
  });
});

describe('the words', () => {
  it('lead on from each to the next until the sentence ends', () => {
    const places = placesWithWordsAfter();
    for (const place of places) {
      const exits = exitsAfter(place);
      assert.ok(exits.length > 0);
      for (const { chance } of exits) assert.ok(chance > 0 && chance <= 100);
    }
    assert.ok(places.size > 10);
  });
});
