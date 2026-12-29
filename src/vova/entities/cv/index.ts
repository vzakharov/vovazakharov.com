/**
 * The CV before it is laid out: its two framings, `cto` and `dev`, the words
 * and the offer of each, the addresses they answer at, and the most pages its
 * print may run to. The pages themselves are `pages/cv`.
 */

export {
  cvMessages,
  type CvPageCopy,
  type WithCaseStudy,
} from './model/cv-messages';
export {
  leadsWithProof,
  OFFER_BLOCKS,
  type OfferBlock,
  type OfferHeadline,
  offerHeadline,
} from './model/cv-offer';
export {
  CV_ADDRESS_SEGMENTS,
  CV_SUBPAGES,
  type CvAddress,
  cvCardPath,
  cvPath,
  cvRoutes,
  type CvSubpage,
} from './model/cv-urls';
export {
  CV_PAGE_CEILING,
  CV_VARIANTS,
  type CvEdition,
  type CvVariant,
  DEFAULT_CV_VARIANT,
} from './model/cv-variants';
