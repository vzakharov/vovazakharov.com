import 'server-only';

import type { Viewport } from 'next';
import path from 'node:path';

import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import { hostedBoard } from '@/board/widgets/viewer/index.server-only';

/** The board's file, from the site's directory, which every build is entered in. */
const BOARD = path.join(
  process.cwd(),
  '../../src/cube-board/app/config/cube.yaml',
);

const { Board, files, title, address } = await hostedBoard(BOARD);

export const CubeBoardPage = Board;
export const cubeBoardFiles = files;

export const cubeBoardMetadata = constructMetadata({
  title,
  path: address,
  hidden: true,
});

/** Under the notch and the home bar too, which the toolbar keeps clear of. */
export const cubeBoardViewport: Viewport = { viewportFit: 'cover' };
