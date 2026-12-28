/**
 * What the page tells of a payment: the tax a price brings with it, what was
 * just paid and is left, how the asking went. The dialog that sells a room is
 * `offer`; the price tag is `prompts`'; what things cost is `world`'s.
 */

export { SpentLine, type WithTold } from './ui/spent-line';
export { AndTax, TaxToo, type WithAndTax } from './ui/tax-too';
export {
  type Asking,
  type Denials,
  useAsked,
  type WithDenials,
} from './ui/use-asked';
