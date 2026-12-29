import { undoes } from '@/cube-backend/entities/ledger';
import type { Beings } from '@/cube-backend/features/beings';
import type { Floor } from '@/cube-backend/features/orders';

/**
 * Has nothing be left of `account` at `now`: all they changed is as it was
 * before, and the beings they set alight go home. Runs inside one transaction.
 */
export function forgets(
  floor: Floor,
  beings: Beings,
  account: string,
  now: number,
): void {
  const { ledger, struck, owed } = floor;
  undoes(floor, account);
  beings.release(account, now);
  ledger.drop(account);
  struck.delete(account);
  owed.delete(account);
}
