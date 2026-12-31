/** The board's page and the files beside it, for the Artifact tool, for a disk and for the site. */
import { build as esbuild } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { compileAsync } from 'sass';

import type { Item } from '@/board/entities/item';

import { ICONS, iconsOf, ifMissing, imagesOf, readItems } from './board-dir.ts';
import { decodeTitle } from './board-file.ts';
import { boardDir } from './board-files.ts';
import { copiesFile, copyNotice, parseCopies } from './copies.ts';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const STYLESHEET = path.join(
  import.meta.dirname,
  '../../app/styles/board.scss',
);
/** The page's entry, bundled from `src/` so the `@/` alias resolves. */
const ENTRY = `import { startBoard } from '@/board/pages/board';\nawait startBoard();\n`;
const FONTS =
  'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Caveat:wght@500;700&family=Shantell+Sans:wght@400;600&family=Fraunces:opsz,wght@9..144,600&display=swap';

/** `</` inside inline script or JSON would close its tag early. */
const inline = (text: string): string => text.replaceAll('</', String.raw`<\/`);

async function bundle(): Promise<string> {
  const result = await esbuild({
    stdin: {
      contents: ENTRY,
      resolveDir: REPO_ROOT,
      loader: 'ts',
      sourcefile: 'board-entry.ts',
    },
    tsconfig: path.join(REPO_ROOT, 'tsconfig.json'),
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    minify: true,
    logLevel: 'warning',
  });
  const [script] = result.outputFiles;
  if (script === undefined) throw new Error('esbuild produced no output');
  return script.text;
}

const TOOLBAR = `
<div id="toolbar">
  <div class="group">
    <button id="tool-fit" type="button" title="Show everything">Fit</button>
    <button id="tool-out" type="button" title="Zoom out">−</button>
    <button id="tool-in" type="button" title="Zoom in">+</button>
    <button id="tool-fresh" class="fresh" type="button" title="Go to what was added last, one by one" hidden>New</button>
  </div>
  <div id="find" class="group">
    <input id="find-text" type="search" placeholder="Find" aria-label="Find text on the board" title="Find (Ctrl+F); Enter for the next, Shift+Enter for the one before" autocomplete="off" spellcheck="false">
    <span id="find-count" aria-live="polite" hidden></span>
    <button id="find-prev" type="button" title="The match before (Shift+Enter)" aria-label="The match before">‹</button>
    <button id="find-next" type="button" title="The next match (Enter)" aria-label="The next match">›</button>
  </div>
  <div class="group edit-only">
    <button id="tool-sticky" type="button" title="Add a sticky (or double-click the board)">Sticky</button>
    <button id="tool-text" type="button" title="Add a heading">Text</button>
    <button id="tool-zone" type="button" title="Add a zone">Zone</button>
    <button id="tool-line" type="button" title="Join two items: click one, then the other">Line</button>
    <button id="tool-image" type="button" title="Add an image (or paste one)">Image</button>
    <button id="tool-delete" type="button" title="Delete the selected item">Delete</button>
  </div>
  <div id="colors" class="group edit-only" hidden></div>
  <span id="status" role="status"></span>
  <input id="image-file" type="file" accept="image/*" hidden>
</div>`;

/** Text safe inside an element; the title is the only author text the page writes outside its JSON. */
const escaped = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

function page(
  title: string,
  items: readonly Item[],
  script: string,
  css: string,
): string {
  return `<title>${escaped(title)}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>${css}</style>
<div id="stage">
  <div id="camera">
    <svg id="line-hits" aria-hidden="true"></svg>
    <div id="world"></div>
    <svg id="lines" aria-hidden="true"></svg>
  </div>
</div>
${TOOLBAR}
<script type="application/json" id="board-data">${inline(JSON.stringify(items))}</script>
<script type="module">${inline(script)}</script>
`;
}

/**
 * The page script's ceiling, items and styles left out so a board may grow.
 * One named `import { z }` reaching the page bundles every zod locale (see the
 * item model), and nothing else would notice.
 */
const SCRIPT_BUDGET_KB = 120;

const wrapped = (body: string, head = ''): string =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${head}</head><body>${body}</body></html>\n`;

/** The page's body, and what it holds in words. */
async function compose(board: string): Promise<{ html: string; said: string }> {
  const [title, items, script, css] = await Promise.all([
    readFile(board, 'utf8').then((text) => decodeTitle(text)),
    readItems(board),
    bundle(),
    compileAsync(STYLESHEET, { style: 'compressed' }).then(
      (sheet) => sheet.css,
    ),
  ]);
  const kb = Math.round(Buffer.byteLength(script) / 1024);
  if (kb > SCRIPT_BUDGET_KB)
    throw new Error(
      `the page's script is ${kb} KB, over its ${SCRIPT_BUDGET_KB} KB budget: look for a dependency the bundle took whole`,
    );
  const html = page(title, items, script, css);
  return {
    html,
    said: `${items.length} items, ${Math.round(html.length / 1024)} KB`,
  };
}

/** Writes `pages` into `out` with the board's pictures and icons beside them, and says so. */
async function writeOut(
  board: string,
  out: string,
  pages: Readonly<Record<string, string>>,
  said: string,
): Promise<void> {
  await mkdir(path.join(out, 'images'), { recursive: true });
  await Promise.all(
    Object.entries(pages).map(async ([name, html]) =>
      writeFile(path.join(out, name), html),
    ),
  );
  const images = await imagesOf(board);
  await Promise.all(
    images.map(async (name) =>
      copyFile(
        path.join(boardDir(board), name),
        path.join(out, 'images', name),
      ),
    ),
  );
  const icons = await iconsOf(board);
  if (icons.length > 0) await mkdir(path.join(out, ICONS), { recursive: true });
  await Promise.all(
    icons.map(async (name) =>
      copyFile(
        path.join(boardDir(board), ICONS, name),
        path.join(out, ICONS, name),
      ),
    ),
  );
  process.stdout.write(
    `wrote ${path.relative(REPO_ROOT, out)}/index.html (${said}, ${images.length} images, ${icons.length} icons)\n`,
  );
}

/** The page for the Artifact tool, `index.html`, and for a browser opening it from disk, `local.html`. */
export async function buildBoard(board: string, out: string): Promise<void> {
  const { html, said } = await compose(board);
  await writeOut(
    board,
    out,
    { 'index.html': html, 'local.html': wrapped(html) },
    said,
  );
  const copies = copiesFile(board);
  const listed = await readFile(copies, 'utf8').catch(ifMissing(undefined));
  if (listed === undefined) return;
  process.stdout.write(
    `${copyNotice(
      parseCopies(listed),
      process.env['CLAUDE_CODE_ORGANIZATION_UUID'],
      path.relative(REPO_ROOT, copies),
    )}\n`,
  );
}

const UNLISTED = '<meta name="robots" content="noindex">';

/** The page as a site serves it from the directory `out`, asking search engines to leave it out. */
export async function hostBoard(board: string, out: string): Promise<void> {
  const { html, said } = await compose(board);
  await writeOut(board, out, { 'index.html': wrapped(html, UNLISTED) }, said);
}
