import type {
  Asked,
  Death,
  Denial,
  Purse,
} from '@/cube/shared/backend-protocol';
import type { Altered } from '@/cube/entities/world';

/**
 * The page's end of the world players share: what it has heard of it, each
 * read fresh, and what it asks of it.
 */
export type WorldLink = {
  altered: () => Altered;
  /** What the signed-in player holds; null while nobody is signed in. */
  purse: () => Purse | null;
  /** The death this player has yet to watch through. */
  death: () => Death | null;
  /** Null once done, else why not; rejects where the world is out of reach. */
  ask: (asked: Asked) => Promise<Denial | null>;
  /** Calls `told` after any of the above changes; answers with the way to stop. */
  onChange: (told: () => void) => () => void;
};
