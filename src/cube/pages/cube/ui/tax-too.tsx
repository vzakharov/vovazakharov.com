import { fillSlots } from '@/kernel/shared/i18n';

import type { Priced } from '@/cube/shared/backend-protocol';

import { taxToo } from '../lib/tax-too';
import { Cubles, type WithCubles } from './cubles-mark';
import { useTold } from './use-world';

/** What a price is worded by, where a tax may be taken with it. */
export type WithAndTax = WithCubles & {
  /** What the tax goes by there, `{tax}` its sum. */
  andTax: string;
};

/** A tax taken with a price, as it goes after that price; nothing for null. */
export const AndTax = ({
  tax,
  andTax,
  cubles: label,
}: WithAndTax & { tax: number | null }) =>
  tax !== null && (
    <> {fillSlots(andTax, { tax: <Cubles sum={tax} {...{ label }} /> })}</>
  );

/** The tax that a press costing `price` takes from the player as well, if it does. */
export function TaxToo({ price, ...worded }: WithAndTax & Priced) {
  const { owed, purse } = useTold();
  return (
    <AndTax tax={taxToo(owed, purse?.balance ?? null, price)} {...worded} />
  );
}
