import type { Ranged } from '@/kernel/shared/typings';

/** Seconds each thing it does takes, wherever it does it. */
export const DEED_TAKES = {
  /** On whatever in a room has no face: it puts itself on that, and holds forth as that until it slips off. */
  wear: 62,
  /** Up at the height of somebody's head, hollow side to whoever comes in, to be walked into and looked out of. */
  offer: 58,
  /** Its hairs, one by one. */
  count: 42,
  /** Up before a mirror, talking to whoever that is. */
  mirror: 42,
} as const;

/** What it does where it stands. */
export type Pursuit = keyof typeof DEED_TAKES;

/** Something it does, `from` when `to` when in seconds since dusk. */
export type Deed = Ranged & {
  does: Pursuit;
  /** Which of all its deeds of the night it is. */
  inNight: number;
};

/** The seconds into putting itself on a thing at which each part of that begins, or is over. */
export const WEARS = {
  /** It looks the thing up and down and asks it, and nobody answers. */
  asks: 3.2,
  granted: 7.4,
  turns: { from: 8.6, to: 10.4 },
  /** On its legs, drawn out long, up to where a face would be, and back against that. */
  rises: { from: 10.6, to: 13.2 },
  leans: { from: 13.2, to: 14.2 },
  /** Its legs pulled up after it. */
  tucks: { from: 14.8, to: 16.2 },
  opens: 17,
  holds: [23, 30],
  /** One half of its glasses comes down, and a little later all of it. */
  droops: 37,
  slips: 38.4,
  slides: { from: 42.4, to: 44.2 },
  /** Its hairs are still up there, and come down one by one, `apart` seconds. */
  sheds: { from: 46, apart: 0.42 },
  gets_up: { from: 51, to: 53.4 },
  /** The one that is always late was not in time to go up at all. */
  rejoins: 54.6,
};

/** The same of offering itself. */
export const OFFERS = {
  turns: { from: 2, to: 4.4 },
  rises: { from: 5, to: 8.5 },
  invites: [9.5, 15, 21],
  pleads: 29,
  gives_up: 43,
  sinks: { from: 46, to: 49.5 },
  turns_back: { from: 50.5, to: 53 },
};

/** The same of counting its hairs: from the first, `apart` seconds, until one is missing. */
export const COUNTS = {
  from: 3,
  apart: 1.35,
  wonders: 18.6,
  /** The straight one was a while behind, and has missed it. */
  rejoins: 24,
  last: 28,
  adds_up: 31.5,
};

/** The same of talking to a mirror. */
export const MIRRORS = {
  rises: { from: 1.5, to: 5 },
  greets: 6,
  asks: 11,
  sees: 17.5,
  promises: 25,
  sinks: { from: 33, to: 36.5 },
};
