import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

const ARCADE_PATH = '/cube/arcade';

export const arcadeMetadata = constructMetadata({
  title: 'Arcade',
  description:
    'An endless row of arcade machines, no two with the same game. The further you walk, the stranger they get, and some cannot be won.',
  path: ARCADE_PATH,
  hidden: true,
});
