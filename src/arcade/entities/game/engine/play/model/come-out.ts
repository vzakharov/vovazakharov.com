import type { Decided } from '../../../design';
import { die } from '../../laws';
import { AT, type Game, type Tell, type World } from '../../world';
import type { Carried } from './begin';

/** How a player comes out of a game within the game, `lives` what they have left. */
type Outcome = Carried & Decided;

/**
 * Has the player back from a game within `world`'s: what they made in there is
 * theirs, and losing it has them begin anew out here as well.
 */
export function comeOut(
  game: Game,
  world: World,
  { score, lives, isWon }: Outcome,
  tell: Tell,
): void {
  world.whole[AT.score] = score;
  world.whole[AT.lives] = lives;
  if (isWon) return;
  // The one that `die` takes is the one lost in there.
  world.whole[AT.lives] = lives + 1;
  world.whole[AT.safe] = 0;
  die(game, world, tell);
}
