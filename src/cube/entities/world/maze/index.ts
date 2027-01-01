/**
 * A floor's walls, cut from its layout and round the metro, and what its rooms
 * are called. How a floor is laid out is `floor`'s, which walls take portals
 * `portal`'s, doors `wall`'s.
 */

export { maze, type RolledMaze } from './model/maze';
export {
  distinctSquares,
  squareHolding,
  squareKey,
  type SquareTold,
  squareToTell,
} from './model/told-walls';
