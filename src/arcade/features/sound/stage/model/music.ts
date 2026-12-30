import { pick } from '@/kernel/shared/lib/collections';

import type { Samples } from '@/sound/shared/signal';

import type { Rig } from '../../rig';
import type { Jingle } from '../../score';
import type { Note, Passage } from '../../tune';
import type { Deck, Sounding } from './deck';

/** Seconds ahead of its clock a deck is told what to sound, which a slow frame does not outlast. */
const AHEAD = 0.22;

/** Seconds from being asked for to the first note, so that none begins late. */
const SOON = 0.03;

/** Steps ahead of what is due that notes are made, one step's a frame, so that no frame has many to make. */
const READY = 24;

/** How many paces there are from easy to pressed, so that the same notes come back. */
const PACES = 8;

/** The share of its length a note is held for. */
const HELD = 0.94;

/** How a game stands, as far as its tune follows it. */
export type Following = {
  /** How stirred up it is, from 0 to 1: how many of the parts sound. */
  stirred: number;
  /** How much it presses, from 0 to 1: how fast they go. */
  hurried: number;
  /** Semitones the tune is up. */
  keyLift: number;
  /** The seconds until the game's next beat, and between two; null where it has none. */
  beat: { next: number; every: number } | null;
};

/** The one tune of a machine that is on, and what interrupts it. */
export type Music = {
  /** Plays on as far as a frame needs. */
  goOn: (following: Following) => void;
  /** Has these one after another in place of the tune, from `after` seconds on; the tune goes on behind them, or does not. */
  jingle: (
    these: readonly Jingle[],
    how: { goesOn: boolean; after?: number },
  ) => void;
  /** Whether what hunts is scared, which has a sound of its own. */
  scare: (isScared: boolean) => void;
  /** Is silent for so many seconds, and then begins the part it was in again. */
  rest: (seconds: number) => void;
};

/** What is on: a jingle, the scare, or the tune, each in its own place. */
type Program = 'jingle' | 'scared' | 'loop' | 'none';

const byStep = (passage: Passage): ReadonlyArray<readonly Note[]> => {
  const steps: Note[][] = Array.from({ length: passage.stepCount }, () => []);
  for (const note of passage.notes) steps[note.onset]?.push(note);
  return steps;
};

/** Seconds a step takes. */
const eachOf = ({ tempo: pace }: Passage, pressed: number): number =>
  pace.easy +
  ((pace.pressed - pace.easy) * Math.round(PACES * pressed)) / PACES;

export function musicOn(
  { sampleRate: rate, chip, score, note, hit }: Rig,
  deck: Deck,
): Music {
  const { loop, jingles, scared, swung } = score;
  const laid = new Map<Passage, ReturnType<typeof byStep>>();
  const lines = new Map<number, Sounding>();
  let live: Array<Sounding & { until: number }> = [];
  let program: Program = 'none';
  let queue: readonly Passage[] = [];
  let goesOn = false;
  let isScared = false;
  /** The part of the loop that is on, and the step of what is on now. */
  let part = 0;
  let step = 0;
  /** When that step is due. */
  let due = deck.playhead() + SOON;
  /** The step up to which all of what is on is made. */
  let ready = 0;
  /** Semitones that the part which is on is up: it changes key only where it begins. */
  let key = 0;

  const nowOn = (): Passage | null => {
    if (program === 'jingle') return queue[0] ?? null;
    if (program === 'scared') return scared;
    return program === 'loop' ? (loop[part] ?? null) : null;
  };

  /** Ends what sounds at `at`, and all that was to come after it. */
  const cut = (at: number): void => {
    for (const sounding of live) if (sounding.until > at) sounding.cut(at);
    live = [];
    lines.clear();
  };

  const change = (to: Program, after = 0): void => {
    const at = deck.playhead() + SOON;
    cut(at);
    program = to;
    [step, ready] = [0, 0];
    due = at + after;
  };

  const samplesOf = (it: Note, each: number): Samples => {
    if (it.part === 'drums') return hit(it.hit, it.loudShare);
    const { part: by, stepsLong, semitone, ...how } = it;
    const frames = Math.max(
      1,
      Math.round(stepsLong * each * chip.frameRate * HELD),
    );
    return note(by, {
      ...pick(how, 'also', 'wail', 'loudShare'),
      semitone: semitone + key,
      chipFrames: frames,
    });
  };

  const sound = (it: Note, at: number, each: number): void => {
    const samples = samplesOf(it, each);
    const channel = chip.channels[it.part];
    lines.get(channel)?.cut(at);
    const sounding = deck.tune(channel, samples, at);
    lines.set(channel, sounding);
    live.push({ ...sounding, until: at + samples.length / rate });
  };

  const notesAt = (passage: Passage, at: number): readonly Note[] => {
    const notes = laid.get(passage) ?? byStep(passage);
    laid.set(passage, notes);
    return notes[at] ?? [];
  };

  const pass = (): void => {
    [step, ready] = [0, 0];
    if (program === 'jingle') {
      queue = queue.slice(1);
      if (queue.length === 0) program = goesOn ? 'loop' : 'none';
    } else if (program === 'loop') part = (part + 1) % loop.length;
    if (program === 'loop' && isScared) program = 'scared';
  };

  return {
    goOn: ({ stirred, hurried, keyLift, beat }) => {
      const now = deck.playhead();
      live = live.filter(({ until }) => until > now);
      // The page stood still: what was due is let go.
      if (due < now) due = now + SOON;
      while (due < now + AHEAD) {
        const passage = nowOn();
        if (passage === null) return;
        if (step === 0) key = keyLift;
        const each = eachOf(passage, hurried);
        const late = step % 2 === 1 ? swung * each : 0;
        for (const it of notesAt(passage, step)) {
          if (it.stirredBy <= stirred) sound(it, due + late, each);
        }
        due += each;
        if (beat !== null && program === 'loop' && step % 2 === 1) {
          // Every other step is drawn to the nearest of the game's own beats.
          const off = (due - now - beat.next) / beat.every;
          due -= (off - Math.round(off)) * beat.every * 0.3;
        }
        step += 1;
        if (step >= passage.stepCount) pass();
      }
      const passage = nowOn();
      if (passage === null) return;
      ready = Math.max(ready, step);
      if (ready >= Math.min(passage.stepCount, step + READY)) return;
      for (const it of notesAt(passage, ready)) {
        if (it.stirredBy <= stirred) samplesOf(it, eachOf(passage, hurried));
      }
      ready += 1;
    },
    jingle: (these, how) => {
      queue = these.map((jingle) => jingles[jingle]);
      goesOn = how.goesOn;
      change('jingle', how.after);
    },
    scare: (scares) => {
      if (scares === isScared) return;
      isScared = scares;
      if (program === 'loop' && scares) change('scared');
      if (program === 'scared' && !scares) change('loop');
    },
    rest: (seconds) => {
      change('loop', seconds);
    },
  };
}
