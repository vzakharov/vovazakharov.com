import type { SampleRated } from '@/kernel/shared/typings';

import { levelled, type Samples } from '@/sound/shared/signal';

import type { Rolls } from '@/arcade/shared/rolls';
import type { Stepped } from '@/arcade/shared/steps';
import { BEAT, type Design, TICKS } from '@/arcade/entities/game';

import { type Asked, type Hit, instrumentOf, kitOf, played } from '../../band';
import {
  type Chip,
  chipOf,
  loudnessOf,
  type Part,
  type Singing,
  type Track,
  voiced,
} from '../../board';
import { type Effect, type Effects, effectsOf } from '../../effects';
import { gistOf, type Score, scoreOf, temperOf } from '../../score';
import { LEVELS, TRIMS } from '../config/levels';

/** Everything of a machine's sound but the playing of it. */
export type Rig = SampleRated & {
  chip: Chip;
  score: Score;
  effects: Effects;
  /** What a part of the tune sounds like. */
  note: (part: Singing, asked: Asked) => Samples;
  hit: (hit: Hit, loud: number) => Samples;
  /** What an effect has of a tone or a noise; null where it has none. */
  cry: (part: 'tone' | 'burst', effect: Effect) => Samples | null;
  /** Something said, brought to the level of an effect. */
  said: (samples: Samples) => Samples;
};

/** Seconds of a step of the music where the game goes in beats, two of them to a beat. */
const BEAT_STEP = BEAT / TICKS / 2;

/** Seconds of sound kept to be played again; past them, all is made anew as it is asked for. */
const KEPT = 45;

/** The note an instrument's loudness is taken at, and over how many seconds: what dies sooner is struck harder. */
const TAKEN_AT: Record<Singing, number> = { lead: 72, chord: 64, bass: 45 };
const TAKEN_OVER = 0.25;

function keeper(most: number): (name: string, make: () => Samples) => Samples {
  const kept = new Map<string, Samples>();
  let length = 0;
  return (name, make) => {
    const had = kept.get(name);
    if (had !== undefined) return had;
    const made = make();
    length += made.length;
    if (length > most) {
      kept.clear();
      ({ length } = made);
    }
    kept.set(name, made);
    return made;
  };
}

/** The rig of a machine that holds `design`, by its dice; `composed` is its score, for whoever has it made elsewhere. */
export function* rigOf(
  design: Design,
  rolls: Rolls,
  rate: number,
  composed?: Stepped<Score>,
): Stepped<Rig> {
  const chip = chipOf(rolls.under('chip'));
  const score = yield* composed ??
    scoreOf(
      {
        temper: temperOf(design),
        gist: gistOf(design),
        beat: design.laws.time === 'beat' ? BEAT_STEP : null,
      },
      chip,
      rolls.under('score'),
    );
  const trim = TRIMS[chip.board];
  const sounded = (track: Track): Samples => voiced(chip, track, rate);
  /** What brings `samples` to the level of `part`. */
  const gainOf = (part: Part, samples: Samples, over?: number): number =>
    (trim.loudShare * LEVELS[part].loudShare) /
    Math.max(1e-6, loudnessOf(samples, rate, over));
  const under = (part: Part, samples: Samples, gain: number): Samples =>
    levelled(samples, gain, trim.peakCap * LEVELS[part].peakCap);

  const player = (part: Singing) => {
    const instrument = instrumentOf(
      chip,
      part,
      rolls.under(`instrument/${part}`),
    );
    const taken = sounded(
      played(instrument, {
        semitone: TAKEN_AT[part],
        chipFrames: Math.round(TAKEN_OVER * chip.frameRate),
        also: [],
        loudShare: 1,
      }),
    );
    const gain = gainOf(part, taken, TAKEN_OVER);
    return (asked: Asked): Samples =>
      under(
        part,
        sounded(played(instrument, { ...asked, loudShare: 1 })),
        gain * asked.loudShare,
      );
  };
  const lead = player('lead');
  yield;
  const chord = player('chord');
  yield;
  const bass = player('bass');
  yield;
  const band = { lead, chord, bass };
  const kit = kitOf(chip, rolls.under('kit'));
  const drumsGain = gainOf('drums', sounded(kit.snare));
  const keep = keeper(KEPT * rate);

  return {
    sampleRate: rate,
    chip,
    score,
    effects: effectsOf(design, chip, score.scale, rolls.under('effects')),
    note: (part, asked) =>
      keep(`${part}/${JSON.stringify(asked)}`, () => band[part](asked)),
    hit: (hit, loud) =>
      keep(`${hit}/${String(loud)}`, () =>
        under('drums', sounded(kit[hit]), drumsGain * loud),
      ),
    cry: (part, effect) => {
      const track = effect[part];
      if (track === undefined) return null;
      return keep(`${part}/${effect.name}`, () => {
        const samples = sounded(track);
        return under(part, samples, gainOf(part, samples) * effect.loudShare);
      });
    },
    said: (samples) => under('tone', samples, gainOf('tone', samples)),
  };
}
