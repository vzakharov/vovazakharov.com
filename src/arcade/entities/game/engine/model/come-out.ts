import { die } from './effects';
import type { Game, Tell } from './game';
import { AT, type World } from './world';

/** How a player comes out of a game within the game. */
type Outcome = { score: number; isWon: boolean };

/** Has the player back from a game within `world`'s: what they made in there is theirs, and losing it costs a life. */
export function comeOut(
  game: Game,
  world: World,
  { score, isWon }: Outcome,
  tell: Tell,
): void {
  world.whole[AT.score] = score;
  if (isWon) return;
  world.whole[AT.safe] = 0;
  die(game, world, tell);
}
