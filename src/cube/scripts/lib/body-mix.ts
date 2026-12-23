import { setImmediate as turn } from 'node:timers/promises';

import type { Sound } from '@/cube/shared/lib/acoustics';
import {
  air,
  bodiesHeard,
  type Follower,
  type Following,
  type HeardBodies,
  hum,
  impulse,
  ROOM_LEVELS,
  samplesOf,
  type SoundCue,
  voicedOf,
} from '@/cube/features/sound';
import { mannequinCries } from '@/cube/features/voice';

import type { Sampled } from './cue-takes';
import type { Told } from './sound-scenes';
import { transform } from './spectrum';

import { inTurn } from '@/scene/scripts/lib/in-turn';

/**
 * The bench's own ear for what bodies are heard doing: the mixing the page
 * leaves to the browser, near enough to judge levels and timing by. A head is
 * a delay and a shadow here, where the browser's is measured.
 */

const RATE = 32_000;
const FRAMES = 60;
const FRAME = 1 / FRAMES;

/** Seconds a source takes to close most of the way to a new place or level. */
const FOLLOWS = 0.04;
const HUSH_EASE = 0.3;

/** Seconds between a head's ears, and the share a head keeps from the far one. */
const BETWEEN = 0.0006;
const SHADOW = 0.6;

/** When every scene begins, in milliseconds since the epoch. */
export const EPOCH = 1_700_000_000_000;

/** A stretch of time an ear stands in a room, and what is about it. */
export type BodyScene = Told & {
  room: Sound;
  at: (seconds: number) => HeardBodies;
  /** The player's own sounds, and the second each comes at. */
  cues?: ReadonlyArray<readonly [at: number, cue: SoundCue]>;
};

type Ears = readonly [left: Float32Array, right: Float32Array];

const ears = (length: number): Ears => [
  new Float32Array(length),
  new Float32Array(length),
];

const NO_BODIES: HeardBodies = { beings: [], showers: [] };

/** `dry` through a room whose answer is `answer`, scaled as a browser scales it. */
function through(dry: Float32Array, answer: Float32Array): Float32Array {
  const size = 2 ** Math.ceil(Math.log2(dry.length + answer.length));
  const spectrum = (samples: Float32Array) => {
    const re = new Float64Array(size);
    re.set(samples);
    const im = new Float64Array(size);
    transform(re, im);
    return { re, im };
  };
  const a = spectrum(dry);
  const b = spectrum(answer);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let k = 0; k < size; k += 1) {
    const [ar = 0, ai = 0] = [a.re[k], a.im[k]];
    const [br = 0, bi = 0] = [b.re[k], b.im[k]];
    re[k] = ar * br - ai * bi;
    // Turned round, so the transform there is the transform back.
    im[k] = -(ar * bi + ai * br);
  }
  transform(re, im);
  const scale =
    (0.001_25 *
      Math.sqrt(answer.length) *
      (44_100 / RATE) *
      ROOM_LEVELS.reverb) /
    size;
  return Float32Array.from(dry, (_, i) => scale * (re[i] ?? 0));
}

/** How far to the right of the head a place is, −1 to 1. */
const sideOf = ([x, y, z]: readonly [number, number, number]): number =>
  x / Math.max(1e-6, Math.hypot(x, y, z));

/** How much later, in samples, what is `side` of the head comes to `ear`. */
const lagOf = (ear: number, side: number): number =>
  Math.round(Math.max(0, ear * side) * BETWEEN * RATE);

/** A following that writes into `out` and `sends` as `clock` is moved on. */
function mixer(length: number) {
  const out = ears(length);
  const sends = new Float32Array(length);
  const hushes = new Float32Array(length / (RATE * FRAME) + 1).fill(1);
  const sources = new Set<(from: number, count: number) => void>();
  let clock = 0;

  const follow = <Strand extends string>(
    strands: readonly Strand[],
  ): Follower<Strand> => {
    type Playing = Sampled & {
      strand: Strand;
      perSample: number;
      reading: number;
      loop: boolean;
      held: number;
      fades: number;
    };
    let playing: Playing[] = [];
    let to: Parameters<Follower<Strand>['place']>[0] | undefined;
    const now = {
      side: 0,
      dulledAt: 0,
      reverb: 0,
      levels: new Map(strands.map((strand) => [strand, 0])),
    };
    let first = true;
    const low: [number, number] = [0, 0];
    const line = new Float32Array(64);

    const render = (from: number, count: number): void => {
      if (to === undefined) return;
      const eased = first ? 1 : 1 - Math.exp(-1 / (FOLLOWS * RATE));
      const side = sideOf(to.position);
      for (let i = from; i < from + count; i += 1) {
        const ease = first ? 1 : eased;
        first = false;
        now.side += ease * (side - now.side);
        now.dulledAt += ease * (to.dulledAt - now.dulledAt);
        now.reverb += ease * (to.reverb - now.reverb);
        for (const strand of strands) {
          const level = now.levels.get(strand) ?? 0;
          now.levels.set(strand, level + ease * (to.levels[strand] - level));
        }
        let sum = 0;
        for (const sound of playing) {
          const { strand, samples, perSample, reading, loop, held, fades } =
            sound;
          if (reading >= 0 && reading < samples.length) {
            const whole = Math.floor(reading);
            const here = samples[whole] ?? 0;
            const next = samples[(whole + 1) % samples.length] ?? 0;
            sum +=
              held *
              (now.levels.get(strand) ?? 0) *
              (here + (reading - whole) * (next - here));
          }
          sound.held = held * fades;
          sound.reading = loop
            ? (reading + perSample) % samples.length
            : reading + perSample;
        }
        const k = 1 - Math.exp((-2 * Math.PI * now.dulledAt) / RATE);
        low[0] += k * (sum - low[0]);
        low[1] += k * (low[0] - low[1]);
        const heard = low[1];
        line[i % line.length] = heard;
        const [left, right] = out;
        const heardBy = (ear: number) =>
          (line[(i - lagOf(ear, now.side) + line.length) % line.length] ?? 0) *
          (1 - SHADOW * Math.max(0, ear * now.side)) *
          0.8;
        left[i] = (left[i] ?? 0) + heardBy(1);
        right[i] = (right[i] ?? 0) + heardBy(-1);
        sends[i] = (sends[i] ?? 0) + now.reverb * heard;
      }
      playing = playing.filter(
        ({ reading, samples, held, loop }) =>
          held > 1e-4 && (loop || reading < samples.length),
      );
    };
    sources.add(render);
    const falling = (sound: Playing, tail: number): void => {
      sound.fades = Math.exp(-6 / (tail * RATE));
    };
    return {
      place: (placing) => {
        to = placing;
      },
      play: (
        strand,
        { samples, rate },
        { after = 0, into = 0, loop = false } = {},
      ) => {
        const sound: Playing = {
          strand,
          samples,
          perSample: rate / RATE,
          reading: into * rate - after * rate,
          loop,
          held: 1,
          fades: 1,
        };
        playing.push(sound);
        return (tail) => {
          falling(sound, tail);
        };
      },
      letGo: (tail) => {
        for (const sound of playing) falling(sound, tail);
      },
    };
  };

  const following: Following = {
    follow,
    hush: (left) => {
      hushes[Math.round(clock / (RATE * FRAME))] = left;
    },
  };
  return {
    out,
    sends,
    hushes,
    following,
    advance: (count: number) => {
      for (const render of sources) render(clock, count);
      clock += count;
    },
  };
}

/** A room's own tone, hushed as `hushes` says frame by frame. */
function toneOf(room: Sound, length: number, hushes: Float32Array) {
  const breath = air(1, RATE);
  const lamps = hum(room.hum, 2, RATE);
  let left = 1;
  return Float32Array.from({ length }, (_, i) => {
    const to = hushes[Math.floor(i / (RATE * FRAME))] ?? 1;
    left += (to - left) / (HUSH_EASE * RATE);
    return (
      left *
      (ROOM_LEVELS.air * room.air * (breath[i % breath.length] ?? 0) +
        ROOM_LEVELS.hum * (lamps[i % lamps.length] ?? 0))
    );
  });
}

/** Resolves once no sound is being made: each piece waits its turn on a timer. */
async function allMade(): Promise<void> {
  if (!process.getActiveResourcesInfo().includes('Timeout')) return;
  await turn();
  await allMade();
}

/** What `scene` sounds like, through the page's own code for its bodies. */
export async function heardIn(scene: BodyScene): Promise<Ears> {
  const step = Math.floor(RATE * FRAME);
  const frames = Math.ceil(scene.seconds * FRAMES);
  const length = frames * step;
  const { out, sends, hushes, following, advance } = mixer(length);
  let muted = true;
  const silent = mixer(0).following;
  const bodies = bodiesHeard(
    {
      follow: (strands) => (muted ? silent : following).follow(strands),
      hush: (left) => {
        if (!muted) following.hush(left);
      },
    },
    mannequinCries(RATE),
  );
  // Once through unheard, so every sound is made; the page makes them as it goes.
  await inTurn(
    Array.from({ length: 4 * scene.seconds }, (_, n) => n / 4),
    async (t) => {
      bodies.hear(scene.at(t), EPOCH + t * 1000);
      await allMade();
    },
  );
  bodies.hear(NO_BODIES, EPOCH);
  muted = false;
  for (let frame = 0; frame < frames; frame += 1) {
    const t = frame * FRAME;
    bodies.hear(scene.at(t), EPOCH + t * 1000);
    advance(step);
  }
  bodies.dispose();
  for (const [at, cue] of scene.cues ?? []) {
    const { loudness, reverb } = voicedOf(cue, 1);
    const samples = samplesOf(cue, scene.room.footing, 7, RATE);
    const from = Math.round(at * RATE);
    for (const [i, sample] of samples.entries()) {
      if (from + i >= length) break;
      for (const ear of out) {
        ear[from + i] = (ear[from + i] ?? 0) + loudness * sample;
      }
      sends[from + i] = (sends[from + i] ?? 0) + loudness * reverb * sample;
    }
  }
  const tone = toneOf(scene.room, length, hushes);
  const wet = sends.map(
    (sample, i) => sample + ROOM_LEVELS.toneReverb * (tone[i] ?? 0),
  );
  const [left, right] = out.map((ear, n) => {
    const answer = through(wet, impulse(scene.room.echo, 3 + n, RATE));
    return ear.map(
      (sample, i) =>
        ROOM_LEVELS.mix * (sample + (tone[i] ?? 0) + (answer[i] ?? 0)),
    );
  });
  return [left ?? new Float32Array(0), right ?? new Float32Array(0)];
}

/** The rate `heardIn` mixes at. */
export const MIX_RATE = RATE;
