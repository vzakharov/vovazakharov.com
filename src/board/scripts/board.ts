/**
 * The board's tooling. The repo holds the truth, a YAML file per board and one
 * per zone in the directory of the same name beside it, with the images
 * (`features/filing` says which item lives where).
 *
 *   board refile <board.yaml>         each item into the file it belongs in
 *   board pdf <board.yaml> [<pdf>]    the whole board on one PDF page
 *                                     (default tmp/board/<name>.pdf)
 *     --light                         smaller pictures, for a phone
 *     --density <n>                   at most n picture pixels per board pixel
 *     --quality <1-100>               the pictures' JPEG quality, 80 by default
 *     --origin <url>                  the board's site, already up there
 *
 * `pdf` prints a board from its page on the site, off a dev server of its own
 * unless `--origin` names one.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';

import {
  boardAddress,
  readBoardFiles,
  refiled,
} from '@/board/features/filing/index.no-browser';

import { LIGHT, printPdf } from './lib/print-pdf.ts';

import { withPageServer } from '@/kernel/scripts/lib/page-server';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/**
 * Every item put in the file it belongs in. Every text is formatted and every
 * directory made before the first write, so a failure leaves no file
 * half-split.
 */
async function refile(board: string): Promise<void> {
  const written = refiled(board, await readBoardFiles(board));
  const formatted = await Promise.all(
    [...written].map(async ([file, text]) => {
      const options = { ...(await resolveConfig(file)), filepath: file };
      await mkdir(path.dirname(file), { recursive: true });
      return [file, await format(text, options)] as const;
    }),
  );
  await Promise.all(
    formatted.map(async ([file, text]) => writeFile(file, text, 'utf8')),
  );
  process.stdout.write(
    `${written.size} files rewritten: ${[...written.keys()].map((file) => path.relative(REPO_ROOT, file)).join(', ') || 'none'}\n`,
  );
}

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    light: { type: 'boolean', default: false },
    density: { type: 'string' },
    quality: { type: 'string' },
    origin: { type: 'string' },
  },
});
const [command, first, second] = positionals;
const at = (arg: string | undefined, what: string): string => {
  if (arg === undefined)
    throw new Error(`missing ${what}; see the usage atop board.ts`);
  return path.resolve(arg);
};

/** Where a board's PDF goes unless told otherwise. */
const defaultPdf = (board: string): string =>
  path.join(REPO_ROOT, 'tmp/board', `${path.basename(board, '.yaml')}.pdf`);

/** The site whose router mounts the boards. */
const SITE = 'vova';

/** Hands `print` the page to print `board` from, up for as long as it runs. */
async function withBoardPage(
  board: string,
  origin: string | undefined,
  print: (page: URL) => Promise<void>,
): Promise<void> {
  // A site's dev server starts in the site's directory.
  process.chdir(path.join(REPO_ROOT, 'sites', SITE));
  await withPageServer(
    origin === undefined
      ? { serve: 'dev', site: SITE }
      : { serve: 'url', origin },
    async (running) =>
      print(new URL(boardAddress(path.basename(board, '.yaml')), running)),
  );
}

switch (command ?? '') {
  case 'pdf': {
    const board = at(first, '<board>');
    const pdf = second === undefined ? defaultPdf(board) : path.resolve(second);
    await mkdir(path.dirname(pdf), { recursive: true });
    const { light, origin, ...detail } = options;
    await withBoardPage(board, origin, async (page) => {
      const printed = await printPdf(page, pdf, {
        ...(light ? LIGHT : {}),
        ...detail,
      });
      process.stdout.write(`wrote ${pdf} (${printed})\n`);
    });
    break;
  }
  case 'refile': {
    await refile(at(first, '<board>'));
    break;
  }
  default: {
    throw new Error(
      `unknown command ${String(command)}; see the usage atop board.ts`,
    );
  }
}
