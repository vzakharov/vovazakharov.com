import type { Game, Happening, KindId, World } from '@/arcade/entities/game';

/** Something that has just happened, for as long as it is worth a flash. */
export type Mark = {
  what: Happening;
  kind: KindId;
  /** Where, in cells. */
  x: number;
  y: number;
  /** How many seconds ago. */
  ago: number;
};

/**
 * What a machine's glass is showing, whole: the same scene painted by the same
 * picture is the same glass, so whatever moves in one moves by `seconds`.
 */
export type Scene = {
  /** The clock, for whatever blinks, rolls or shimmers. */
  seconds: number;
} & (
  | {
      show: 'game';
      game: Game;
      world: World;
      /** How far on the glass is from the last tick to the next, from 0 to 1. */
      since: number;
      /** What happened in the last second, the latest last. */
      marks: readonly Mark[];
      /** A line over the board, as between rounds; null for none. */
      over: string | null;
    }
  /** The name, the maker and the year, and a line that blinks. */
  | { show: 'title'; prompt: string }
  /** How it is played, `kin` the line that says which known game it is nearest. */
  | { show: 'card'; kin: string }
  | {
      show: 'scores';
      scores: ReadonlyArray<{ who: string; score: number }>;
    }
);
