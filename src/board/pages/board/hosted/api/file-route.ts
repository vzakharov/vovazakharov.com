import 'server-only';

import type { ServedFile } from '@/board/features/pictures/index.server-only';

import { boardParams, hostedBoard, type WithBoard } from './hosted-board.ts';

type FileParams = WithBoard & ServedFile;

/** Every file of every board, as the router's `[board]/board/[folder]/[file]`. */
export async function fileParams(): Promise<FileParams[]> {
  const listed = await Promise.all(
    (await boardParams()).map(async ({ board }) => {
      const { files } = await hostedBoard(board);
      return (await files.list()).map((file) => ({ board, ...file }));
    }),
  );
  return listed.flat();
}

type GETProps = { params: Promise<FileParams> };

export async function GET(
  _request: Request,
  { params }: GETProps,
): Promise<Response> {
  const { board, ...file } = await params;
  const { files } = await hostedBoard(board);
  return files.respond(file);
}
