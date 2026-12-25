import type { ChangeGene } from '../config/genes';
import type { Change } from '../lib/draft';
import type { Link } from '../lib/gene';
import { HANDMADE_CHANGES } from './changes-by-hand';
import { ARRANGED_CHANGES } from './changes-by-others';

export const CHANGE_LINKS: Record<ChangeGene, Link<Change>> = {
  ...HANDMADE_CHANGES,
  ...ARRANGED_CHANGES,
};
