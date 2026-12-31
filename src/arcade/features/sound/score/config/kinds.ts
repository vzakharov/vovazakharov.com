import type { Suited } from '@/arcade/entities/theme';

/** What a score is, at large. */
export const SCORE_KINDS = [
  /** A tune with everything to it. */
  'tune',
  /** A bass that goes round and a phrase now and then. */
  'groove',
  /** The tune and itself, some bars behind. */
  'round',
  /** Two figures of different length going round against each other. */
  'phases',
  /** A few slow notes and what is left of them. */
  'drift',
  /** Two to four low notes, faster as it goes on. */
  'heart',
  /** One note that wails, higher as it goes on. */
  'siren',
  /** Nothing, until it gets dangerous. */
  'hush',
] as const;
export type ScoreKind = (typeof SCORE_KINDS)[number];

export const KIND_WEIGHTS: Record<ScoreKind, Suited> = {
  tune: { odds: 34, suits: { haste: 14, calm: 6, threat: 4 } },
  groove: { odds: 10, suits: { haste: 12, threat: 4 } },
  round: { odds: 5, suits: { puzzle: 14, calm: 4 } },
  phases: { odds: 5, suits: { puzzle: 16, calm: 6 } },
  drift: { odds: 3, suits: { calm: 20, puzzle: 4 } },
  heart: { odds: 1, suits: { threat: 4 } },
  siren: { odds: 0.3, suits: { threat: 0.5 } },
  hush: { odds: 0.5, suits: { threat: 1, calm: 1 } },
};

/** What a machine with no chip has circuits for. */
export const CIRCUIT_KINDS: ReadonlySet<ScoreKind> = new Set([
  'heart',
  'siren',
  'hush',
]);
