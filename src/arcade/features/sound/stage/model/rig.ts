import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import {
  type Asked,
  type Chip,
  chipOf,
  type Hit,
  type Instrument,
  instrumentOf,
  kitOf,
  levelled,
  loudnessOf,
  type Part,
  played,
  type Track,
  voiced,
} from '../../chip';
import { type Effects, effectsOf } from '../../effects';
import { type Score, scoreOf, temperOf } from '../../score';
import type { Samples } from './deck';

/** How loud each part is, and the most it may peak at: all that can sound at once stays under a half. */
const LEVELS: Record<Part, { loud: number; most: number }> = {
  lead: { loud: 0.05, most: 0.13 },
  chord: { loud: 0.026, most: 0.08 },
  bass: { loud: 0.034, most: 0.11 },
  drums: { loud: 0.032, most: 0.1 },
  tone: { loud: 0.075, most: 0.14 },
  burst: { loud: 0.062, most: 0.12 },
};

/** Kept samples; past so many, all are made again as they are asked for. */
const KEPT = 600;

/** Everything of a machine's sound but the playing of it. */
export type Rig = {
  chip: Chip;
  score: Score;
  effects: Effects;
  /** What a part of the tune sounds like at `rate`. */
  note: (
    part: 'lead' | 'chord' | 'bass',
    asked: Asked,
    rate: number,
  ) => Samples;
  hit: (hit: Hit, loud: number, rate: number) => Samples;
  cry: (
    part: 'tone' | 'burst',
    track: Track,
    loud: number,
    rate: number,
  ) => Samples;
  /** Something said, brought to the level of an effect. */
  said: (samples: Samples, rate: number) => Samples;
};

/** Ticks between two beats of a game that goes in beats: a quarter of its music's bar, or an eighth. */
export const BEAT_TICKS = 9;
const BEAT_STEP = BEAT_TICKS / 30 / 2;

/** The note an instrument's loudness is taken at. */
const TAKEN_AT = { lead: 72, chord: 64, bass: 45 } as const;

/** `samples` as loud as `part` is by `loud`: each by its own measure, so that no machine shouts louder than another. */
function broughtTo(
  part: Part,
  loud: number,
  samples: Samples,
  rate: number,
): Samples {
  const level = LEVELS[part];
  const gain = (level.loud * loud) / Math.max(1e-6, loudnessOf(samples, rate));
  return levelled(samples, gain, level.most);
}

type RigOfParams = {
  design: Design;
  rolls: Rolls;
};

/** One machine's sound by dice, made when it is first asked for. */
export function rigOf({ design, rolls }: RigOfParams): Rig {
  const chip = chipOf(rolls.under('chip'));
  const score = scoreOf(
    temperOf(design),
    chip,
    design.laws.time === 'beat' ? BEAT_STEP : null,
    rolls.under('score'),
  );
  const instrument = (part: 'lead' | 'chord' | 'bass'): Instrument =>
    instrumentOf(chip, part, rolls.under(`instrument/${part}`));
  const band = {
    lead: instrument('lead'),
    chord: instrument('chord'),
    bass: instrument('bass'),
  };
  const kit = kitOf(chip, rolls.under('kit'));
  const kept = new Map<string, Samples>();

  const keep = (key: string, make: () => Samples): Samples => {
    const had = kept.get(key);
    if (had !== undefined) return had;
    if (kept.size >= KEPT) kept.clear();
    const made = make();
    kept.set(key, made);
    return made;
  };
  const gains = new Map<string, number>();
  /** What brings a part to its level, taken once off the track that stands for it. */
  const gainOf = (part: Part, rate: number, track: () => Track): number => {
    const key = `${part}/${String(rate)}`;
    const gain =
      gains.get(key) ??
      LEVELS[part].loud /
        Math.max(1e-6, loudnessOf(voiced(chip, track(), rate), rate));
    gains.set(key, gain);
    return gain;
  };

  return {
    chip,
    score,
    effects: effectsOf(design, chip, score.scale, rolls.under('effects')),
    note: (part, asked, rate) =>
      keep(`${part}/${String(rate)}/${JSON.stringify(asked)}`, () => {
        const gain = gainOf(part, rate, () =>
          played(band[part], {
            pitch: TAKEN_AT[part],
            frames: 12,
            also: [],
            loud: 1,
          }),
        );
        const track = played(band[part], { ...asked, loud: 1 });
        return levelled(
          voiced(chip, track, rate),
          gain * asked.loud,
          LEVELS[part].most,
        );
      }),
    hit: (hit, loud, rate) =>
      keep(`${hit}/${String(rate)}/${String(loud)}`, () => {
        const gain = gainOf('drums', rate, () => kit.snare);
        return levelled(
          voiced(chip, kit[hit], rate),
          gain * loud,
          LEVELS.drums.most,
        );
      }),
    cry: (part, track, loud, rate) =>
      broughtTo(part, loud, voiced(chip, track, rate), rate),
    said: (samples, rate) => broughtTo('tone', 1, samples, rate),
  };
}
