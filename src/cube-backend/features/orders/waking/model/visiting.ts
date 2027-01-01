import type { Command } from '@/cube/shared/backend-protocol';
import { restroomWhere } from '@/cube/entities/ledger';
import { roomAt } from '@/cube/entities/world';

import { type Floor, type Ready, settingAt } from '../../floor';
import { brought, settled } from '../../taxes';
import { retold } from './telling';

type About<Do extends Command['do']> = Extract<Command, { do: Do }>;

/** Whether `creature` came alive out of a drawing of `account`'s and is not done with. */
const isTheirs = (
  { ledger }: Floor,
  account: string,
  creature: string,
): boolean => ledger.wokenOf(account).some((own) => own.creature === creature);

/**
 * Has a player stand in the stall before a drawing of theirs that came alive:
 * the one a creature is named of, or else the one they were last sent a push
 * about. That one trip costs nothing, and is the last that is kept of it.
 */
export async function visiting(
  { creature: named }: About<'visit'>,
  floor: Floor,
  asker: string,
): Promise<Ready> {
  const { ledger, altered, stallIn } = floor;
  const creature = named ?? ledger.lastPushed(asker)?.creature;
  if (creature === undefined) return () => 'gone';
  const room = restroomWhere(altered(), creature);
  if (room === null) return () => 'gone';
  const pose = stallIn(await settingAt(roomAt(room)));
  return (orderer) => {
    const { account, epochMs } = orderer;
    if (!isTheirs(floor, account, creature)) return 'gone';
    settled(floor, account, epochMs);
    retold(floor, orderer, () => {
      ledger.dropWoken(creature);
    });
    brought(floor, orderer, pose);
    return { creature, room };
  };
}

/** Has no page of a player's tell them of a creature any more, nor any browser; it says nothing of one that is not theirs. */
export const knowing =
  ({ creature }: About<'woke'>, floor: Floor): Ready =>
  (orderer) => {
    if (isTheirs(floor, orderer.account, creature))
      retold(floor, orderer, () => {
        floor.ledger.dropWoken(creature);
      });
    return null;
  };
