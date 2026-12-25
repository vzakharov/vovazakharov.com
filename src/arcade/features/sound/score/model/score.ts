import type { Rolls } from '@/arcade/shared/rolls';

import type { Chip } from '../../chip';
import type { Stepped } from '../../steps';
import {
  CIRCUIT_KINDS,
  KIND_WEIGHTS,
  SCORE_KINDS,
  type ScoreKind,
} from '../config/kinds';
import { METRE_NAMES, type MetreName, METRES } from '../config/metres';
import { MODE_NAMES, type ModeName, MODES, type Temper } from '../config/modes';
import type { Scaled } from '../lib/scale';
import { type Jingle, jinglesOf } from './jingles';
import { drawn } from './motif';
import type { Ground, Pace, Passage } from './note';
import { heartOf, phasesOf, scareOf, sirenOf } from './pulses';
import { barOf, paletteOf } from './rhythm';
import { shared } from './share';
import { suited } from './temper';
import { type Material, tuneOf } from './tune';

/** All the music one machine has. */
export type Score = Scaled & {
  kind: ScoreKind;
  mode: ModeName;
  metre: MetreName;
  /** How late every other step comes, as a share of one. */
  swung: number;
  /** Its parts, played round. */
  loop: readonly Passage[];
  /** What goes round instead while what hunts is scared. */
  scared: Passage;
  jingles: Record<Jingle, Passage>;
  /** Semitones it has risen by when the aim is reached. */
  climbs: number;
  /** How much of what presses it is the aim's coming near, from 0 to 1, over what is dangerous. */
  leans: number;
};

/** Seconds a sixteenth takes by what a game is like, and when it presses. */
function paceOf({ haste, threat, calm }: Temper, rolls: Rolls): Pace {
  const tempo =
    98 +
    46 * haste +
    14 * threat -
    26 * calm +
    44 * (rolls.share('tempo') - 0.3);
  const easy = 60 / tempo / 4;
  return { easy, pressed: easy * (0.72 + 0.08 * rolls.share('pressed')) };
}

/** `loop` of a machine without a tune, and what its jingles are made of. */
function bare(
  loop: readonly Passage[],
  { metre }: Ground,
  rolls: Rolls,
): Material {
  const bar = barOf(metre, paletteOf(rolls, 0.45), rolls, 0);
  const says = drawn(bar, rolls);
  return { motif: { says, answers: says }, loop };
}

function* materialOf(
  kind: ScoreKind,
  ground: Ground & { pace: Pace },
  temper: Temper,
  rolls: Rolls,
): Stepped<Material> {
  const { scale } = ground;
  const own = rolls.under('bare');
  switch (kind) {
    case 'tune':
    case 'groove':
    case 'round':
    case 'drift': {
      return yield* tuneOf(kind, ground, temper, rolls);
    }
    case 'phases': {
      return bare(phasesOf(ground, rolls), ground, own);
    }
    case 'heart': {
      return bare(heartOf(scale, rolls), ground, own);
    }
    case 'hush': {
      return bare(heartOf(scale, rolls, 0.3), ground, own);
    }
    case 'siren': {
      return bare(sirenOf(scale, rolls), ground, own);
    }
    default: {
      throw new TypeError(`Not a score: ${String(kind satisfies never)}`);
    }
  }
}

/**
 * The music of a machine with `chip` for a game of such a temper, by dice.
 * `beat` is how many seconds a step takes in a game that goes in beats, null
 * in any other.
 */
export function* scoreOf(
  temper: Temper,
  chip: Chip,
  beat: number | null,
  rolls: Rolls,
): Stepped<Score> {
  const kind = rolls.weighed(
    'kind',
    SCORE_KINDS.filter(
      (name) => chip.board !== 'circuits' || CIRCUIT_KINDS.has(name),
    ).map((name) => [name, suited(KIND_WEIGHTS[name], temper)] as const),
  );
  const mode = rolls.weighed(
    'mode',
    MODE_NAMES.map((name) => [name, suited(MODES[name], temper)] as const),
  );
  const metre = rolls.weighed(
    'metre',
    METRE_NAMES.map((name) => [name, METRES[name].odds] as const),
  );
  const scale = { tonic: rolls.whole('tonic', 57, 68), mode: MODES[mode] };
  const ground = { scale, metre: METRES[metre] };
  const free = paceOf(temper, rolls);
  const pace =
    beat === null
      ? kind === 'drift'
        ? { easy: free.easy * 1.35, pressed: free.easy }
        : free
      : { easy: beat, pressed: beat };

  const { motif, loop } = yield* materialOf(
    kind,
    { ...ground, pace },
    temper,
    rolls.under(kind),
  );

  const one = ({ stepCount: steps, tempo: its, notes }: Passage): Passage => ({
    stepCount: steps,
    tempo: its,
    notes: shared(
      notes.map((note) => ({
        ...note,
        stepsLong: Math.min(note.stepsLong, steps - note.onset),
      })),
      chip.channels,
    ),
  });
  const { coin, start, won, lost, hurry } = jinglesOf(
    motif,
    ground,
    pace.easy,
    rolls.under('jingles'),
  );
  const isPulse = CIRCUIT_KINDS.has(kind);
  return {
    kind,
    mode,
    metre,
    scale,
    swung:
      !isPulse && beat === null && rolls.happens('swings', 0.22)
        ? 0.2 + 0.15 * rolls.share('swing')
        : 0,
    loop: loop.map((passage) => one(passage)),
    scared: one(scareOf(scale, rolls.under('scared'))),
    jingles: {
      coin: one(coin),
      start: one(start),
      won: one(won),
      lost: one(lost),
      hurry: one(hurry),
    },
    climbs: kind === 'siren' ? 7 : rolls.among('climbs', [0, 0, 1, 2]),
    leans: isPulse ? 0.9 : 0.25,
  };
}
