import type { Ranged, Stamped } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Tuned } from '@/sound/shared/speech';

import type { Awaited, Round, WithAwaited } from '../../night';
import { besides, type Fidget, HOLDS_STILL, type Wait } from '../../temper';
import { spokenBy } from '../../voice';
import { isAddressed } from '../config/called';
import type { Occasion } from '../config/phrases';
import { type Wording, wording } from './wording';

/** Something she says `at` a second of the night. */
export type Saying = Tuned & Stamped;

/** Whatever there is to draw in a wait of a night, one number after another. */
const draws = rollWith(
  roll.over(
    roll.key({ night: roll.int, wait: roll.int, draw: roll.int }),
    roll.uniform(0, 1),
  ),
  (path) => pathHash('0')(`cube/creatures/karen/talk/${path}`),
);

/** The next of those each time it is asked. */
function drawing({ night, waitNth: wait }: Wait): () => number {
  let draw = 0;
  return () => {
    draw += 1;
    return draws.at({ night, wait, draw });
  };
}

/** How likely she is to say something as she begins to wait, with something else she does, right before a kick, after one, and where she waits for no time at all. */
const GREETS = 0.6;
const REMARKS = 0.75;
const WARNS = 0.7;
const TICKS_OFF = 0.6;
const PASSES = 0.5;

/** How likely what is no question ends like one even so. */
const ASKS_ANYWAY = 0.35;

/** Seconds a wait takes at least for her to go on about it. */
const LONG = 6;

/** Seconds of silence there are from one thing she says to the next at the least, and the least and most she means to keep. */
const SILENT = 1.8;
const KEEPS_MUM = [2.4, 7] as const;

/** How much more of that she keeps as she begins to wait, and as she is done with it. */
const MUM_AT_FIRST = 1.25;
const MUM_AT_LAST = 0.6;

/** Seconds later she tries again to say what something else was to be heard over. */
const TRIES_EVERY = 0.5;

/** How long before her own tut, huff or thud she is silent, and from it on. */
const HUSHED = [0.15, 0.6] as const;

/** Seconds from a warning to her standing stock still, from the end of a kick to what she says of it, and into a fidget to what goes with that. */
const BEFORE_STILL = 0.25;
const AFTER_KICK = 0.15;
const INTO_FIDGET = 0.35;

const isOver = (one: Ranged, other: Ranged): boolean =>
  one.from < other.to && other.from < one.to;

/** When she makes some other noise than a step, and says nothing. */
const noisesIn = (round: Round): Ranged[] =>
  round.flatMap(({ does, from, to, cries }): Ranged[] =>
    does === 'kick'
      ? [{ from, to }]
      : cries
          .filter(([cue]) => cue !== 'slap' && cue !== 'squeak')
          .map(([, at]) => ({ from: at - HUSHED[0], to: at + HUSHED[1] })),
  );

const lastsFor = (words: Tuned): number => spokenBy(words).lips.seconds;

/** A room with nothing said in it yet, `says` being whether there was the silence for it: whole by then, and from when on. */
function silentRoom(round: Round) {
  const noises = noisesIn(round);
  const said: Array<Saying & Ranged> = [];
  return {
    said,
    says: (words: Tuned, { from, to: by }: Ranged): boolean => {
      const to = from + lastsFor(words);
      const around = { from: from - SILENT, to: to + SILENT };
      const isHeard =
        to <= by &&
        !noises.some((noise) => isOver(noise, { from, to })) &&
        !said.some((other) => isOver(other, around));
      if (isHeard) said.push({ ...words, at: from, from, to });
      return isHeard;
    },
  };
}

/** What she goes on about for as long as she waits. */
function goingOnAbout(awaits: Awaited): Occasion {
  if (isAddressed(awaits)) return 'nags';
  return awaits === 'dawn' ? 'wants_morning' : 'is_stood_up';
}

/** What she says of a wait there is no time to go on about. */
function inPassing(awaits: Awaited): Occasion {
  if (isAddressed(awaits)) return 'passes';
  return awaits === 'dawn' ? 'wants_morning' : 'looks_back';
}

/** What goes with something else she does, if anything. */
function alongWith(does: Fidget, awaits: Awaited): Occasion | null {
  if (does === 'back') return 'looks_back';
  return does === 'peer' && isAddressed(awaits) ? 'peers' : null;
}

/** A wait of hers and the kick it ends in, if it does: what there is to draw in it, and her words for an occasion. */
type Waited = WithAwaited & {
  wait: Wait;
  kick: Ranged | null;
  draw: () => number;
  words: (on: Occasion) => Tuned;
};

/** The same, as what is next to it in a room has it. */
function waitedIn(
  { wait, awaits }: WithAwaited & { wait: Wait },
  next: Round[number] | undefined,
  worded: Wording,
): Waited {
  const draw = drawing(wait);
  return {
    awaits,
    wait,
    kick: next?.does === 'kick' ? next : null,
    draw,
    words: (on) => {
      const text = worded(on, awaits, draw);
      const isAsked = draw() < ASKS_ANYWAY || text.endsWith('?');
      return { text, tune: isAsked ? 'rise' : 'creak' };
    },
  };
}

type Room = ReturnType<typeof silentRoom>;

/** What she says as long as she goes on about it, the silences shorter and shorter. */
function goesOn(
  { says }: Room,
  { awaits, draw, words }: Waited,
  { from, to }: Ranged,
): void {
  const mum = (): number => lerp(...KEEPS_MUM, draw());
  let saying = words(goingOnAbout(awaits));
  let at = from + mum();
  while (at < to) {
    if (says(saying, { from: at, to })) {
      const gone = (at - from) / (to - from);
      at += lastsFor(saying) + mum() * lerp(MUM_AT_FIRST, MUM_AT_LAST, gone);
      saying = words(goingOnAbout(awaits));
    } else {
      at += TRIES_EVERY;
    }
  }
}

/** All she says over a wait. */
function saidOver(room: Room, waited: Waited): void {
  const { awaits, wait, kick, draw, words } = waited;
  const { from, to: until } = wait;
  const to = kick === null ? until : until - HOLDS_STILL - BEFORE_STILL;
  const sometimes = (likely: number, on: Occasion, begins: number): void => {
    if (draw() < likely) room.says(words(on), { from: begins, to });
  };
  if (until - from < LONG) {
    sometimes(PASSES, inPassing(awaits), from + lerp(0.4, 1.2, draw()));
    return;
  }
  // What goes with something she does comes first, and the rest about it.
  if (kick !== null && draw() < WARNS) {
    const warning = words('warns');
    room.says(warning, { from: to - lastsFor(warning), to: until });
  }
  for (const { does, from: begins } of besides(wait)) {
    const on = alongWith(does, awaits);
    if (on !== null) sometimes(REMARKS, on, begins + INTO_FIDGET);
  }
  if (isAddressed(awaits)) {
    sometimes(GREETS, 'greets', from + lerp(0.6, 1.6, draw()));
  }
  goesOn(room, waited, { from, to });
}

/** All she says in a room, as she goes about it. */
function saidIn(round: Round): Saying[] {
  const worded = wording();
  const room = silentRoom(round);
  const over = round.at(-1)?.to ?? 0;
  for (const [nth, stretch] of round.entries()) {
    if (stretch.does !== 'wait') continue;
    const waited = waitedIn(stretch, round[nth + 1], worded);
    saidOver(room, waited);
    const { kick, draw, words } = waited;
    if (kick !== null && draw() < TICKS_OFF) {
      room.says(words('ticks_off'), { from: kick.to + AFTER_KICK, to: over });
    }
  }
  return room.said
    .toSorted((one, other) => one.at - other.at)
    .map(({ text, tune, at }) => ({ text, tune, at }));
}

const known = new WeakMap<Round, readonly Saying[]>();

/** All she says in a room, in order, found once. */
export function sayingsIn(round: Round): readonly Saying[] {
  const found = known.get(round) ?? saidIn(round);
  known.set(round, found);
  return found;
}
