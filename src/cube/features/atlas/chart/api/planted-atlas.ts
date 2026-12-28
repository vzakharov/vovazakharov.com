import { keeping } from '@/cube/shared/keeping';
import { isPortal, planted } from '@/cube/entities/world';

import { floorPlan } from '../model/floor-plan';
import { type Atlas, type MapNames, openAtlas } from './store';

/**
 * The maze as it is, then every one the world had before. Picking another adds
 * this one's name here by hand, or the maps made in it are never brought over.
 * The first maze's name is the seed alone.
 */
const NAMES: MapNames = [
  `${planted.seed}:${String(planted.maze)}`,
  planted.seed,
];

let opened: Atlas | null = null;

/** The map of the planted world, one for the page: every drawing of it shows what any of them takes in. */
export const plantedAtlas = (): Atlas =>
  (opened ??= openAtlas(
    NAMES,
    { ...floorPlan, isPortal: (door) => isPortal(door) },
    keeping,
  ));
