import { pick } from '@/kernel/shared/lib/collections';

import type { Jingle, Note, Passage } from '../../score';
import type { Deck, Samples, Sounding } from './deck';
import type { Rig } from './rig';

/** Seconds ahead of its clock a deck is told what to sound, which a slow frame does not outlast. */
const AHEAD = 0.22;

/** Seconds from being asked for to the first note, so that none begins late. */
const SOON = 0.03;

/** The share of its length a note is held for. */
const HELD = 0.94;

/** How a game stands, as far as its tune follows it. */
export type Following = {
  /** How stirred up it is, from 0 to 1: how many of the parts sound. */
  stirred: number;
  /** How much it presses, from 0 to 1: how fast they go. */
  pressed: number;
  /** Semitones the tune is up. */
  up: number;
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
  const steps: Note[][] = Array.from({ length: passage.steps }, () => []);
  for (const note of passage.notes) steps[note.at]?.push(note);
  return steps;
};

export function musicOn({ chip, score, note, hit }: Rig, deck: Deck): Music {
  const { loop, jingles, scared, swing } = score;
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
  let due = deck.now() + SOON;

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
    const at = deck.now() + SOON;
    cut(at);
    program = to;
    step = 0;
    due = at + after;
  };

  const samplesOf = (it: Note, each: number, up: number): Samples => {
    if (it.part === 'drums') return hit(it.hit, it.loud, deck.rate);
    const { part: by, long, pitch, ...how } = it;
    const frames = Math.max(1, Math.round(long * each * chip.fps * HELD));
    return note(
      by,
      { ...pick(how, 'also', 'wail', 'loud'), pitch: pitch + up, frames },
      deck.rate,
    );
  };

  const sound = (it: Note, at: number, each: number, up: number): void => {
    const samples = samplesOf(it, each, up);
    const channel = chip.channels[it.part];
    lines.get(channel)?.cut(at);
    const sounding = deck.tune(channel, samples, at);
    lines.set(channel, sounding);
    live.push({ ...sounding, until: at + samples.length / deck.rate });
  };

  const pass = (): void => {
    step = 0;
    if (program === 'jingle') {
      queue = queue.slice(1);
      if (queue.length === 0) program = goesOn ? 'loop' : 'none';
    } else if (program === 'loop') part = (part + 1) % loop.length;
    if (program === 'loop' && isScared) program = 'scared';
  };

  return {
    goOn: ({ stirred, pressed, up, beat }) => {
      const now = deck.now();
      live = live.filter(({ until }) => until > now);
      // The page stood still: what was due is let go.
      if (due < now) due = now + SOON;
      while (due < now + AHEAD) {
        const passage = nowOn();
        if (passage === null) return;
        const { easy, pressed: fast } = passage.pace;
        const each = easy + (fast - easy) * pressed;
        const notes = laid.get(passage) ?? byStep(passage);
        laid.set(passage, notes);
        const late = step % 2 === 1 ? swing * each : 0;
        for (const it of notes[step] ?? []) {
          if (it.since <= stirred) sound(it, due + late, each, up);
        }
        due += each;
        if (beat !== null && program === 'loop' && step % 2 === 1) {
          // Every other step is drawn to the nearest of the game's own beats.
          const off = (due - now - beat.next) / beat.every;
          due -= (off - Math.round(off)) * beat.every * 0.3;
        }
        step += 1;
        if (step >= passage.steps) pass();
      }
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
