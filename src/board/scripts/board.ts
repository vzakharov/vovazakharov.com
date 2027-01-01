/**
 * The board's tooling. The repo holds the truth, a YAML file per board and one
 * per zone in the directory of the same name beside it, with the images
 * (`features/filing` says which item lives where). A board with a
 * `copies.json` beside it is also published as an artifact, whose `db` adds
 * live edits that `sync` folds back into those files.
 *
 *   board build <board.yaml> [<out>]           page into <out> (default tmp/board/<name>)
 *   board sync <board.yaml> <rows> [<assets>]  db rows → the board's files
 *   board refile <board.yaml>                  each item into the file it belongs in
 *   board snapshot <out> <png>                 the built page, fitted, as a PNG
 *   board pdf <board.yaml> [<pdf>]             the whole board on one PDF page
 *                                              (default tmp/board/<name>.pdf)
 *     --light                                  smaller pictures, for a phone
 *     --density <n>                            at most n picture pixels per board pixel
 *     --quality <1-100>                        the pictures' JPEG quality, 80 by default
 *     --origin <url>                           a served board's site, already up there
 *
 * `pdf` prints a board with a `served.json` beside it from its page on that
 * site, off a dev server of its own unless `--origin` names one, and any other
 * from the page `build` writes.
 *
 * `build` writes `index.html` for the Artifact tool, which wraps it in a
 * document skeleton, and `local.html`, the same page already wrapped, for a
 * browser opening it from disk, and prints which artifact is this claude.ai
 * account's copy of a published board (`lib/copies.ts`). `sync` reads
 * `<rows>/items/<id>.json` as the `ArtifactData` tool's `list` with `out_dir`
 * writes them; an uploaded image's row names its asset, which must already sit
 * in `<assets>` as `<asset id>.*` (the Artifact tool's `read` with `path`
 * fetches it).
 */
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { z } from 'zod';

import { type Item, newerThan, parseDbRow } from '@/board/entities/item';
import {
  boardDir,
  type BoardFiles,
  decodeBoardFiles,
  entries,
  IMAGES,
  readBoardFiles,
  readServed,
  writeBoardFiles,
} from '@/board/features/filing/index.no-browser';

import { buildBoard } from './lib/build-board.ts';
import { failOnRussian } from './lib/cyrillic.ts';
import { LIGHT, printPdf } from './lib/print-pdf.ts';
import { snapshot } from './lib/snapshot.ts';

import { withPageServer } from '@/kernel/scripts/lib/page-server';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

async function jsonFiles(dir: string): Promise<string[]> {
  const names = await entries(dir);
  return names.filter((name) => name.endsWith('.json')).toSorted();
}

const BLOB = /^\/_blob\/([\da-f]{32})$/;

/** An uploaded image's row, pointed at its copy among the board's images. */
async function localiseImage(
  item: Item,
  board: string,
  assets: string | undefined,
): Promise<Item> {
  if (item.kind !== 'image') return item;
  const asset = BLOB.exec(item.src)?.[1];
  if (asset === undefined) return item;
  const found =
    assets === undefined
      ? undefined
      : (await readdir(assets)).find((name) => name.startsWith(`${asset}.`));
  if (found === undefined || assets === undefined)
    throw new Error(
      `image ${item.id} is asset ${asset}: fetch it into <assets> as ${asset}.<ext> first`,
    );
  await mkdir(boardDir(board), { recursive: true });
  await copyFile(path.join(assets, found), path.join(boardDir(board), found));
  return { ...item, src: `${IMAGES}/${found}` };
}

/** A row file as the `ArtifactData` tool writes it: the body, or the body under `data`. */
const rowFileSchema = z.union([
  z
    .object({ data: z.record(z.string(), z.unknown()) })
    .transform((row) => row.data),
  z.record(z.string(), z.unknown()),
]);

/**
 * Each file `writeBoardFiles` changed, formatted as the repo's prettier config
 * says. Every text is formatted and every directory made before the first
 * write, so a failure leaves no file half-split.
 */
async function writeBack(written: BoardFiles): Promise<void> {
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
}

/** Every item re-derived into its file; how the board is first split, and kept so. */
async function refile(board: string): Promise<void> {
  const files = await readBoardFiles(board);
  const written = writeBoardFiles(board, files, []);
  await writeBack(written);
  process.stdout.write(
    `${written.size} files rewritten: ${[...written.keys()].map((file) => path.relative(REPO_ROOT, file)).join(', ') || 'none'}\n`,
  );
}

async function sync(
  board: string,
  rowsDir: string,
  assets: string | undefined,
): Promise<void> {
  const dir = path.join(rowsDir, 'items');
  const rows = await Promise.all(
    (await jsonFiles(dir)).map(async (file) =>
      parseDbRow(
        path.basename(file, '.json'),
        rowFileSchema.parse(
          JSON.parse(await readFile(path.join(dir, file), 'utf8')),
        ),
      ),
    ),
  );
  const files = await readBoardFiles(board);
  const changed = newerThan(decodeBoardFiles(board, files), rows);
  const localised = await Promise.all(
    changed.map(async (item) => localiseImage(item, board, assets)),
  );
  const written = writeBoardFiles(board, files, localised);
  await writeBack(written);
  process.stdout.write(
    `${rows.length} rows, ${changed.length} newer than the repo: ${changed.map((item) => item.id).join(', ') || 'none'}\n`,
  );
  failOnRussian(
    written,
    'synced, so translate them in the YAML, quotes included',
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
const [command, first, second, third] = positionals;
const at = (arg: string | undefined, what: string): string => {
  if (arg === undefined)
    throw new Error(`missing ${what}; see the usage atop board.ts`);
  return path.resolve(arg);
};

/** Where a board's page and PDF go unless told otherwise. */
const defaultOut = (board: string): string =>
  path.join(REPO_ROOT, 'tmp/board', path.basename(board, '.yaml'));

/** Hands `print` the page to print `board` from, up for as long as it runs. */
async function withBoardPage(
  board: string,
  out: string,
  origin: string | undefined,
  print: (page: URL) => Promise<void>,
): Promise<void> {
  const served = await readServed(board);
  if (served === undefined) {
    await buildBoard(board, out);
    await print(pathToFileURL(path.join(out, 'local.html')));
    return;
  }
  const { site, address } = served;
  // A site's dev server starts in the site's directory.
  process.chdir(path.join(REPO_ROOT, 'sites', site));
  await withPageServer(
    origin === undefined ? { serve: 'dev', site } : { serve: 'url', origin },
    async (running) => print(new URL(address, running)),
  );
}

switch (command ?? '') {
  case 'build': {
    const board = at(first, '<board>');
    await buildBoard(
      board,
      second === undefined ? defaultOut(board) : path.resolve(second),
    );
    break;
  }
  case 'pdf': {
    const board = at(first, '<board>');
    const out = defaultOut(board);
    const pdf = second === undefined ? `${out}.pdf` : path.resolve(second);
    const { light, origin, ...detail } = options;
    await withBoardPage(board, out, origin, async (page) => {
      const printed = await printPdf(page, pdf, {
        ...(light ? LIGHT : {}),
        ...detail,
      });
      process.stdout.write(`wrote ${pdf} (${printed})\n`);
    });
    break;
  }
  case 'sync': {
    await sync(
      at(first, '<board>'),
      at(second, '<rows>'),
      third === undefined ? undefined : path.resolve(third),
    );
    break;
  }
  case 'refile': {
    await refile(at(first, '<board>'));
    break;
  }
  case 'snapshot': {
    snapshot(at(first, '<out>'), at(second, '<png>'));
    break;
  }
  default: {
    throw new Error(
      `unknown command ${String(command)}; see the usage atop board.ts`,
    );
  }
}
