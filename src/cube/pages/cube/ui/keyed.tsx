import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import classes from './cube.module.scss';

/** The keys a line may name, each in braces and by what is printed on it. */
const KEYS = ['B', 'E', 'V', 'WASD', 'Space', 'Shift'];

/** `message` with every key it names drawn as one, and its other places filled by `slots`. */
export function keyed(
  message: string,
  slots: Record<string, ReactNode> = {},
): ReactNode[] {
  const named = KEYS.filter((key) => message.includes(`{${key}}`));
  const drawn = named.map((key): [string, ReactNode] => [
    key,
    <kbd key={key} className={classes['keycap']}>
      {key}
    </kbd>,
  ]);
  return fillSlots(message, { ...Object.fromEntries(drawn), ...slots });
}
