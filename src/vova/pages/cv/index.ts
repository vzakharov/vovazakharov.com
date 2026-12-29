/**
 * The CV as a reader opens it: the sheet and the longer profile under it, at
 * every address they answer. What they say, and in which framing, is
 * `entities/cv`'s.
 */

export { generateCvMetadata } from './route';
export {
  cvAddressDefaults,
  cvSegmentParams,
  parseCvSegments,
  type WithOptionalCvSegments,
} from './route';
export { CvPage } from './sheet';
