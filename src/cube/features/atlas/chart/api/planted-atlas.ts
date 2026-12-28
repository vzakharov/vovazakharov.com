import { keeping } from '@/cube/shared/keeping';
import { planted } from '@/cube/entities/world';

import { type Atlas, openAtlas } from './store';

let opened: Atlas | null = null;

/** The map of the planted world, one for the page: every drawing of it shows what any of them takes in. */
export const plantedAtlas = (): Atlas =>
  (opened ??= openAtlas(planted.seed, keeping));
