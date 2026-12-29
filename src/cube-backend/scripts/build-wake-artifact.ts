/**
 * Builds "When the drawings wake", a page to publish as an Artifact: each of
 * the creatures named, by the drawing it climbs out of, with how long until its
 * restroom's night and a link that stands one in front of it on a preview slot.
 * The nights are worked out in the reader's browser by the game's own clock, so
 * **a change to how restrooms' clocks run leaves the published page wrong until
 * it is built and published again**.
 *
 * It writes `index.html`, which holds all its code, with the drawings' pictures
 * beside it, and prints the links. A creature whose drawing the slot does not
 * hang fails the build.
 *
 * Usage: pnpm artifact:wake <slot> <a creature's name>…  (into tmp/wake)
 */
import path from 'node:path';

import { backendOf, LEDGER_PATH } from '@/cube/shared/backend-protocol';
import { isPinnedThere } from '@/cube/entities/ledger';
import { CREATURES } from '@/cube/features/happenings';

import { wallsOf } from './lib/adopt-drawings';
import { packed } from './wake/pack';

import { shownIn, told } from '@/cube/scripts/lib/told';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { say } from '@/kernel/scripts/lib/say';

const OUT = path.join(REPO_ROOT, 'tmp/wake');

const [slot, ...names] = process.argv.slice(2);
if (slot === undefined || names.length === 0) {
  throw new Error('Usage: pnpm artifact:wake <slot> <a creature’s name>…');
}
const BACKEND = backendOf(slot);

const { hung } = wallsOf(await told(BACKEND, LEDGER_PATH));
const creatures = await Promise.all(
  names.map(async (named) => {
    const creature = CREATURES.find(({ name }) => name === named);
    if (creature === undefined) throw new Error(`No creature is a ${named}`);
    if (!hung.some((each) => isPinnedThere(creature, each))) {
      throw new Error(`${slot} does not hang what ${named} climbs out of`);
    }
    return {
      ...creature,
      drawing: await shownIn(BACKEND, creature.restroom),
    };
  }),
);

const { wakings } = await packed(slot, creatures, OUT);
for (const { name, link } of wakings) say(`${name}: ${link}`);
