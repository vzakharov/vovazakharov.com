import { articleCollection } from '@/blog/shared/content';
import { articleRoute } from '@/blog/pages/article';

const { Page, generateMetadata, generateStaticParams } = articleRoute(
  articleCollection('legal'),
);

export { generateMetadata, generateStaticParams };
export default Page;
