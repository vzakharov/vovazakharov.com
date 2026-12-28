/**
 * Prints every printable page to a PDF at that page's own URL plus an
 * extension: each document and its cuts beside the markdown they were authored
 * as (`/case-studies/playgram.mini.pdf`), and whatever a site adds of its own —
 * vova's CV once per framing and language (`/cv/cto/en.pdf`). Each printing
 * site's `scripts/render-pdf.ts` is the entry.
 *
 * A static export has no request-time renderer, so the alternative to a file
 * produced ahead of the request is no PDF at all. It is each page's existing
 * print stylesheet that is printed, not a layout of its own.
 *
 * **The PDFs are build artifacts.** The deploy runs this after `next build`
 * with `--from-out` and copies what it produces into `out/`, so the `.pdf` link
 * a page always emits answers 404 in a tree where this has not run —
 * `.claude/rules/content.md` carries the whole contract.
 *
 * A render that says the same thing as the file already there keeps that file's
 * bytes, which is what lets a restored cache stay a cache rather than churn.
 *
 *   pnpm content:pdf <site>                     # spawn a dev server and print from it
 *   pnpm content:pdf <site> --origin <url>      # print from a server already up
 *   pnpm content:pdf <site> --from-out          # print from `out/`, as the deploy does
 *   pnpm content:pdf <site> --from-out --check  # report staleness, write nothing
 *
 * **Only `--from-out` can tell what drifted**, since it goes by the exported
 * page itself (`page-hash.ts`). A run off a server prints every page, and
 * leaves each to be printed again off the export.
 *
 * One run serves one site, because it is entered in that site's directory —
 * which is what `public/`, `out/` and the dev server it spawns all resolve
 * against.
 */

/* eslint-disable no-console -- stdout is this script's interface: progress,
   the `--check` staleness report, and the prune log are what a human runs it
   for. The rule stays `error` in the app, where a stray log ships to a user. */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { PUBLIC_DIR } from '@/kernel/shared/config/index.node-safe';
import { contentHash } from '@/kernel/shared/lib/content-hash';
import type { Routed } from '@/kernel/shared/typings';

import { isDocumentFile } from '@/blog/shared/content/index.node-safe';

import {
  CONTENT_DIRS,
  contentFiles,
  PRINTABLE_CONTENT_DIRS,
} from './content-tree.ts';
import { runHeadless } from './headless-run.ts';
import { pageHash } from './page-hash.ts';
import { sameRender } from './same-render.ts';

import { flag, given } from '@/kernel/scripts/lib/argv';
import { findChromium } from '@/kernel/scripts/lib/chromium';
import {
  type PrintOrigin,
  withPrintOrigin,
} from '@/kernel/scripts/lib/print-origin';
import {
  type ManifestRoots,
  type Renderable,
  runRenderJob,
} from '@/kernel/scripts/lib/render-manifest';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { RENDERED_SITE } from '@/kernel/scripts/lib/site-tree';

/** A page's PDF, and the route it is printed from. */
export type Printable = Renderable & Routed;

/** Records what each PDF was printed from, beside the PDF it describes. */
const MANIFEST_NAME = 'pdf-renders.json';

/**
 * How a page is printed, which the page cannot say of itself. A change to any
 * of these reprints every PDF on every site.
 */
const PRINTER_SOURCES = [
  'src/blog/scripts/lib/print-job.ts',
  'src/blog/scripts/lib/headless-run.ts',
  'src/kernel/scripts/lib/chromium.ts',
  'src/kernel/scripts/lib/print-origin.ts',
];

/** How long one try at a print gets, the route's first compile included. */
const PRINT_TIMEOUT_MS = 60_000;

/**
 * How many pages print at once. Each print is a Chromium of its own, and they
 * share one server, so a collection of any size stays within this.
 */
const PRINT_WORKERS = Math.min(4, os.availableParallelism());

/**
 * Each printable collection's PDFs. The route is the output path's own place
 * under `public/`, minus the extension — which is the whole of the rule this
 * pipeline rests on.
 */
function documentPrintables(): Printable[] {
  return contentFiles(isDocumentFile, PRINTABLE_CONTENT_DIRS).map(
    (documentPath) => {
      const stem = documentPath.replace(/\.md$/, '');

      return {
        route: `/${path.relative(PUBLIC_DIR, stem)}`,
        outputPath: `${stem}.pdf`,
      };
    },
  );
}

/**
 * The flags that pick a print origin; the default is what a hand-run render
 * wants. The export prints with scripts blocked because `page-hash.ts` leaves
 * them out: a PDF holding what one drew would outlive any change to it.
 */
function printOrigin(): PrintOrigin {
  if (given('origin')) {
    const url = flag('origin');

    if (url === undefined || url.startsWith('-')) {
      throw new Error(
        '`--origin` needs a URL, e.g. `--origin http://localhost:3000`.',
      );
    }

    return { serve: 'url', origin: url.replace(/\/+$/, '') };
  }

  return given('from-out')
    ? {
        serve: 'export',
        dir: path.join(process.cwd(), 'out'),
        blockScripts: true,
      }
    : { serve: 'dev', site: RENDERED_SITE };
}

/** Gives each page the hash that says whether its PDF drifted, where there is an export to read it off. */
function withSourceHashes(
  printables: Printable[],
  origin: PrintOrigin,
): Printable[] {
  if (origin.serve !== 'export') return printables;

  const printer = PRINTER_SOURCES.map((source) =>
    fs.readFileSync(path.join(REPO_ROOT, source), 'utf8'),
  );

  return printables.map((printable) => ({
    ...printable,
    sourceHash: contentHash(
      [pageHash(origin.dir, printable.route), ...printer].join('\n'),
    ),
  }));
}

/**
 * One worker, taking the next printable whenever it is free. A shared queue
 * rather than a fixed split, so a slow page holds back only itself.
 */
async function drain(
  queue: Printable[],
  print: (printable: Printable) => Promise<void>,
): Promise<void> {
  const next = queue.shift();

  if (next === undefined) return;

  await print(next);

  return drain(queue, print);
}

/**
 * `--no-pdf-header-footer` is deliberate. Chrome's default footer prints the
 * URL it fetched — the server's `localhost` — and the CLI cannot override it,
 * since `footerTemplate` belongs to the DevTools protocol rather than the flag
 * surface. That text also carries no `ToUnicode` map, so it is neither
 * selectable nor searchable. The page prints its own canonical URL instead.
 */
async function printRoute(
  { route, outputPath }: Printable,
  origin: string,
  chromium: string,
): Promise<void> {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const previous = fs.existsSync(outputPath)
    ? fs.readFileSync(outputPath)
    : undefined;

  await runHeadless({
    chromium,
    args: [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--no-pdf-header-footer',
      // Never add `--virtual-time-budget`: the print waits for the page's fonts
      // and images without it, and from a cold disk cache about one print in a
      // hundred hangs waiting for the budget to run out.
      //
      // The print waits for every request the page makes, so a host that never
      // answers would hang it: off a dev server, the analytics tracker's.
      // Nothing that prints comes from off-site.
      `--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE ${new URL(origin).hostname}`,
      `--print-to-pdf=${outputPath}`,
      `${origin}${route}`,
    ],
    task: `Printing ${route}`,
    limitMs: PRINT_TIMEOUT_MS,
    // GitHub's spelling of a warning, so a hang shows on a run that passed;
    // `scripts/vet.sh` prints it too.
    onRetry: (timeout) => {
      console.log(
        `::warning title=A print hung once::${timeout} Trying once more.`,
      );
    },
  });

  // Chromium does not always exit non-zero on a page it could not print, and
  // an unwritten file would otherwise pass as a render and ship as a 404.
  if (!fs.existsSync(outputPath)) {
    throw new Error(`Printing ${route} wrote no file at ${outputPath}.`);
  }

  const relative = path.relative(REPO_ROOT, outputPath);

  if (
    previous !== undefined &&
    sameRender(previous, fs.readFileSync(outputPath))
  ) {
    // Restoring the previous bytes skips the write, not the bookkeeping:
    // `runRenderJob` records the new source hash either way.
    fs.writeFileSync(outputPath, previous);
    console.log(`  kept ${relative} — the render is unchanged`);
    return;
  }

  console.log(`  rendered ${relative} from ${route}`);
}

async function printAll(
  stale: Printable[],
  choice: PrintOrigin,
): Promise<void> {
  const chromium = findChromium();
  const queue = [...stale];

  await withPrintOrigin(choice, async (origin) => {
    await Promise.all(
      Array.from({ length: Math.min(PRINT_WORKERS, queue.length) }, async () =>
        drain(queue, async (printable) =>
          printRoute(printable, origin, chromium),
        ),
      ),
    );
  });
}

export type PrintRun = ManifestRoots & {
  printables: Printable[];
  /** Runs on every run but a `--check`, one that had nothing to print included. */
  onRendered?: () => void;
};

/** Prints whichever of `printables` drifted since its last render. */
export async function renderPrintables({
  printables,
  manifestDirs,
  onRendered,
}: PrintRun): Promise<void> {
  const check = given('check');
  const origin = printOrigin();

  if (check && origin.serve !== 'export') {
    throw new Error(
      '`--check` compares each PDF with the exported page, so it needs `--from-out`.',
    );
  }

  await runRenderJob(
    {
      label: 'page PDF',
      manifestName: MANIFEST_NAME,
      isOutput: (name) => name.endsWith('.pdf'),
      manifestDirs,
      entries: withSourceHashes(printables, origin),
      render: async (stale) => printAll(stale, origin),
    },
    check,
  );

  if (!check) onRendered?.();
}

/**
 * Prints the site's documents, and the pages of its own it passes: `printables`
 * outside the content tree, under `manifestDirs`.
 */
export async function renderPdfs({
  printables = [],
  manifestDirs = [],
  onRendered,
}: Partial<PrintRun> = {}): Promise<void> {
  await renderPrintables({
    printables: [...documentPrintables(), ...printables],
    manifestDirs: [...CONTENT_DIRS, ...manifestDirs],
    onRendered,
  });
}
