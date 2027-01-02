/**
 * What hangs in the rooms to be read, painted on a canvas: signs, posters,
 * plaques, badges, drawings. A station's boards are `stations`'; the sheets
 * of paper and their ink, `paper`'s.
 */

export { formatLength } from './lib/figures';
export { badgeBoards } from './ui/badge-board';
export { BOARD_WIDE, letteredBoard } from './ui/board-canvas';
export { hintBoards } from './ui/hint-board';
export { pinnedAt } from './ui/pinned-board';
export { type Plaques, plaquesAt } from './ui/plaque-board';
export { drawPoster, POSTER } from './ui/poster-board';
export { signBoards, type SignCopy } from './ui/sign-board';
