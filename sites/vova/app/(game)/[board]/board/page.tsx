export {
  BoardPage as default,
  generateMetadata,
  boardParams as generateStaticParams,
  viewport,
} from '@/board/pages/board/index.server-only';

// The export holds the boards listed and no other name.
// Next reads this off the route module itself.
export const dynamicParams = false;
