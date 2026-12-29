import { SITE_CONFIG } from '@/kernel/shared/config';

import type { ArticleSlots } from '@/blog/shared/article-slots';
import type { ArticleFrontmatter } from '@/blog/shared/content';

import { PlateLabel, plateNumber } from '../../plate';
import { MayaByline } from './maya-byline';

/** An entry's additions to the article page: its plate number, and her byline. */
export const mayaSlots: ArticleSlots<ArticleFrontmatter> = ({
  slug,
  locale = SITE_CONFIG.locale,
}) => {
  const number = plateNumber(slug, locale);

  return {
    eyebrow: number !== undefined && <PlateLabel {...{ number, locale }} />,
    byline: <MayaByline {...{ locale }} />,
  };
};
