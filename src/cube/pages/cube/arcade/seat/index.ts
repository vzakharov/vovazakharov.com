/**
 * The player's place before an arcade machine: sitting down, the turn played,
 * getting up. How near a body must be and where its eye goes is reckoned in
 * `machines`; the rest of the machines are `hall`'s.
 */

export { controlsOf, touchedOn, UPRIGHT } from './lib/panel-controls';
export { type Leaving, seatFor, type Sitter } from './ui/arcade-seat';
