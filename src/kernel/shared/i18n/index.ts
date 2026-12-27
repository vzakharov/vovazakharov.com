/**
 * The languages the sites are written in: which there are, how an address names
 * one by its last segment, and how a message is looked up and has its markup
 * put in. The messages themselves sit beside what shows them.
 */

export { catalogue } from './catalogue';
export { localeSegmentRoute } from './locale-segment-route';
export {
  addressLocale,
  byLocale,
  DEFAULT_LOCALE,
  inLocale,
  isLocale,
  type Locale,
  LOCALES,
  localeTailAddresses,
  type Localizable,
  type LocalizedUrl,
  type WithLocale,
  type WithOptionalLocale,
} from './locales';
export { MESSAGE_MARKDOWN } from './message-markdown';
export { fillSlots } from './message-slots';
export { routing } from './routing';
