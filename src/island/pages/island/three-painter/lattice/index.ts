/**
 * The noise lattices of the three.js looks, shifted so that grain, clouds and
 * ripples differ from world to world. Every shader reads them for the world
 * `rollLattice` was last given; working the shift out is `land`'s.
 */

export { latticeValue, rollLattice, worldCell } from './ui/lattice-value';
