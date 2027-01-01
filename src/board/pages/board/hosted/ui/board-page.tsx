import 'server-only';

import type { Metadata, Viewport } from 'next';

import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import { readItems, readTitle } from '@/board/features/filing/index.no-browser';
import { pictureSizes } from '@/board/features/pictures/index.server-only';

import { BoardViewer } from '../../canvas/index.ts';
import { hostedBoard, type WithBoard } from '../api/hosted-board.ts';
import { FACES } from '../config/fonts.ts';

type BoardPageProps = Readonly<{ params: Promise<WithBoard> }>;

/** Under the notch and the home bar too, which the toolbar keeps clear of. */
export const viewport: Viewport = { viewportFit: 'cover' };

/** Unlisted: a board is for whoever has its address. */
export async function generateMetadata({
  params,
}: BoardPageProps): Promise<Metadata> {
  const { board, address } = await hostedBoard((await params).board);
  return constructMetadata({
    title: await readTitle(board),
    path: address,
    hidden: true,
  });
}

export async function BoardPage({ params }: BoardPageProps) {
  const { board, address, pictures } = await hostedBoard((await params).board);
  return (
    <BoardViewer
      {...{ address }}
      items={await readItems(board)}
      pictures={await pictureSizes(pictures)}
      faces={FACES}
    />
  );
}
