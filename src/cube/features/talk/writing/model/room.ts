import type { Heard } from '../../listening';
import { percentile, spaced } from '../../spectrum';

/** How loud a voice and a hiss are, in decibels over 1. */
export type Loudnesses = { voiced: number; hissed: number };

/** What a speaker's signs are told against: how far their own mouth goes, and how loud they are when loud. */
export type Room = Loudnesses & {
  /** The logarithms of their first resonance, shut and open, and of their second, back and front. */
  open: readonly [number, number];
  front: readonly [number, number];
  /** The middle of their pitch, in semitones. */
  midPitch: number;
};

/** Frames of voice, and of hiss, a room is learnt from: the last ones there were. */
const LEARNT = 1000;

/** Frames of voice between one look at them and the next. */
const EVERY = 10;

/** How much of its own voice the cube brings before a speaker's is known, in frames, and how many of theirs send one of those away. */
const BROUGHT = 60;
const SENDS = 4;

/** A voice this loud, its loudest being 1, and a hiss this loud and this far over the voice, are learnt from. */
const LEARNT_OVER = { voice: 0.05, hiss: 0.02, over: 0.3 } as const;

export const decibelsOf = (value: number): number =>
  20 * Math.log10(Math.max(value, 1e-4));

/** The newest `LEARNT` of the values put in it, `brought` standing in for them at first. */
function lately(brought: readonly number[] = []) {
  const own: number[] = [];
  let count = 0;
  return {
    values: (): number[] => [
      // One in so many stays, so that they stay as far apart as they were.
      ...brought.filter((_, i) => (i * 37) % brought.length >= count / SENDS),
      ...own,
    ],
    add: (value: number): void => {
      own[count % LEARNT] = value;
      count += 1;
    },
  };
}

/** From how low to how high nearly all of `values` lie, as logarithms. */
const rangeOf = (values: readonly number[]) =>
  [
    Math.log(percentile(values, 0.08)),
    Math.log(percentile(values, 0.94)),
  ] as const;

const percentileOr = (
  values: readonly number[],
  share: number,
  none: number,
): number => (values.length === 0 ? none : percentile(values, share));

/** Learns the room of whoever speaks as they do, from the cube's own on. */
export function learning(): (frame: Heard) => Room {
  const f1 = lately(spaced(265, 720, BROUGHT));
  const f2 = lately(spaced(800, 2350, BROUGHT));
  const voices = lately();
  const hisses = lately();
  const pitches = lately();
  let since = 0;
  const looked = (): Room => {
    return {
      open: rangeOf(f1.values()),
      front: rangeOf(f2.values()),
      voiced: decibelsOf(percentileOr(voices.values(), 0.9, 1)),
      hissed: decibelsOf(percentileOr(hisses.values(), 0.8, 0.3)),
      midPitch: percentileOr(pitches.values(), 0.4, 0),
    };
  };
  let room = looked();
  return (frame) => {
    const { f1: first, f2: second, voicing, hiss, semitones } = frame;
    const isVoiced = voicing > LEARNT_OVER.voice;
    const isHissing =
      hiss > LEARNT_OVER.hiss && hiss > voicing * LEARNT_OVER.over;
    if (isVoiced) {
      f1.add(first);
      f2.add(second);
      voices.add(voicing);
      pitches.add(semitones);
    }
    if (isHissing) hisses.add(hiss);
    if (isVoiced || isHissing) {
      // The first of a voice is all there is to go by.
      if (since === 0 || pitches.values().length < EVERY) room = looked();
      since = (since + 1) % EVERY;
    }
    return room;
  };
}
