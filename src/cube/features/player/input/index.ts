/**
 * The player's hands on the page: keys, mouse and touch turned into what the
 * body is asked to do, and a key or a button held for anything else. What the
 * body does of it is `body`'s.
 */

export { bindHold, type HandlesHold, heldBy, tapOrHold } from './ui/hold';
export { bindInput, type Press, type Pressing } from './ui/input';
