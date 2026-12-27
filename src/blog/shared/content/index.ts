/**
 * The site's written collections: where each document lives, what its
 * frontmatter may say, and the document itself read, compiled from Markdown or
 * LaTeX, and put in a feed. A collection that says more than an article does,
 * as songs and cases do, keeps its schema in the app that owns it.
 */

export { author } from './authors';
export {
  type CollectionId,
  collectionListingRoute,
  collectionRoute,
  COLLECTIONS,
  collectionsForSite,
  documentName,
  type DocumentRef,
  documentRoute,
  FEATURED_CASE_STUDY_ROUTE,
  isTranslated,
  localizedRoute,
  resolveAuthoredUrl,
  type Slugged,
  type Variant,
  VARIANTS,
  type WithCollectionId,
} from './collections';
export {
  documentDateTime,
  documentMonth,
  formatDocumentDate,
  formatDocumentMonth,
} from './document-date';
export {
  type ContentDocument,
  isListed,
  listAllDocuments,
  listDocuments,
  listPrimaryDocuments,
  loadDocument,
  loadProse,
  type ProseSource,
  type ServedAsAuthored,
  siblingVariants,
  type WithContentDocument,
} from './documents';
export {
  feedEntries,
  type FeedEntry,
  type FeedSource,
  findFeed,
  listFeeds,
} from './feeds';
export { firstImage } from './first-image';
export {
  articleCollection,
  type ArticleFrontmatter,
  type BaseFrontmatter,
  baseFrontmatterSchema,
  type Collection,
  filedDate,
  type Source,
  type WithFrontmatter,
} from './frontmatter';
export { intrinsicDimensions } from './image-dimensions';
export { MUSIC_ROUTE } from './music-route';
export {
  type DocumentCard,
  type Headlined,
  renderDocument,
  renderPrimaryDocuments,
  renderProse,
  type WithContentTree,
  type WithHeadings,
  type WithReadingMinutes,
} from './render';
export { researchUrl } from './tex/paper-source';
export { translatedData } from './translations';
