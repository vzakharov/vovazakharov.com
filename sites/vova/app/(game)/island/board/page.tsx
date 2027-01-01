import { hostedBoard } from '@/board/pages/board/index.server-only';

const { Page, metadata, viewport } = await hostedBoard('island');

export { metadata, viewport };
export default Page;
