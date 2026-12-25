import type { Change, Link } from '../../draft';
import type { ChangeGene } from '../../genes';
import { HANDMADE_CHANGES } from './changes-by-hand';
import { ARRANGED_CHANGES } from './changes-by-others';

export const CHANGE_LINKS: Record<ChangeGene, Link<Change>> = {
  ...HANDMADE_CHANGES,
  ...ARRANGED_CHANGES,
};
