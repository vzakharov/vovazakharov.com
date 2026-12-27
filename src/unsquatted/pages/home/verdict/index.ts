/**
 * Whether a domain is taken, by its registry's word, or by DNS where the
 * registry will not answer a browser: DNS can say no better than `maybe` free.
 * No verdict yet means the lookup is still running. How it is worded is
 * `verdict-label`'s.
 */

export { useVerdict, useVerdicts } from './lib/use-verdict';
export {
  registrable,
  type Release,
  type Verdict,
  type WithVerdict,
  type WithVerdicts,
} from './lib/verdict';
