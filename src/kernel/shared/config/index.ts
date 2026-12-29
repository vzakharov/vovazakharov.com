/**
 * The site being built: its id, its settings, and the absolute and printed
 * addresses made from them.
 */

export { REPOSITORY_URL } from './repository';
export {
  absoluteUrl,
  getAbsoluteUrl,
  isOffSite,
  pageFile,
  printedUrl,
  SITE_CONFIG,
  SITE_ID,
} from './resolved-site';
export {
  ANALYTICS_SCRIPT_URL,
  AUTHOR_URL,
  PAGE_ROUTES,
  siteConfig,
  type SiteImage,
  type WithAvatar,
  withoutScheme,
} from './site-config';
export { type SiteId, type WithSiteId } from './site-ids';
export { TECH_STACKS } from './tech-stacks';
