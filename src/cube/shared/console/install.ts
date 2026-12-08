import { installGlobal } from '@/kernel/shared/lib/console';
import type { CanDispose } from '@/kernel/shared/typings';

/** The global every part of the game puts its console knobs on. */
export const CONSOLE_NAME = 'cube';

/** Puts each of `knobs` on the page's `cube`, beside the other parts' knobs. */
export const installConsole = (knobs: object): CanDispose =>
  installGlobal(CONSOLE_NAME, knobs);
