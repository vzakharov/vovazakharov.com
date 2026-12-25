import type { PerilGene } from '../config/genes';
import type { Extra } from '../lib/gene';
import { DANGERS } from './dangers';
import { FOES } from './foes';

export const PERIL_WRITERS: Record<PerilGene, Extra> = { ...FOES, ...DANGERS };
