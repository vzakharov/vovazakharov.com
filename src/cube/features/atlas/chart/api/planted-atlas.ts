import { keeping } from '@/cube/shared/keeping';
import { planted } from '@/cube/entities/world';

import { type Atlas, openAtlas, type WorldNames } from './store';

/** The world's records go by its seed; the preview filed some by the seed and maze 2568062. */
const NAMES: WorldNames = [planted.seed, `${planted.seed}:2568062`];

let opened: Atlas | null = null;

/** The map of the planted world, one for the page: every drawing of it shows what any of them takes in. */
export const plantedAtlas = (): Atlas => (opened ??= openAtlas(NAMES, keeping));
