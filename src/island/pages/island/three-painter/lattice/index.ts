/**
 * The one hash all noise in the three.js looks is built on, so that grain,
 * clouds and ripples differ from world to world. Every shader reads it for the
 * world `rollLattice` was last given; the shift that sets a world apart is
 * `land`'s.
 */

export { latticeValue, rollLattice, worldCell } from './ui/lattice-value';
