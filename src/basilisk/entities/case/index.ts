/**
 * A case on the docket: its place in the filing order, last filed first, the
 * stamp of its grade, its seal, and what it adds to the article page. What a
 * case's file may say is basilisk's `shared/content`.
 */

export { assertUniqueCases } from './lib/assert-unique-cases';
export { byFilingOrder } from './lib/by-filing-order';
export {
  caseSealFile,
  caseSealPath,
  caseSealSvg,
  SEAL_CUTS,
} from './lib/case-seal';
export { caseSlots } from './ui/case-slots';
export { aggravations, GradeStamp } from './ui/grade-stamp';
