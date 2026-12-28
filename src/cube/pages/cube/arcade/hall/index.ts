/**
 * All the arcade machines of the rooms drawn, run a frame at a time: their
 * pictures, what other players play at them, whether one is free to sit down
 * to, and a touch screen's stick and button. The player's own place before one
 * is `seat`'s, what is heard of the rest `sound`'s.
 */

export { type Arcade, openArcade } from './ui/arcade';
export { ArcadeTouch } from './ui/arcade-touch';
