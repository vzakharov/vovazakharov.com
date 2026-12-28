import { pick } from '@/kernel/shared/lib/collections';

import { COLUMNS, SPIKE_SPEED, TICK, TOP_SPEED } from '../config/settings';
import { brainAfter, changesOn } from './brain';
import { sure } from './chance';
import type { Frame } from './frame';
import type { Gate, Race, Rider, Run, Who } from './race-state';
import { gather, heightOf, meetSpikes, newRider, ride } from './riding';
import { raceRolls } from './rolls';
import { changeLane } from './steering';
import {
  down,
  gatesAfter,
  leaving,
  runOf,
  spotOfRider,
  START,
  thickest,
} from './track';
import { crowdAnew, fade, flow } from './traffic';
import { endsSentence } from './words';

const runAfter = (place: number): Run => ({
  stretch: brainAfter(place),
  gates: gatesAfter(place),
  said: null,
});

/** A race by its number, a decimal one of any length. The same number and the same moves give the same race. */
export function newRace(frame: Frame, number: string, traffic = 1): Race {
  const wire = { source: 0, target: 0, strands: 1, untaught: 1 };
  const race: Race = {
    rolled: raceRolls(number),
    phase: 'ready',
    view: frame,
    owed: 0,
    traffic,
    runs: [runAfter(sure(START[0]).place)],
    newest: 0,
    wordWires: new Map(),
    rings: new Map(),
    you: newRider('you', wire),
    friend: newRider('friend', wire),
    spikes: [],
    filled: 0,
    steering: { aim: null, picked: null, held: 0, throttle: 0 },
    lessons: { you: 0, friend: 0 },
    changes: { added: 0, removed: 0 },
    sky: '',
    news: null,
    ridden: 0,
  };
  race.you.wire = thickest(leaving(race, 0, 0));
  race.friend.wire = sure(leaving(race, 0, 0).at(-1));
  crowdAnew(race);
  return race;
}

/** Sets a race up as a picture of itself: both racers on their way, spikes all around. */
export function setMidway(race: Race) {
  const bring = (rider: Rider, column: number, along: number) => {
    while (rider.column < column) {
      const wires = leaving(race, rider.column + 1, rider.wire.target);
      rider.column += 1;
      rider.wire = rider.who === 'you' ? thickest(wires) : sure(wires[0]);
    }
    rider.along = along;
  };
  bring(race.you, 6, 0.46);
  bring(race.friend, 5, 0.85);
  crowdAnew(race);
}

/** Sets how many times normal the traffic is. Before the race it changes at once, and during it as new spikes come. */
export function setTraffic(race: Race, traffic: number) {
  race.traffic = traffic;
  if (race.phase === 'ready') crowdAnew(race);
}

/**
 * A racer reaches a word. The first one there puts it in the sky and starts the
 * next run, which anyone later joins. Returns the gate it goes on from, or null
 * if the sentence has ended.
 */
function finish(race: Race, rider: Rider): number | null {
  const { runs, newest } = race;
  const run = runOf(rider.column);
  const { gates } = sure(runs[run]);
  const { who, wire } = rider;
  const { target } = wire;
  const gate = sure(gates[target]);
  return run === newest
    ? sayWord(race, who, gate, target)
    : joinNewest(race, rider, gate);
}

/** Puts the word of `gate` in the sky, teaches it to the brain, and lays out the run after it unless it ends the sentence. */
function sayWord(
  race: Race,
  who: Who,
  gate: Gate,
  target: number,
): number | null {
  const { runs, newest, lessons, filled } = race;
  const { word, place } = gate;
  const over = endsSentence(gate);
  sure(runs[newest]).said = target;
  lessons[who] += 1;
  const following = newest + 1;
  race.newest = following;
  race.sky += word;
  race.news = { kind: over ? 'ended' : 'said', who, word };
  if (over) {
    race.phase = 'over';
    return null;
  }
  const next = runAfter(place);
  runs.push(next);
  race.changes = changesOn(next.stretch);
  // Its wires were not known until now, so nothing rides them yet.
  race.filled = Math.min(filled, following * COLUMNS - 1);
  return target;
}

/** Moves a late racer to where the newest run starts, and returns the gate it starts from. */
function joinNewest(race: Race, rider: Rider, gate: Gate): number {
  const { runs, newest } = race;
  const { who } = rider;
  race.news = { kind: 'late', who, ...pick(gate, 'word') };
  const latest = sure(runs[newest - 1]);
  const said = sure(latest.said);
  rider.slide = down(race, gate) - down(race, sure(latest.gates[said]));
  rider.column = newest * COLUMNS - 1;
  rider.trail = [];
  return said;
}

/** How fast you ride: 1.4 times faster when hurrying, and when holding back a little slower than the spikes ahead. */
const YOUR_SPEEDS = { [-1]: SPIKE_SPEED - 0.06, 0: 1, 1: 1.4 };
const FRIENDS_SPEED = 0.92;

/** How many of its last places a racer trails behind it. */
const TRAIL = 22;

/** Where a racer now is, for its trail and the fog. */
const spotNow = (race: Race, rider: Rider) =>
  spotOfRider(race, rider, rider.along);

const isOver = ({ phase }: Race): boolean => phase === 'over';

function tick(race: Race) {
  const { you, friend, steering } = race;
  changeLane(race);
  gather(you, TOP_SPEED * YOUR_SPEEDS[steering.throttle]);
  gather(friend, TOP_SPEED * FRIENDS_SPEED);

  const [before] = spotNow(race, you);
  const from = you.column;
  for (const rider of [you, friend]) {
    ride(race, rider, () => finish(race, rider));
    if (isOver(race)) return;
  }
  // Moved to a later run, you haven't ridden there, so the fog stays put.
  if (Math.abs(you.column - from) <= 1) {
    race.ridden += spotNow(race, you)[0] - before;
  }

  flow(race);
  meetSpikes(race, you);
  meetSpikes(race, friend);
  fade(race);
  for (const rider of [you, friend]) {
    const [x, y] = spotNow(race, rider);
    rider.trail.push([x, y - heightOf(rider)]);
    if (rider.trail.length > TRAIL) rider.trail.shift();
  }
}

/** Moves the whole race on by `seconds`, in as many whole ticks as have passed. */
export function advance(race: Race, seconds: number) {
  race.owed += seconds;
  while (race.owed >= TICK && race.phase === 'on') {
    race.owed -= TICK;
    tick(race);
  }
}
