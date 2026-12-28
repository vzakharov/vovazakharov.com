/**
 * The player's place before an arcade machine: sitting down and getting up, the
 * eye's way to the glass and back, the turn played, the stick and button as
 * they are held. How near a body must be and where its eye goes is reckoned in
 * `machines`; the rest of the machines are `hall`'s.
 */

export { controlsOf, touchedOn, UPRIGHT } from './lib/panel-controls';
export { type Leaving, seatFor, type Sitter } from './ui/arcade-seat';
