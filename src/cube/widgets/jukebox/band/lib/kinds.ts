/** A place where a body rings, by what it adds to a sound there. */
export type Ringing = readonly [hz: number, gain: number, width: number];

/** What an instrument's body does to whatever sounds in it, and seconds to a thousandth of a note once it is let go of. */
type Bodied = { body: readonly Ringing[]; stops: number };

/** A tremble in pitch: how often a second, how far in cents, and seconds before it sets in. */
type Vibrato = readonly [hz: number, cents: number, after: number];

/** An instrument that sounds for as long as somebody blows, bows or squeezes it. */
export type Held = Bodied & {
  way: 'held';
  /** How loud its harmonics are, the first of them 1. */
  harmonics: (nth: number) => number;
  /** Seconds a note takes to speak. */
  speaks: number;
  vibrato: Vibrato;
  /** What is heard of the air: how loud, and how high. */
  breath: readonly [loud: number, hz: number];
  /** How far apart in cents those who play it together are. */
  players: readonly number[];
};

/** One of the ways a struck thing rings: its pitch over the lowest one's, how loud, and seconds to a thousandth of it. */
export type Partial = readonly [ratio: number, loud: number, rings: number];

/** An instrument that is hit and left to ring. */
export type Struck = Bodied & {
  way: 'struck';
  /** How it rings at `hertz`. */
  partials: (hertz: number) => readonly Partial[];
  /** The knock itself: how loud, how high, and how many seconds. */
  knock: readonly [loud: number, hz: number, seconds: number];
  /** A tremble in loudness: how often a second, and how deep. */
  trembles?: readonly [hz: number, deep: number];
  /** How hard it is driven, for what is heard through an amplifier. */
  drive?: number;
};

/** An amplifier that strings are heard through. */
export type Amp = {
  /** How many times over what it holds it is driven. */
  pushed: number;
  /** Hertz the box it plays from lets through. */
  box: readonly [from: number, to: number];
  /** What the finger on the string does to a note. */
  vibrato?: Vibrato;
};

/** An instrument with strings somebody plucks. */
export type Plucked = Bodied & {
  way: 'plucked';
  /** Hertz over which there is little in the pluck. */
  brightTo: number;
  /** Where along the string it is plucked, from 0 to 1. */
  pluckedAt: number;
  /** Seconds a string an octave under the middle one rings. */
  rings: number;
  /** How fast its brightness goes, from 0 to 0.5. */
  dulls: number;
  /** How far apart in cents the strings of one note are. */
  courses: readonly number[];
  amp?: Amp;
};

export type Voice = Held | Struck | Plucked;
