import type { Write } from '../../draft';
import type { AimGene } from '../../genes';
import { RIVAL_AIMS } from './aims-against';
import { CHANGING_AIMS } from './aims-changing';
import { LASTING_AIMS } from './aims-lasting';
import { PLACING_AIMS } from './aims-placing';

export const AIM_WRITERS: Record<AimGene, Write> = {
  ...CHANGING_AIMS,
  ...PLACING_AIMS,
  ...LASTING_AIMS,
  ...RIVAL_AIMS,
};
