import 'server-only';

import { PAGE_ROUTES } from '@/kernel/shared/config';
import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

export const tsimDemoMetadata = constructMetadata({
  title: 'There’s something inside me',
  description:
    'Race through the brain of a small language model. The first one across puts the next word in the sky. A playable sketch.',
  path: PAGE_ROUTES.tsimDemo,
});
