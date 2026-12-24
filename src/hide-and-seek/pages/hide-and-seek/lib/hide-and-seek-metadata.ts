import 'server-only';

import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import COPY from '../config/messages/en.json';

const HIDE_AND_SEEK_PATH = '/cube/hide-and-seek';

export const hideAndSeekMetadata = constructMetadata({
  title: COPY.name,
  description: COPY.about,
  path: HIDE_AND_SEEK_PATH,
});
