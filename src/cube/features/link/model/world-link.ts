import type {
  Asked,
  Death,
  Denial,
  Priced,
} from '@/cube/shared/backend-protocol';
import type { Purse, WithAltered } from '@/cube/entities/ledger';

/**
 * The page's end of the world players share: what it has heard of it, each
 * read fresh, and what it asks of it.
 */
export type WorldLink = WithAltered & {
  /** Whether anybody is signed in on this page. */
  isSignedIn: () => boolean;
  /** What the signed-in player holds; null until the world has said. */
  purse: () => Purse | null;
  /** The tax this player owes, which waits only until they do something. */
  owed: () => Priced | null;
  /** The death this player has yet to watch through. */
  death: () => Death | null;
  /** Null once done, else why not; rejects where the world is out of reach. */
  ask: (asked: Asked) => Promise<Denial | null>;
  /** Calls `told` after any of the above changes; answers with the way to stop. */
  onChange: (told: () => void) => () => void;
};
