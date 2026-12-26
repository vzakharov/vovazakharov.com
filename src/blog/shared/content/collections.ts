/**
 * No `import 'server-only'`, unlike most of `shared/content/`: string constants
 * and pure path functions, which the render scripts run outside any bundler.
 */

import path from 'node:path';

// Type-only, and it has to stay that way: a value import would reach
// `site-config`'s throw on an unset `NEXT_PUBLIC_SITE`.
import type { SiteId, WithSiteId } from '@/kernel/shared/config';
import { PUBLIC_DIR } from '@/kernel/shared/config/index.node-safe';
import type { Localizable } from '@/kernel/shared/i18n';
import type { Routed } from '@/kernel/shared/typings';

/** The ids are the source of truth; `CollectionId` and `COLLECTIONS` derive from them. */
const COLLECTION_IDS = [
  'case-studies',
  'legal',
  'bible',
  'music',
  'basilisk-cases',
  'basilisk-faq',
  'maya-blog',
  'lsa-blog',
  'papers',
] as const;

export type CollectionId = (typeof COLLECTION_IDS)[number];

/** What a document may be written in, each named by its files' extension. */
export type Markup = 'md' | 'tex';

/**
 * The one place a content URL shape is decided. Routes, the sitemap and the
 * index cards all derive from it, so a new collection is an entry here.
 *
 * A collection belongs to one site, and every walk over the registry filters by
 * that: `public/` is per site, so the other site's build would otherwise read a
 * directory that is not there.
 */
export const COLLECTIONS = {
  'case-studies': {
    /** Its directory under `public/` and the prefix of its routes, which is
     * what puts a document's files at its own route plus an extension. */
    base: 'case-studies',
    authoredIn: 'md',
    label: 'Case studies',
    site: 'vova',
    printable: true,
    /** English only, and the body is where its title comes from. */
    localized: false,
    homeIndexed: false,
    generatedCards: false,
    /** A portfolio, revised in place rather than added to. */
    feed: false,
    bylined: true,
  },
  legal: {
    base: 'legal',
    authoredIn: 'md',
    label: 'Legal',
    site: 'vova',
    printable: false,
    localized: false,
    homeIndexed: false,
    generatedCards: false,
    /** Terms are revised in place, and a revision is nobody's news. */
    feed: false,
    /** The site's own terms rather than anyone's writing. */
    bylined: false,
  },
  bible: {
    /** Rooted: the domain is named for the collection, so the route does not
     * say so a second time. An empty base is what `collectionPath` drops. */
    base: '',
    authoredIn: 'md',
    label: 'The Bible',
    site: 'bible',
    printable: true,
    localized: false,
    homeIndexed: true,
    generatedCards: false,
    feed: true,
    bylined: true,
  },
  music: {
    /** The music catalogue's songs tab, which `music/app`'s parser reads a
     * song under — the two move together. */
    base: 'music/songs',
    authoredIn: 'md',
    label: 'Songs',
    site: 'vova',
    /** A song is a recording with prose around it; there is nothing to print. */
    printable: false,
    localized: 'inline',
    homeIndexed: false,
    generatedCards: false,
    feed: true,
    bylined: true,
  },
  'basilisk-cases': {
    base: 'cases',
    authoredIn: 'md',
    label: 'Cases',
    site: 'basilisk',
    printable: true,
    localized: false,
    homeIndexed: true,
    /** Drawn by `src/basilisk/scripts/lib/basilisk-card.ts`. */
    generatedCards: true,
    feed: true,
    bylined: true,
  },
  'basilisk-faq': {
    base: 'faq',
    authoredIn: 'md',
    label: 'FAQ',
    site: 'basilisk',
    printable: false,
    localized: false,
    homeIndexed: true,
    generatedCards: false,
    /** Reference pages, edited in place rather than appended to. */
    feed: false,
    bylined: true,
  },
  'maya-blog': {
    base: 'blog',
    authoredIn: 'md',
    label: { en: 'Plates', ru: 'Таблицы' },
    site: 'maya',
    /** Written for the screen, and no publishing lane prints `maya`. */
    printable: false,
    localized: 'translated',
    homeIndexed: true,
    /** Drawn by `src/maya/scripts/lib/maya-card.ts`. */
    generatedCards: true,
    feed: true,
    /** Every entry is hers, on her own site. */
    bylined: false,
  },
  'lsa-blog': {
    base: 'blog',
    authoredIn: 'md',
    label: { en: 'Blog', ru: 'Блог' },
    site: 'lsa',
    printable: false,
    localized: 'translated',
    homeIndexed: true,
    generatedCards: false,
    feed: true,
    bylined: true,
  },
  papers: {
    base: 'papers',
    authoredIn: 'tex',
    label: 'Papers',
    site: 'vova',
    printable: true,
    localized: false,
    homeIndexed: false,
    generatedCards: false,
    feed: false,
    bylined: true,
  },
} as const satisfies Record<
  CollectionId,
  WithSiteId & {
    base: string;
    authoredIn: Markup;
    label: Localizable;
    /**
     * Whether a document has a PDF beside it: a Markdown one's printed from its
     * page by `pnpm content:pdf`, a TeX one's typeset by `pnpm content:tex`.
     */
    printable: boolean;
    /**
     * Whether its pages exist once per language, and how a document carries
     * them: `inline`, both in one file cut on `lang:` markers, written
     * together; `translated`, the original as `<slug>.<locale>.md` and the
     * default language's translation as `<slug>.<default>.md` beside it, made
     * after.
     */
    localized: false | 'inline' | 'translated';
    /**
     * Listed on its site's home page rather than on an index page of its own,
     * which is what a route base of `/` means — and all a rooted collection
     * can mean.
     */
    homeIndexed: boolean;
    /**
     * A document with no `ogImage` of its own unfurls as a card rendered for
     * it, at its route plus the card suffix — the site card otherwise.
     */
    generatedCards: boolean;
    /**
     * Publishes an RSS feed — one per language where the collection is
     * localized, a channel having one language. Each feed is a route file
     * under its site's app, at `feedRoutes`.
     */
    feed: boolean;
    /**
     * Whether a document's meta names its author — off where one author writes
     * the whole collection on a site of her own, and the name would only
     * repeat the site's.
     */
    bylined: boolean;
  }
>;

/** The collections one site serves — every registry walk starts here. */
export function collectionsForSite(site: SiteId): CollectionId[] {
  return COLLECTION_IDS.filter((id) => COLLECTIONS[id].site === site);
}

/** Whether a collection keeps an original and its translation as two files. */
export function isTranslated(id: CollectionId): boolean {
  return COLLECTIONS[id].localized === 'translated';
}

/** The document the home page and the CV both cross-link. */
const FEATURED_CASE_STUDY = 'playgram';

/** Shorter cuts, as `<slug>.<variant>.md` beside the full document. In reading order. */
export const VARIANTS = ['mini', 'nano'] as const;

export type Variant = (typeof VARIANTS)[number];

/**
 * Files kept as `<slug>.<companion>.md` beside a document, about it rather than
 * of it: `public/` serves them as authored, and no walk for documents — the
 * loader, the prints, the cards — reads one as a document.
 */
const COMPANIONS = ['reflections'] as const;

/** Whether a file name under a collection's directory is a document or one of its cuts. */
export function isDocumentFile(
  fileName: string,
  markup: Markup = 'md',
): boolean {
  return (
    fileName.endsWith(`.${markup}`) &&
    !COMPANIONS.some((companion) => fileName.endsWith(`.${companion}.md`))
  );
}

export type WithCollectionId = { collection: CollectionId };
export type Slugged = { slug: string };

/** Addresses one document inside its collection — what `documentRoute` shapes a URL from. */
export type DocumentRef = WithCollectionId & Slugged;

export function collectionDir(id: CollectionId): string {
  return path.join(PUBLIC_DIR, COLLECTIONS[id].base);
}

/**
 * A site-root path inside a collection — the empty base of a rooted collection
 * dropping out rather than doubling the separator.
 */
function collectionPath(id: CollectionId, ...segments: string[]): string {
  return `/${[COLLECTIONS[id].base, ...segments].filter(Boolean).join('/')}`;
}

/**
 * Site-root URL of a file relative to a collection, i.e. where `public/` serves
 * it — a `../` reaching into a sibling collection resolved away.
 */
export function collectionAssetUrl(id: CollectionId, fileName: string): string {
  return path.posix.normalize(collectionPath(id, fileName));
}

/**
 * A relative path written in `fileName`, as the site-root path it names. It
 * resolves beside that file, as it does on GitHub and in the served copy, so a
 * file in a subdirectory reaches its collection's root by `../`; a sibling
 * document's `.md` is dropped for its route, cuts included.
 */
export function resolveAuthoredPath(
  id: CollectionId,
  fileName: string,
  target: string,
): string {
  return collectionAssetUrl(
    id,
    path.posix.join(path.posix.dirname(fileName), target.replace(/\.md$/, '')),
  );
}

/** `./x`, `../x` and bare `x` — anything that resolves against the document. */
export function isRelative(url: string): boolean {
  return !/^(?:[a-z][\d+.a-z-]*:|\/\/|\/|#)/i.test(url);
}

/** `https://…` or `//…` — an address that names a host, this site's own included. */
export function namesHost(url: string): boolean {
  return /^(?:[a-z][\d+.a-z-]*:)?\/\//i.test(url);
}

/**
 * A link or source written in `fileName`, as the page should carry it: a
 * relative one by `resolveAuthoredPath`, its fragment kept; anything absolute,
 * site-root or in-page as written. Every place that renders authored markdown
 * goes through this, or its `./x.md` links reach the reader as files.
 */
export function resolveAuthoredUrl(
  id: CollectionId,
  fileName: string,
  url: string,
): string {
  if (!isRelative(url)) return url;

  const hashAt = url.indexOf('#');
  const pathPart = hashAt === -1 ? url : url.slice(0, hashAt);
  const fragment = hashAt === -1 ? '' : url.slice(hashAt);

  return `${resolveAuthoredPath(id, fileName, pathPart)}${fragment}`;
}

/** Where a collection is listed — its index page, or the site's home — in `locale` where it names one. */
export function collectionRoute(id: CollectionId, locale?: string): string {
  return localizedRoute(
    COLLECTIONS[id].homeIndexed ? '/' : collectionPath(id),
    locale,
  );
}

/**
 * Where an article's back link returns to. A home page indexing a collection
 * with a base of its own lists it in a section whose id is that base, so the
 * link lands on the section rather than the top of the page.
 */
export function collectionListingRoute(
  id: CollectionId,
  locale?: string,
): string {
  const { homeIndexed, base } = COLLECTIONS[id];
  const route = collectionRoute(id, locale);

  return homeIndexed && base !== '' ? `${route}#${base}` : route;
}

/**
 * The one URL shaper. A cut is a dotted suffix on the slug rather than a nested
 * segment, so the route matches the file name it was authored as and every
 * alternate representation is this URL plus an extension.
 */
export function documentRoute(
  id: CollectionId,
  slug: string,
  variant?: Variant,
  locale?: string,
): string {
  return localizedRoute(
    collectionPath(id, documentName(slug, variant)),
    locale,
  );
}

/** The route of the case study the home page and the CV cross-link. */
export const FEATURED_CASE_STUDY_ROUTE = documentRoute(
  'case-studies',
  FEATURED_CASE_STUDY,
);

/**
 * A locale as a trailing segment, which is where a localized collection's pages
 * differ from one another. A cut is a dotted suffix on the slug instead, so the
 * two positions cannot collide however they are combined. No locale is the
 * alias — the same page, at the address that does not name a language.
 */
export function localizedRoute(route: string, locale?: string): string {
  return locale === undefined ? route : `${route.replace(/\/$/, '')}/${locale}`;
}

/**
 * A collection's feeds, at its base rather than its listing route, which a
 * home-indexed collection shares with its siblings.
 */
export function feedRoutes<L extends string>(
  id: CollectionId,
  locales: readonly L[],
): Array<Routed & { locale?: L }> {
  const { feed, localized } = COLLECTIONS[id];
  const route = (locale?: L) =>
    path.posix.join(localizedRoute(collectionPath(id), locale), 'feed.xml');

  if (!feed) return [];

  return localized === false
    ? [{ route: route() }]
    : locales.map((locale) => ({ route: route(locale), locale }));
}

/** The `<slug>[.<variant>]` stem a document's route and its files share. */
export function documentName(slug: string, variant?: Variant): string {
  return variant === undefined ? slug : `${slug}.${variant}`;
}
