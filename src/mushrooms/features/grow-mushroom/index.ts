/**
 * How new mushrooms come into the meadow: the room the next one may grow in,
 * and the spores a tap scatters, which come up when it rains. What a mushroom
 * is, and how it is drawn, is `mushroom`'s.
 */

export { type GrowingStand, growingStandOf } from './ui/mushroom-room';
export { SporeBed } from './ui/spore-bed';
export { crownOf, driftSpores, type Growing } from './ui/spore-drift';
export { sporeOnTap } from './ui/spore-seats';
export { drawnSize, puffFrom } from './ui/spores';
