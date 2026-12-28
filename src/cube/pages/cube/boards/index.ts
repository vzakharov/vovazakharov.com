/**
 * What the rooms have to read or look at, painted on a canvas: signs, posters,
 * plaques, the badges players wear, a drawing pinned up. A sheet of paper and
 * the ink on it are drawn by `paper`, a poster by the `poster` entity; the
 * canvases become textures in `mesh`.
 */

export { formatLength } from './lib/figures';
export { badgeBoards } from './ui/badge-board';
export { hintBoards } from './ui/hint-board';
export { pinnedAt } from './ui/pinned-board';
export { type Plaques, plaquesAt } from './ui/plaque-board';
export { drawPoster, POSTER } from './ui/poster-board';
export { signBoards, type SignCopy } from './ui/sign-board';
