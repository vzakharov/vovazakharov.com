import { keeping } from '@/cube/shared/keeping';
import { isPortal, planted } from '@/cube/entities/world';

import { floorPlan } from '../model/floor-plan';
import { type Atlas, type MapNames, openAtlas } from './store';

/**
 * The first maze's map goes by the seed alone. Another maze picked for the world
 * adds the name of the one it takes the place of.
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
