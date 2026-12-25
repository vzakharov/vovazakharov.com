import { z } from 'zod';

import { gamesFrom, type Played } from './shelf';

const PLACE = 'arcade/';

/** What this browser kept under `name`, as nobody has checked it yet; null where it kept nothing, or may not. */
function recall(name: string): unknown {
  try {
    const kept = globalThis.localStorage.getItem(PLACE + name);
    return kept === null ? null : JSON.parse(kept);
  } catch {
    // Storage refused, or its text damaged: as on a first visit.
    return null;
  }
}

function remember(name: string, value: unknown): void {
  try {
    globalThis.localStorage.setItem(PLACE + name, JSON.stringify(value));
  } catch {
    // Storage refused: it holds for this visit alone.
  }
}

/** What this browser keeps of somebody's visits, and nobody else sees. */
export const shelf = {
  games: (): Played[] => gamesFrom(recall('games')),
  keepGames: (games: readonly Played[]): void => {
    remember('games', games);
  },
  isMuted: (): boolean => z.boolean().catch(false).parse(recall('muted')),
  keepMuted: (isMuted: boolean): void => {
    remember('muted', isMuted);
  },
  /** Which machine they stood before last. */
  stood: (): number =>
    z.number().int().positive().catch(1).parse(recall('stood')),
  keepStood: (nth: number): void => {
    remember('stood', nth);
  },
};
