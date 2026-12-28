import { planted, roomKey } from '@/cube/entities/world';
import { type Welcome, welcomeIn } from '@/cube/features/decor';
import { labelWelcome } from '@/cube/features/player';

async function found(): Promise<Welcome> {
  const welcome = await welcomeIn(planted);
  labelWelcome(roomKey(welcome.box.room));
  return welcome;
}

let finding: Promise<Welcome> | null = null;

/** The planted world's welcome, worked out once and its matchbox's label known from then on. */
export const plantedWelcome = async (): Promise<Welcome> =>
  (finding ??= found());
