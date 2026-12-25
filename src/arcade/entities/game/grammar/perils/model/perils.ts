import type { Extra } from '../../draft';
import type { PerilGene } from '../../genes';
import { DANGERS } from './dangers';
import { FOES } from './foes';

export const PERIL_WRITERS: Record<PerilGene, Extra> = { ...FOES, ...DANGERS };
