/**
 * The CV's addresses read: every one there is, the framing, language and page
 * each means, a part left out falling back to its default, and the metadata
 * there. How an address is spelled is `entities/cv`'s.
 */

export { generateCvMetadata } from './lib/cv-metadata';
export {
  cvAddressDefaults,
  cvSegmentParams,
  parseCvSegments,
  type WithOptionalCvSegments,
} from './lib/cv-route-params';
