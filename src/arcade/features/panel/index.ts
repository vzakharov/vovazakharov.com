/**
 * What a player holds on a machine's stick and button, by key, gamepad or
 * finger, in the one set of bits a game takes, `PAD`. Listening for the keys
 * and fingers is left to the page.
 */

export { heldByGamepads, pushedTo } from './model/gamepad';
export { gripOf } from './model/grip';
export { keyed } from './model/keys';
