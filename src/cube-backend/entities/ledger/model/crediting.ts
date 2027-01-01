import type { OpenLedger } from './ledger';

export function credited(
  { ledger, write }: OpenLedger,
  account: string,
  cubles: number,
): void {
  const pocket = ledger.pocketOf(account);
  write({ ...pocket, balance: pocket.balance + cubles });
}
