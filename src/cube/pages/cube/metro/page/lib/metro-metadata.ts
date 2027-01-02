import { pick } from '@/kernel/shared/lib/collections';
import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import COPY from '../config/messages/en.json';

const METRO_PATH = '/cube/metro';

export const metroMetadata = constructMetadata({
  ...pick(COPY, 'title', 'description'),
  path: METRO_PATH,
});
