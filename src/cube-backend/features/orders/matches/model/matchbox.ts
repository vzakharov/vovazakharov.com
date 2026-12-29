import type { Command, Denial } from '@/cube/shared/backend-protocol';
import { pocketed, purchaseOf, roomAt } from '@/cube/entities/world';

import { bought, type Floor, isBy, type Ready, settingAt } from '../../floor';

/**
 * Has a room's find. Each player takes the welcome matchbox for themselves, and
 * nothing but the box they then have says that they did: the ledger's `find`
 * would tell of everyone's.
 */
export async function taking(
  { room: key }: Extract<Command, { do: 'take' }>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, altered, write, lyingIn } = floor;
  const room = roomAt(key);
  const find = lyingIn(await settingAt(room));
  return (orderer) => {
    const { account, at } = orderer;
    if (!isBy(at, room)) return 'too-far';
    if (find === null) return 'nothing-there';
    const had = ledger.pocketOf(account).matchboxes;
    const isWelcome = find.isWelcome === true;
    const isTaken = isWelcome
      ? had.some((box) => box.room === key)
      : altered().taken.has(key);
    if (isTaken) return 'nothing-there';
    const got = pocketed(had, find);
    if (typeof got === 'string') return got;
    const { gained, matchboxes } = got;
    const receipt = bought(floor, orderer, purchaseOf(find, gained));
    if (typeof receipt === 'string') return receipt;
    write({ ...ledger.pocketOf(account), matchboxes });
    if (!isWelcome)
      write({ about: 'find', room: key, matches: gained, receipt });
    return null;
  };
}

/** Spends a match of `account`'s `box`, or says why they have none there. */
function struckFrom(
  { ledger, write }: Floor,
  account: string,
  box: string,
): Denial | null {
  const { matchboxes, ...pocket } = ledger.pocketOf(account);
  const own = matchboxes.find(({ room }) => room === box);
  if (own === undefined) return 'no-box';
  if (own.matches === 0) return 'empty';
  write({
    ...pocket,
    matchboxes: matchboxes.map((each) =>
      each === own ? { ...own, matches: own.matches - 1 } : each,
    ),
  });
  return null;
}

export const striking =
  ({ box }: Extract<Command, { do: 'strike' }>, floor: Floor): Ready =>
  ({ account, epochMs }) => {
    const denied = struckFrom(floor, account, box);
    if (denied === null) floor.struck.set(account, { box, epochMs });
    return denied;
  };
