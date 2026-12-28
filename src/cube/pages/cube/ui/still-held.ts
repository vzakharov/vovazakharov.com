import type { Slot } from '@/arcade/entities/game';
import { createMachines, type Machines } from '@/arcade/widgets/machine';

import { machineIn, roomOfMachine } from '@/cube/shared/backend-protocol';
import type { GameAt } from '@/cube/entities/ledger';
import { themeOf } from '@/cube/entities/theme';
import { holesOf, planted, roomAt, settingOf } from '@/cube/entities/world';
import { equipped } from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

import { rolledTraits } from '../lib/room-held';
import { slotOf } from '../lib/slot';
import { layAhead } from './maze-ahead';

/** The slot of `machine` in the room of key `key`; null where the maze as it is now leaves none standing there. */
async function slotIn(key: string, machine: string): Promise<Slot | null> {
  const room = roomAt(key);
  const [holeOf] = await Promise.all([
    holesOf(planted, [room]),
    layAhead([room], Date.now()),
  ]);
  const setting = settingOf(plantedWalls, rolledTraits, room, holeOf(room));
  const { cabinets } = equipped(setting, themeOf(room.n));
  const found = cabinets.find(
    ({ ordinal }) => machineIn(key, ordinal) === machine,
  );
  return found === undefined ? null : slotOf(setting, found.ordinal);
}

/** Where games are looked for that no machine in sight needs, started at the first of them. */
let machines: Machines | null = null;

/** The slot of each machine asked about, null for one that stands nowhere, undefined while that is looked up. */
const slots = new Map<string, Slot | null | undefined>();
/** What is known of each game asked about, by its machine and its words. */
const answers = new Map<string, boolean>();

/**
 * Whether the machine of a game still stands in the planted cube and holds that
 * very game. Asking has both looked up, away from the page's own thread wherever
 * that takes long; undefined until then.
 */
export function isHeld({ machine, text }: GameAt): boolean | undefined {
  const asked = `${machine} ${text}`;
  const known = answers.get(asked);
  if (known !== undefined) return known;
  const key = roomOfMachine(machine);
  if (key === null) return false;
  if (!slots.has(machine)) {
    slots.set(machine, undefined);
    slotIn(key, machine)
      .then((slot) => slots.set(machine, slot))
      .catch(reportError);
  }
  const slot = slots.get(machine);
  if (slot === undefined) return undefined;
  if (slot !== null) machines ??= createMachines();
  const held = slot && machines?.at(slot).held();
  if (slot !== null && !held) return undefined;
  const answer = held?.text === text;
  answers.set(asked, answer);
  return answer;
}
