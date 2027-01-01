/**
 * A player's turn at a machine: the play, then what the glass asks about its
 * score, answered with the same stick and button; and the keeper, whoever keeps
 * scores for others to see. The play itself is `play`'s.
 */

export { type Keeper, KeeperContext, type OwnScore } from './model/keeper';
export type { Passing } from './model/recording';
export { type Turn, turnOf } from './model/turn';
