import { pick } from '@/kernel/shared/lib/collections';
import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import { COPY } from '../../words';

const CREATURES_PATH = '/cube/creatures';

export const creaturesMetadata = constructMetadata({
  ...pick(COPY, 'title', 'description'),
  path: CREATURES_PATH,
});
