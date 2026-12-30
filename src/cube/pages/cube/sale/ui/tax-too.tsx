import { fillSlots } from '@/kernel/shared/i18n';

import type { Priced } from '@/cube/shared/backend-protocol';
import { Cubles, type WithCubles } from '@/cube/entities/cuble';
import { dueIn } from '@/cube/features/link';
import { useTold } from '@/cube/widgets/session';

import { taxToo } from '../lib/tax-too';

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
  const told = useTold();
  const balance = told.purse?.balance ?? null;
  return <AndTax tax={taxToo(dueIn(told), balance, price)} {...worded} />;
}
