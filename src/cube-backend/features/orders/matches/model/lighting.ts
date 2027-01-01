import { type Command, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import {
  bought,
  type Floor,
  isBy,
  type Ready,
  settingAt,
  WIRE_S,
} from '../../floor';

export async function lighting(
  { room: key, box }: Extract<Command, { do: 'light' }>,
  floor: Floor,
): Promise<Ready> {
  const { altered, write, lightableIn, struck } = floor;
  const room = roomAt(key);
  const lightableAt = lightableIn(await settingAt(room));
  return (orderer) => {
    const { account, at, epochMs } = orderer;
    if (!isBy(at, room)) return 'too-far';
    const ignite = lightableAt(epochMs, altered().mannequins);
    if (ignite === null) return 'nothing-there';
    // Its box may be empty by now: this may have been the last match in it.
    const match = struck.get(account);
    const burntFor = (epochMs - (match?.epochMs ?? -Infinity)) / 1000;
    if (match?.box !== box || burntFor > MATCH_BURNS_FOR + WIRE_S)
      return 'no-match';
    const receipt = bought(floor, orderer, ['mannequin', room.n]);
    if (typeof receipt === 'string') return receipt;
    write({ about: 'mannequin', room: key, beat: null, receipt });
    ignite(account);
    return null;
  };
}
