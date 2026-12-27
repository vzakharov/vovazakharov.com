/**
 * Chance that falls the same way every time: a world's number and a path make
 * one value, so a parameter added to a world moves none of the others. A roll
 * decodes those values into a typed tree; a seal commits to a path without
 * showing it.
 */

export { chanceAt } from './chance';
export { isWorldNumber, pathHash } from './hash';
export { roll, type Rolled, rollWith } from './roll';
export { sealWith } from './seal';
