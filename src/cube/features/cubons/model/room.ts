import {
  restroomRolled,
  type RolledMaze,
  type Room,
} from '@/cube/entities/world';

/**
 * The floors a cubon may bring its player to, of those where nothing is dearer
 * than at the bottom: neither near the top nor the very deep ones, and only
 * places anybody has been to, a kitchen or a platform rather than a gel. In the
 * order of depth: the parking level, the cinema corridor, the laundry, the
 * platform, the supermarket, the hotel, the kitchen, the gate, the guest room,
 * the server floor and the gymnasium.
 */
export const BROUGHT_TO = [14, 16, 19, 20, 25, 26, 31, 32, 37, 38, 39] as const;

/** The restroom whoever redeems the cubon of ID `cubon` is brought to: the first one rolled for it that is not taken, by its key. */
export const restroomOf = (
  rolled: RolledMaze,
  cubon: string,
  isTaken: (restroom: string) => boolean,
): Room =>
  restroomRolled(rolled, `cube/cubons/${cubon}/restroom`, BROUGHT_TO, isTaken);
