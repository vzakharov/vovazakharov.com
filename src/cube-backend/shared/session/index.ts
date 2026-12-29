/**
 * A signed-in player's session: a token only the Worker can seal, good for 30
 * days from their last visit. It carries the mark of the cube key it was opened
 * with; which marks are retired is `ledger`'s to say.
 */

export type { Serving } from './serving';
export { type Bearer, markOf, opened, sealed, SESSION_MS } from './session';
