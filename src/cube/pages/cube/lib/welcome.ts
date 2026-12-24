import { type Find, planted, roomKey } from '@/cube/entities/world';
import { welcomeIn } from '@/cube/features/decor';
import { labelWelcome } from '@/cube/features/player';

async function found(): Promise<Find> {
  const welcome = await welcomeIn(planted);
  labelWelcome(roomKey(welcome.room));
  return welcome;
}

let finding: Promise<Find> | null = null;

/** The planted world's welcome matchbox, worked out once and its label known from then on. */
export const plantedWelcome = async (): Promise<Find> => (finding ??= found());
