import type { Drawing, Stroke } from '@/cube/shared/backend-protocol';

/**
 * A player's drawing as the code has it: its lines in the order they were
 * drawn, each by the part of the creature it is.
 */
export type Drawn = Readonly<Record<string, Stroke>>;

/** The drawing that is, as it hangs on a wall. */
export const asDrawing = (drawn: Drawn): Drawing => Object.values(drawn);
