import { clamp } from '@/scene/shared/lib/ease';

import type { Curve } from '@/sound/shared/speech';

import {
  HEARD_HOP,
  hissOf,
  loudness,
  median,
  type Reading,
  spectraLive,
  tracked,
} from '../../spectrum';
import {
  BAND_COUNT,
  type Banded,
  bandsOf,
  leaning,
  levelled,
  WIDE_LOOK,
} from './bands';
import { BRIEF_LOOK, levels, READ_BETWEEN, type Sung } from './levels';
import { type Path, PATH_AHEAD, pathOf } from './path';
import { PITCH_AHEAD, PITCH_BEHIND, type Pitched, pitching } from './pitch';
import { PLAIN_THROAT } from './tone';

/** What speech is heard as, a frame at a time: the curves the cube's mouth is steered by, breath and crackle aside. */
export type Heard = Record<Exclude<Curve, 'breath' | 'crackle'>, number>;

/** Frames either side of one that say whether a voice is in it. */
const AROUND = 2;

/** Frames of speech past one before it is told. */
export const TOLD_AFTER = AROUND + PATH_AHEAD;

/** What is measured of one frame by itself. */
type Measured = Pitched &
  Sung &
  Banded & {
    noisiness: number;
    lowVoice: number;
    isLoud: boolean;
    isSounding: boolean;
    hissCentre: number;
    hissSpread: number;
  };

/** How far under a voice's loudest another sound still counts as one. */
const HUSHED = 0.03;

/** How periodic a frame is to be for a voice to be in it, and how much of it low. */
const PERIODIC = 0.5;
const LOWLY = 0.35;

/** How wide a hiss may be, in hertz. */
const SPREAD = [500, 5000] as const;

/** How loud a hiss is to be told as against a voice, for the ear to give them as they came. */
const HISSED = 3;

/** The loudest a voice and a hiss are told as. */
const TOP = { voicing: 1.6, hiss: 3 } as const;

/** Frames it takes to learn how a room and its microphone lean, and the fewest any one counts as. */
const LEARNS = { from: 40, to: 400 } as const;

/**
 * How hard what is learnt of a room is pulled back to nothing. With no pull it
 * feeds on itself: in a minute of talk every vowel is heard as "ee".
 */
const TETHER = 0.3;

/** What is known of whoever speaks, from one press of the key to the next. */
function speaker() {
  const wide = spectraLive(WIDE_LOOK);
  const brief = spectraLive(BRIEF_LOOK);
  const pitch = pitching();
  const top = tracked({ quantile: 0.95, crawl: 0.02 });
  const level = tracked({ quantile: 0.95, crawl: 0.02 });
  /** How the room and the microphone lean on what is heard. */
  const lean: Float64Array = new Float64Array(BAND_COUNT);
  let leanings = 0;
  /** The pitch of the last voice heard, and how loud a voice is told as 1. */
  let semitones = 0;
  let voice: number | null = null;

  return {
    measured: (sample: Reading, middle: number): Measured => {
      const bands = bandsOf(wide(sample, middle));
      const spectrum = brief(sample, middle);
      const between = (from: number, to: number) =>
        loudness(spectrum, BRIEF_LOOK, from, to);
      const whole = between(60, 8000);
      const lower = between(60, 1000);
      const upper = between(...READ_BETWEEN.high);
      const isLoud = whole > HUSHED * Math.exp(top(Math.log(whole + 1e-9)));
      const { perSecond, periodic } = pitch(sample, middle);
      const { centre: hissCentre, spread } = hissOf(spectrum);
      return {
        bands,
        lower,
        upper,
        noisiness: between(...READ_BETWEEN.hiss),
        lowVoice: between(...READ_BETWEEN.low),
        isLoud,
        perSecond,
        periodic,
        isSounding: isLoud && periodic > PERIODIC && lower > LOWLY * upper,
        hissCentre,
        hissSpread: clamp(spread, ...SPREAD),
      };
    },
    /** A frame's bands as they left the mouth, by all that has been learnt of the room. */
    cleaned: (bands: Float64Array): Float64Array => levelled(bands, lean),
    /** Learns of the room by how a voice's bands, `now`, differ from the `nearest` a mouth makes. */
    learn: (now: Float64Array, nearest: Float64Array): void => {
      leanings += 1;
      const share = Math.max(1 / LEARNS.to, 1 / (leanings + LEARNS.from));
      const off = leaning(now.map((v, b) => v - (nearest[b] ?? 0)));
      for (const [b, v] of off.entries()) {
        const known = lean[b] ?? 0;
        lean[b] = known + (v - TETHER * known) * share;
      }
    },
    /** `frame` as it is told, its pitch the middle of the voiced `pitches` about it. */
    told: (
      frame: Measured,
      pitches: readonly number[],
      { shape, mouth }: NonNullable<ReturnType<Path['settled']>>,
      isVoiced: boolean,
    ): Heard => {
      const { sung, hissed } = levels();
      const { lower: lowSung = 1, upper: highSung = 1 } = sung[shape] ?? {};
      const {
        lower,
        upper,
        noisiness,
        lowVoice,
        isLoud,
        hissCentre,
        hissSpread,
      } = frame;
      const voicing = isVoiced ? lowVoice / (lowSung + 1e-6) : 0;
      if (isVoiced) {
        semitones = 12 * Math.log2(median(pitches) / PLAIN_THROAT.hertz);
        voice = Math.exp(level(Math.log(voicing + 1e-9)));
      }
      const scale = 1 / (voice ?? 1);
      let hiss = 0;
      if (isLoud && voice !== null) {
        // What the voice's own high part does not account for is hiss.
        const left = Math.sqrt(
          Math.max(0, upper ** 2 - (voicing * highSung) ** 2),
        );
        const mixed = left > 0.5 * lower ? left : 0.3 * left;
        const much = isVoiced ? mixed : noisiness;
        hiss =
          (much / (hissed(hissCentre, hissSpread) + 1e-6)) * scale * HISSED;
      }
      return {
        ...mouth,
        semitones,
        hissCentre,
        hissWidth: hissSpread,
        voicing: Math.min(TOP.voicing, voicing * scale),
        hiss: Math.min(TOP.hiss, hiss),
      };
    },
  };
}

/** Samples kept behind the newest: what the widest look at the oldest frame not yet measured takes. */
const KEPT = 4096;

/** The newest samples of a sound that goes on, read by their place in all of it. */
function reel() {
  const kept = new Float64Array(KEPT);
  let length = 0;
  const read: Reading = (at) =>
    at < 0 || at >= length || at < length - KEPT ? 0 : (kept[at % KEPT] ?? 0);
  return {
    read,
    add: (samples: Float32Array): void => {
      for (const sample of samples) {
        kept[length % KEPT] = sample;
        length += 1;
      }
    },
    length: () => length,
  };
}

/** The most samples to be added at once, a piece longer than that being cut. */
const PIECE = KEPT - PITCH_AHEAD - PITCH_BEHIND - 2 * HEARD_HOP;

/** What takes a player's speech in, a stretch at a time. */
export type CanBegin = {
  /** Begins a new stretch of speech, keeping what is known of whoever speaks. */
  begin: () => void;
};

/** Somebody listened to as they speak. */
export type Listener = CanBegin & {
  /**
   * The next samples of it, `HEARD_AT` a second, answered with the frames that
   * can be told by now: each `TOLD_AFTER` frames and `PITCH_AHEAD` samples late.
   */
  hear: (samples: Float32Array) => Heard[];
};

/**
 * A listener who has heard nobody yet, and takes a part of a second to learn
 * the cube's mouth. Its first seconds of a voice are its worst.
 */
export function listening(): Listener {
  levels();
  const { measured, cleaned, learn, told } = speaker();
  let heard = reel();
  let path = pathOf();
  /** The frames measured and not told yet, and those before them a middle is taken over. */
  let frames: Array<Measured & { isVoiced: boolean }> = [];
  /** How many frames have been measured. */
  let count = 0;

  /** The frame that is `behind` the newest, the first there is where there are not so many. */
  const back = (behind: number) =>
    frames[Math.max(0, frames.length - 1 - behind)];

  const next = (): Heard | null => {
    const newest = {
      ...measured(heard.read, count * HEARD_HOP),
      isVoiced: false,
    };
    frames.push(newest);
    count += 1;
    if (count <= AROUND) return null;
    // Whether a voice is in a frame takes the two after it to say.
    const now = back(AROUND);
    if (now === undefined) return null;
    const votes = Array.from({ length: 2 * AROUND + 1 }, (_, i) => back(i));
    now.isVoiced =
      votes.filter((frame) => frame?.isSounding === true).length > AROUND;
    const bands = cleaned(now.bands);
    const nearest = path.step(bands, now.isVoiced);
    if (now.isVoiced) learn(bands, nearest);
    const settled = path.settled();
    const frame = back(TOLD_AFTER);
    if (settled === null || frame === undefined) return null;
    const about = frames.slice(
      Math.max(0, frames.length - 1 - TOLD_AFTER - AROUND),
      frames.length - TOLD_AFTER + AROUND,
    );
    const pitches = about
      .filter(({ isVoiced }) => isVoiced)
      .map(({ perSecond }) => perSecond);
    if (frames.length > TOLD_AFTER + AROUND) frames.shift();
    return told(frame, pitches, settled, frame.isVoiced);
  };

  return {
    begin: () => {
      heard = reel();
      path = pathOf();
      frames = [];
      count = 0;
    },
    hear: (samples) => {
      const out: Heard[] = [];
      for (let from = 0; from < samples.length; from += PIECE) {
        heard.add(samples.subarray(from, from + PIECE));
        while (count * HEARD_HOP + PITCH_AHEAD <= heard.length()) {
          const frame = next();
          if (frame !== null) out.push(frame);
        }
      }
      return out;
    },
  };
}
