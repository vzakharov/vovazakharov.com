import type { Rendering } from '@/sound/shared/signal';

import { undecided } from '../../undecided';
import { catInAMug } from './cat-in-a-mug';
import { fishInShoes } from './fish-in-shoes';
import { jarren } from './jarren';
import { nobodyInIt } from './nobody-in-it';
import { sidelong } from './sidelong';

/**
 * A cry for being let out, `seconds` long and made at `rate`, all of it rolled
 * from `seed`. Whoever cries heaves as `heavingAt` says of that `seed`, which is
 * what is seen of it.
 */
export type ShutIn = (seed: number, seconds: number, rate: number) => Rendering;

const CRIES: ReadonlyMap<string, ShutIn> = new Map([
  ['cat-in-a-mug', catInAMug],
  ['nobody-in-it', nobodyInIt],
  ['fish-in-shoes', fishInShoes],
  ['sidelong', sidelong],
  ['jarren', jarren],
]);

/** The cry of the creature called `name` out of its drawing; `undecided` for one nobody gave a cry, and for a drawing that is no creature's yet. */
export const cryOf = (name: string | null): ShutIn =>
  (name === null ? undefined : CRIES.get(name)) ?? undecided;
