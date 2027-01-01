import { hostedBoard } from '@/board/pages/board/index.server-only';

// `output: 'export'` has no request-time rendering, so the route must declare
// that it is written once at build time, and serves no file it did not list.
// Next reads both off the route module itself.
export const dynamic = 'force-static';
export const dynamicParams = false;

const { files } = await hostedBoard('island');

export const { GET, generateStaticParams } = files;
