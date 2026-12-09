import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

/** Linked from nowhere and kept out of the sitemap and the index while it is built. */
const CUBE_PATH = '/cube';

/** Google's consent screen names the sign-in's app this, so the page must too. */
export const cubeMetadata = constructMetadata({
  title: 'The Cube',
  description:
    'A game in the browser: a cube of rooms on an island, one world for everyone in it.',
  path: CUBE_PATH,
  hidden: true,
});
