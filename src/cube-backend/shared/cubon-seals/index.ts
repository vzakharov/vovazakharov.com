/**
 * What the server's secret does for cubons: seals the links they are passed on
 * by, and signs for the ones granted. The restroom and the pens of a cubon are
 * the cube's own `cubons`.
 */

export {
  GRANT_REFUSALS,
  grantIn,
  type Granting,
  grantingSchema,
  type GrantRefusal,
  signedGrant,
} from './granting';
export { type Seals, sealsUnder } from './seals';
