#!/usr/bin/env tsx

/**
 * vovazakharov.com's PDFs: the core's documents, and the CV once per framing
 * and language, at the page's canonical address plus an extension.
 * `src/blog/scripts/lib/print-job.ts` carries the contract.
 *
 *   pnpm content:pdf vova --cv-pages --from-out  # hold the CV to its page ceiling
 *
 * **The CV is held to `CV_PAGE_CEILING`** wherever it prints: a render that
 * leaves any edition past it fails. `--cv-pages` is that render for the CV
 * alone, which the vet run takes over the last deploy's PDFs, so a branch that
 * changes nothing the CV is printed from has its pages counted and starts no
 * browser.
 */

/* eslint-disable no-console -- stdout is this script's interface: the ceiling
   report is what a human runs it for. The rule stays `error` in the app, where
   a stray log ships to a user. */

import fs from 'node:fs';
import path from 'node:path';

import { PUBLIC_DIR } from '@/kernel/shared/config/index.node-safe';
import { routing } from '@/kernel/shared/i18n';

import { CV_PAGE_CEILING, CV_VARIANTS, cvPath } from '@/vova/entities/cv';

import { pdfPageCount } from './lib/pdf-pages.ts';

import {
  hashFiles,
  PRINT_SOURCES,
  type Printable,
  type PrintRun,
  renderPdfs,
  renderPrintables,
  sourceFiles,
} from '@/blog/scripts/lib/print-job';
import { given } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** What shapes the CV's printed page; its own language's catalogue is added per printable. */
const CV_SOURCES = ['src/vova/pages/cv', 'src/vova/entities/cv'];

/**
 * The CV's PDF per framing and language. Only the printable's own catalogue is
 * hashed, so rewording the English leaves the Russian print alone.
 */
function cvPrintables(): Printable[] {
  const shared = sourceFiles(PRINT_SOURCES, CV_SOURCES);

  return CV_VARIANTS.flatMap((variant) =>
    routing.locales.map((locale) => {
      const route = cvPath(variant, locale);

      return {
        route,
        outputPath: path.join(PUBLIC_DIR, `${route}.pdf`),
        sourceHash: hashFiles([
          ...shared,
          path.join(REPO_ROOT, `src/vova/shared/i18n/messages/${locale}.json`),
        ]),
      };
    }),
  );
}

/** Throws naming every CV print past the ceiling, so one run reports them all. */
function holdCvToCeiling(prints: Printable[]): void {
  if (prints.length === 0) return;

  const over = prints
    .map(({ route, outputPath }) => ({
      route,
      pages: pdfPageCount(fs.readFileSync(outputPath), outputPath),
    }))
    .filter(({ pages }) => pages > CV_PAGE_CEILING);

  if (over.length > 0) {
    throw new Error(
      `The CV prints past its ${CV_PAGE_CEILING}-page ceiling: ${over
        .map(({ route, pages }) => `${route} (${pages} pages)`)
        .join(', ')}.`,
    );
  }

  console.log(
    `${prints.length} CV PDF(s) within the ${CV_PAGE_CEILING}-page ceiling.`,
  );
}

const printables = cvPrintables();
const cv: PrintRun = {
  printables,
  // The CV's renders sit outside the content tree, so its root is walked
  // too — otherwise a pruned render's manifest is never found.
  manifestDirs: [path.join(PUBLIC_DIR, cvPath())],
  onRendered: () => {
    holdCvToCeiling(printables);
  },
};

await (given('cv-pages') ? renderPrintables(cv) : renderPdfs(cv));
