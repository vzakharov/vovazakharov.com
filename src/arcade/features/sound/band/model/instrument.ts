import { pick } from '@/kernel/shared/lib/collections';

import type { Rolls } from '@/arcade/shared/rolls';

import {
  type Chip,
  DUTIES,
  type Pitched,
  type Row,
  type Singing,
  type Track,
  type Wave,
  type Waved,
} from '../../board';

/** How a part's notes begin, hold and end. Times are in frames, volumes from 0 to 15. */
export type Instrument = Waved & {
  attackFrames: number;
  peakVolume: number;
  /** What it falls to while it is held, and by how much a frame. */
  heldVolume: number;
  fallPerFrame: number;
  release: number;
  /** A frame each, the last one holding. */
  colours: readonly number[];
  /** Semitones off the note in its first frames. */
  scoop: readonly number[];
  /** None where `depth`, in semitones, is 0. */
  vibrato: { after: number; depth: number; every: number };
  /** How long each tone of a chord has, when one channel sounds them all by turns. */
  spins: number;
};

/** From 0 to 1. */
export type Loud = { loudShare: number };

/** What an instrument sounds for as long as it is asked to. */
export type Voicing = Pitched & {
  /** Semitones over it that it goes round, as a chord. */
  also: readonly number[];
  /** Goes `depth` semitones up and down so many times, in place of the instrument's own vibrato. */
  wail?: { depth: number; rounds: number };
};

/** For so many of the chip's frames. */
export type Framed = { chipFrames: number };

export type Asked = Loud & Voicing & Framed;

function coloursOf(wave: Wave, rolls: Rolls): number[] {
  if (wave.shape === 'bell') {
    const struck = 1 + 3.5 * rolls.share('struck');
    const rests = 0.3 + 1.2 * rolls.share('rests');
    const dies = rolls.whole('dies', 3, 24);
    return Array.from(
      { length: 48 },
      (_, n) => rests + (struck - rests) * Math.exp(-n / dies),
    );
  }
  const held = rolls.among('duty', DUTIES);
  const first = rolls.happens('two duties', 0.4)
    ? rolls.among('first duty', DUTIES)
    : held;
  const until = rolls.whole('first until', 1, 4);
  return [...Array.from({ length: until }, () => first), held];
}

/** An instrument for a tune's `part`, by dice. */
export function instrumentOf(
  chip: Chip,
  part: Singing,
  rolls: Rolls,
): Instrument {
  const plucked = rolls.happens(
    'plucked',
    part === 'lead' ? 0.3 : part === 'bass' ? 0.5 : 0.65,
  );
  const wave = chip.waves[part];
  return {
    wave,
    attackFrames: plucked ? 0 : rolls.among('attack', [0, 0, 1, 2]),
    peakVolume: part === 'lead' ? 15 : rolls.whole('peak', 12, 15),
    heldVolume: plucked ? 0 : rolls.whole('holds', 6, 11),
    fallPerFrame: plucked
      ? 0.35 + 0.7 * rolls.share('falls')
      : 0.4 + 1.2 * rolls.share('falls'),
    release: part === 'bass' ? 1 : rolls.whole('release', 1, 5),
    colours: coloursOf(wave, rolls),
    scoop:
      part === 'lead'
        ? rolls.weighed<readonly number[]>('scoop', [
            [[], 6],
            [[12], 1],
            [[-1], 1],
            [[-2, -1], 1],
          ])
        : [],
    vibrato: {
      after: rolls.whole('vibrato after', 8, 16),
      depth:
        part === 'lead' && rolls.happens('vibrato', 0.7)
          ? 0.12 + 0.25 * rolls.share('depth')
          : 0,
      every: rolls.whole('vibrato every', 7, 11),
    },
    spins: rolls.among(
      'spins',
      chip.board === 'beeper' ? [2, 3] : [1, 2, 2, 3],
    ),
  };
}

/** What `instrument` writes to its channel for a note, its release after the note's frames. */
export function played(
  {
    wave,
    attackFrames,
    peakVolume,
    heldVolume: held,
    fallPerFrame,
    release,
    colours,
    scoop,
    vibrato: own,
    spins,
  }: Instrument,
  { semitone, chipFrames: frames, also, loudShare, wail }: Asked,
): Track {
  const vibrato =
    wail === undefined
      ? own
      : { ...pick(wail, 'depth'), after: 0, every: frames / wail.rounds };
  // What wails has to last as long as it goes up and down.
  const holds = wail === undefined ? held : 11;
  const tones = [0, ...also];
  const heldAt = (n: number): number =>
    n < attackFrames
      ? (peakVolume * (n + 1)) / (attackFrames + 1)
      : Math.max(holds, peakVolume - fallPerFrame * (n - attackFrames));
  const last = heldAt(frames - 1);
  const rows = Array.from({ length: frames + release }, (_, n): Row => {
    const volume =
      n < frames
        ? heldAt(n)
        : (last * (release - (n - frames))) / (release + 1);
    const shakes =
      n < vibrato.after
        ? 0
        : vibrato.depth *
          Math.sin((2 * Math.PI * (n - vibrato.after)) / vibrato.every);
    const tone = tones[Math.floor(n / spins) % tones.length] ?? 0;
    return {
      semitone: semitone + tone + (scoop[n] ?? 0) + shakes,
      volumeStep: volume * loudShare,
      timbre: colours[Math.min(n, colours.length - 1)] ?? 0.5,
    };
  });
  return { wave, rows };
}
