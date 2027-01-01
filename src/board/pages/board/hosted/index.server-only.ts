/**
 * The board read from its files at build time, and the files served beside its
 * page.
 */

export { fileParams, GET } from './api/file-route.ts';
export { boardParams } from './api/hosted-board.ts';
export { BoardPage, generateMetadata, viewport } from './ui/board-page.tsx';
