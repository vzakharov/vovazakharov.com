#!/usr/bin/env tsx

/**
 * Typesets every paper written in TeX: its PDF, the reference list its page
 * reads, and each of its plots as an image per colour scheme.
 *
 *   pnpm content:tex vova            # render what changed, prune what is gone
 *   pnpm content:tex vova --check    # report staleness, write nothing
 *
 * Run by hand when a paper changes, and commit what it writes: the build reads
 * the reference list and the images, so no runner needs a TeX installation.
 * Here it takes `latexmk`, `pdflatex` with pgfplots and natbib, and Poppler's
 * `pdftocairo`.
 */

/* eslint-disable no-console -- stdout is this script's interface: progress and
   the TeX log of a paper that does not compile. The rule stays `error` in the
   app, where a stray log ships to a user. */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { contentHash } from '@/kernel/shared/lib/content-hash';

import {
  bibliographyFile,
  collectionDir,
  COLLECTIONS,
  collectionsForSite,
  COLOR_SCHEMES,
  type ColorScheme,
  generatedDir,
  inlinePaper,
  isDocumentFile,
  plotNames,
  plotRender,
  plotSource,
} from '@/blog/shared/content/index.node-safe';

import {
  type Renderable,
  runRenderJob,
} from '@/kernel/scripts/lib/render-manifest';
import { filesUnder, RENDERED_SITE } from '@/kernel/scripts/lib/site-tree';

/** What a paper's PDF is typeset from; its scripts sit beside it and shape nothing directly. */
const SOURCE_EXTENSIONS = new Set(['.tex', '.bib', '.dat']);

/** A render, and the command that makes it once it is stale. */
type TexRender = Renderable & {
  /** Renders of one `job` come out of one run of it. */
  job: string;
  run: () => void;
};

/**
 * How many of the page's pixels a point of paper takes: prose is 16px there and
 * 11pt in a paper, and a drawing's lettering keeps its proportion to it.
 */
const PIXELS_PER_POINT = 16 / 11;

/** Poppler's SVG at the page's size, on one line. */
function pageSvg(svg: string): string {
  const root = svg
    // Its lettering is outlines, so no space between tags is text.
    .replaceAll(/>\s+</g, '><')
    .trim();

  return `${root.replace(
    /width="([\d.]+)" height="([\d.]+)"/,
    (_, ...sides: string[]) => {
      const [width, height] = sides.map((side) =>
        Math.round(Number(side) * PIXELS_PER_POINT),
      );

      return `width="${width}" height="${height}"`;
    },
  )}\n`;
}

/** One drawing on a page cut to it, in the colours of `scheme`. */
function plotDocument(slug: string, name: string, scheme: ColorScheme): string {
  return [
    ...(scheme === 'dark' ? [String.raw`\def\darkscheme{}`] : []),
    String.raw`\documentclass[11pt,border=2pt]{standalone}`,
    String.raw`\usepackage[T1]{fontenc}`,
    String.raw`\usepackage{lmodern}`,
    String.raw`\input{${slug}/plot-style}`,
    String.raw`\begin{document}`,
    String.raw`\input{${plotSource(slug, name)}}`,
    String.raw`\end{document}`,
    '',
  ].join('\n');
}

/**
 * Compiles `document` in a directory of its own, run from the papers' one, which
 * is where every path in a paper starts. Returns the path of the output,
 * less its extension.
 */
function typeset(dir: string, document: string): string {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tex-'));
  const stem = path.join(out, path.basename(document, '.tex'));

  try {
    execFileSync(
      'latexmk',
      [
        '-pdf',
        '-interaction=nonstopmode',
        '-halt-on-error',
        `-outdir=${out}`,
        document,
      ],
      {
        cwd: dir,
        stdio: 'pipe',
        // A plot's wrapper sits outside the papers' directory it draws from.
        env: { ...process.env, TEXINPUTS: `${dir}:`, BIBINPUTS: `${dir}:` },
      },
    );
  } catch (error) {
    if (fs.existsSync(`${stem}.log`)) {
      console.log(fs.readFileSync(`${stem}.log`, 'latin1').slice(-3000));
    }

    throw error;
  }

  return stem;
}

function hashOf(dir: string, files: string[], ...rest: string[]): string {
  const contents = files
    .toSorted()
    .map(
      (file) => `${path.relative(dir, file)}\n${fs.readFileSync(file, 'utf8')}`,
    );

  return contentHash([...contents, ...rest].join('\n'));
}

function paperRenders(dir: string, fileName: string): TexRender[] {
  const slug = path.basename(fileName, '.tex');
  const at = (relativePath: string) => path.join(dir, relativePath);
  const isRender = (file: string) => file === at(bibliographyFile(slug));
  const sources = [
    at(fileName),
    ...[slug, generatedDir(slug)]
      .map((name) => at(name))
      .filter((name) => fs.existsSync(name))
      .flatMap((name) => filesUnder(name))
      .filter((file) => SOURCE_EXTENSIONS.has(path.extname(file)))
      .filter((file) => !isRender(file)),
  ];
  const data = sources.filter((file) => path.extname(file) === '.dat');
  const paper = {
    job: slug,
    sourceHash: hashOf(dir, sources),
    run: () => {
      const stem = typeset(dir, fileName);

      fs.mkdirSync(at(generatedDir(slug)), { recursive: true });
      fs.copyFileSync(`${stem}.pdf`, at(`${slug}.pdf`));
      fs.copyFileSync(`${stem}.bbl`, at(bibliographyFile(slug)));
    },
  };
  const plots = plotNames(sourceText(at(fileName), slug, at)).flatMap((name) =>
    COLOR_SCHEMES.map((scheme) => {
      const outputPath = at(plotRender(slug, name, scheme));
      const document = plotDocument(slug, name, scheme);

      return {
        job: outputPath,
        outputPath,
        sourceHash: hashOf(
          dir,
          [at(plotSource(slug, name)), at(`${slug}/plot-style.tex`), ...data],
          document,
          String(PIXELS_PER_POINT),
        ),
        run: () => {
          const wrapper = path.join(
            fs.mkdtempSync(path.join(os.tmpdir(), 'plot-')),
            `${name}.tex`,
          );

          fs.writeFileSync(wrapper, document);

          const svg = execFileSync(
            'pdftocairo',
            ['-svg', `${typeset(dir, wrapper)}.pdf`, '-'],
            { encoding: 'utf8' },
          );

          fs.writeFileSync(outputPath, pageSvg(svg));
        },
      };
    }),
  );

  return [
    { ...paper, outputPath: at(`${slug}.pdf`) },
    { ...paper, outputPath: at(bibliographyFile(slug)) },
    ...plots,
  ];
}

/** The paper's own words, whatever it still lacks of the files a run generates. */
function sourceText(
  file: string,
  slug: string,
  at: (relativePath: string) => string,
): string {
  return inlinePaper(fs.readFileSync(file, 'utf8'), slug, (name) =>
    fs.existsSync(at(name)) ? fs.readFileSync(at(name), 'utf8') : '',
  );
}

function papers(dir: string): string[] {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((name) => isDocumentFile(name, 'tex'))
    : [];
}

const dirs = collectionsForSite(RENDERED_SITE)
  .filter((id) => COLLECTIONS[id].authoredIn === 'tex')
  .map((id) => collectionDir(id));

await runRenderJob<TexRender>(
  {
    label: 'TeX render',
    manifestName: 'tex-renders.json',
    manifestDirs: dirs.flatMap((dir) => [
      dir,
      // Named outright, since a walk of the tree passes over generated files.
      ...papers(dir).map((name) =>
        path.join(dir, generatedDir(path.basename(name, '.tex'))),
      ),
    ]),
    isOutput: (name) => /\.(?:pdf|bbl|(?:light|dark)\.svg)$/.test(name),
    entries: dirs.flatMap((dir) =>
      papers(dir).flatMap((name) => paperRenders(dir, name)),
    ),
    render: (stale) => {
      const jobs = new Map(stale.map(({ job, run }) => [job, run]));

      for (const [job, run] of jobs) {
        run();
        console.log(`  rendered ${path.basename(job)}`);
      }
    },
  },
  process.argv.includes('--check'),
);
