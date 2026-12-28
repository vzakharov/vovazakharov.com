import { pick } from '@/kernel/shared/lib/collections';
import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import { SIGNED_IN_PATH } from '@/cube/shared/backend-protocol';

import COPY from '../config/messages/en.json';

export const signedInMetadata = constructMetadata({
  ...pick(COPY, 'title'),
  path: SIGNED_IN_PATH,
  hidden: true,
});
