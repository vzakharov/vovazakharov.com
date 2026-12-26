import 'server-only';

import rehypeShiki from '@shikijs/rehype';
import type { Element, Root as HastRoot } from 'hast';
import type { Root as MdastRoot } from 'mdast';
import path from 'node:path';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import remarkDirective from 'remark-directive';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import type { BuiltinLanguage } from 'shiki';
import { unified } from 'unified';
import { CONTINUE, SKIP, visit } from 'unist-util-visit';

import { keptIn } from '@/kernel/shared/cache';
import { getAbsoluteUrl, SITE_CONFIG } from '@/kernel/shared/config';
import type { Locale } from '@/kernel/shared/i18n';
import type {
  MaybeTitled,
  Titled,
  WithId,
  WithText,
} from '@/kernel/shared/typings';

import { COLLECTIONS, type Variant } from './collections';
import {
  type ContentDocument,
  isListed,
  listPrimaryDocuments,
  type ProseSource,
  siblingVariants,
  type WithContentDocument,
} from './documents';
import {
  type BaseFrontmatter,
  type Collection,
  frontmatterTitle,
} from './frontmatter';
import { hastText } from './hast-text';
import { rehypeContentLinks } from './plugins/rehype-content-links';
import { rehypeEndMark } from './plugins/rehype-end-mark';
import { rehypeImageDimensions } from './plugins/rehype-image-dimensions';
import { rehypeImageLayout } from './plugins/rehype-image-layout';
import { rehypeMediaEmbeds } from './plugins/rehype-media-embeds';
import { rehypeMermaid } from './plugins/rehype-mermaid';
import { rehypePrintRaster } from './plugins/rehype-print-raster';
import { rehypeTableScroll } from './plugins/rehype-table-scroll';
import {
  isRepeatedBlock,
  remarkContentDirectives,
} from './plugins/remark-content-directives';
import { paperTree, REFERENCES_CLASS } from './tex/paper-tree';

/** Words per minute, for the reading-time estimate. */
const READING_SPEED = 220;

/** Fence languages the content uses. An unlisted one falls back to plain text. */
const CODE_LANGUAGES: BuiltinLanguage[] = [
  'bash',
  'css',
  'html',
  'js',
  'json',
  'markdown',
  'python',
  'ts',
  'tsx',
  'yaml',
];

type Heading = WithId &
  WithText & {
    /** 1 for a part divider, 2 for a section inside one. */
    depth: 1 | 2;
  };

export type WithHeadings = { headings: Heading[] };

/**
 * Through `rehype-raw`, so it holds no `raw` nodes — `toJsxRuntime` throws on
 * one.
 */
export type WithContentTree = { tree: HastRoot };

export type WithReadingMinutes = { readingMinutes: number };

type WithWordCount = { wordCount: number };

/**
 * What a reader sees above the body: the document's leading `# ` heading,
 * lifted out of it, and how long the prose takes.
 */
export type Headlined = Titled & WithReadingMinutes;

export type RenderedDocument = WithContentTree &
  Headlined &
  WithHeadings &
  WithWordCount;

type ExtractTitleAndCountCollected = MaybeTitled & WithWordCount;

function wordsIn(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Lifts the leading `# ` heading out of the body and counts the prose. The
 * article header renders that heading, so leaving it in shows the title twice.
 */
function extractTitleAndCount(collected: ExtractTitleAndCountCollected) {
  return () => (tree: MdastRoot) => {
    const index = tree.children.findIndex(
      (node) => node.type === 'heading' && node.depth === 1,
    );

    if (index !== -1) {
      const [heading] = tree.children.splice(index, 1);
      const words: string[] = [];

      if (heading) visit(heading, 'text', (node) => words.push(node.value));
      collected.title = words.join('').trim();
    }

    // Fenced code and raw HTML are not prose, and a pull quote is prose the
    // reader meets twice, so none of the three counts toward reading time.
    visit(tree, (node) => {
      if (node.type === 'code' || node.type === 'html' || isRepeatedBlock(node))
        return SKIP;
      if (node.type === 'text' || node.type === 'inlineCode') {
        collected.wordCount += wordsIn(node.value);
      }

      return CONTINUE;
    });
  };
}

/** Runs after `rehype-slug`, so every heading already has the id it links to. */
function collectHeadings(collected: WithHeadings) {
  return () => (tree: HastRoot) => {
    visit(tree, 'element', (node: Element) => {
      const depth = node.tagName === 'h1' ? 1 : node.tagName === 'h2' ? 2 : 0;
      const id = node.properties.id;

      if (depth === 0 || typeof id !== 'string') return;

      collected.headings.push({ id, text: hastText(node), depth });
    });
  };
}

type Collected = ExtractTitleAndCountCollected & WithHeadings;

async function markdownTree(
  { body, fileName }: ProseSource,
  collected: Collected,
): Promise<HastRoot> {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    // Before the conversion, so the directive nodes are still themselves when
    // the count decides to skip them.
    .use(extractTitleAndCount(collected))
    .use(remarkContentDirectives, fileName)
    .use(remarkRehype, { allowDangerousHtml: true });

  return processor.run(processor.parse(body), body);
}

/** A paper's tree, its title and the words of its paragraphs collected on the way. */
function texTree(
  { body, fileName }: ProseSource,
  collected: Collected,
): HastRoot {
  const { title, tree } = paperTree(body, path.parse(fileName).name);

  collected.title = title;
  visit(tree, 'element', (node) => {
    const { className } = node.properties;

    if (Array.isArray(className) && className.includes(REFERENCES_CLASS))
      return SKIP;

    if (node.tagName === 'p' || node.tagName === 'li') {
      collected.wordCount += wordsIn(hastText(node));
      return SKIP;
    }

    return CONTINUE;
  });

  return tree;
}

async function compile(
  source: ProseSource,
  collected: Collected,
): Promise<HastRoot> {
  const { collection, authored, body, fileName } = source;
  const { seal } = SITE_CONFIG;

  const processor = unified()
    // First-party content, authored in this repo and reviewed alongside the
    // code, so raw HTML passes through unsanitized — nothing here is
    // user-submitted, and a sanitizer would only strip the author's own markup.
    .use(rehypeRaw)
    .use(rehypeSlug)
    .use(collectHeadings(collected))
    .use(rehypeAutolinkHeadings, { behavior: 'wrap' })
    .use(rehypeContentLinks, { collection, fileName })
    .use(rehypeMediaEmbeds)
    // Before the image pass, so the diagrams it produces are sized like any
    // other image and do not collapse the page until their SVG loads.
    .use(rehypeMermaid, { sourceUrl: getAbsoluteUrl(authored.href) })
    .use(rehypeImageDimensions, fileName)
    .use(rehypeImageLayout)
    .use(rehypeTableScroll)
    .use(rehypeShiki, {
      themes: { light: 'github-light', dark: 'github-dark' },
      // CSS-variable output, so one render serves both themes.
      defaultColor: false,
      fallbackLanguage: 'text',
      langs: CODE_LANGUAGES,
    })
    // After the highlighter, which reads a code block's text whole.
    .use(rehypePrintRaster);

  if (seal !== undefined) processor.use(rehypeEndMark, { seal });

  // `run` rather than `process`: the pipeline has no compiler, the tree itself
  // being what the page renders.
  return processor.run(
    COLLECTIONS[collection].authoredIn === 'tex'
      ? texTree(source, collected)
      : await markdownTree(source, collected),
    body,
  );
}

function emptyCollected(): Collected {
  return { title: undefined, wordCount: 0, headings: [] };
}

async function render(document: ContentDocument): Promise<RenderedDocument> {
  const { fileName, frontmatter } = document;
  const collected = emptyCollected();
  const tree = await compile(document, collected);

  // A collection that titles its documents in frontmatter is titled from there;
  // everywhere else the document's own heading or `\title` is the one copy.
  const title = collected.title ?? frontmatterTitle(frontmatter);
  const { headings, wordCount } = collected;

  if (title === undefined || title.length === 0) {
    throw new Error(
      `${fileName} has no leading \`# \` heading or \`\\title\` to use as its title.`,
    );
  }

  return {
    tree,
    title,
    headings,
    wordCount,
    readingMinutes: Math.max(1, Math.round(wordCount / READING_SPEED)),
  };
}

/**
 * Prose set under a heading its page writes itself. A `# ` heading in it would
 * be lifted out as a title nothing shows, so one fails the build instead.
 */
export async function renderProse(
  source: ProseSource,
): Promise<WithContentTree> {
  const collected = emptyCollected();
  const tree = await compile(source, collected);

  if (collected.title !== undefined) {
    throw new Error(
      `${source.fileName} has a \`# \` heading; its page titles it, so the heading would be dropped.`,
    );
  }

  return { tree };
}

const cache = new Map<string, Promise<RenderedDocument>>();

/**
 * Renders a document, memoized per process — several pages want the same one.
 * The body is part of the key because a dev server is one process for as long
 * as it runs, and an edited file would otherwise keep its first render.
 */
export async function renderDocument(
  document: ContentDocument,
): Promise<RenderedDocument> {
  const key = `${document.collection}:${document.fileName}:${document.locale ?? ''}:${document.body}`;
  return keptIn(cache, key, async () => render(document));
}

export type DocumentCard<F extends BaseFrontmatter = BaseFrontmatter> =
  WithContentDocument<F> & {
    rendered: RenderedDocument;
    /** The shorter cuts that exist beside it, in `VARIANTS` order. */
    variants: Variant[];
  };

/**
 * The listed full documents of a collection, rendered — what a list of cards needs.
 * Rendering just to read a title is free: `renderDocument` memoizes.
 */
export async function renderPrimaryDocuments<F extends BaseFrontmatter>(
  collection: Collection<F>,
  locale?: Locale,
): Promise<Array<DocumentCard<F>>> {
  return Promise.all(
    listPrimaryDocuments(collection, locale)
      .filter((document) => isListed(document))
      .map(async (document) => ({
        document,
        rendered: await renderDocument(document),
        variants: siblingVariants(collection.id, document.slug),
      })),
  );
}
