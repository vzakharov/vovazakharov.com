import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import classes from './cube.module.scss';

<<<<<<< HEAD
/** The keys a line may name, each in braces and by what is printed on it. */
const KEYS = ['B', 'E', 'V', 'WASD', 'Space', 'Shift'];
=======
/** A key in a line: in braces, by what is printed on it, whose capital tells it from any other place. */
const KEY = /(?<={)[A-Z][a-z]*(?=})/g;
>>>>>>> origin/main

/** `message` with every key it names drawn as one, and its other places filled by `slots`. */
export function keyed(
  message: string,
  slots: Record<string, ReactNode> = {},
): ReactNode[] {
  const named = message.match(KEY) ?? [];
  const drawn = named.map((key): [string, ReactNode] => [
    key,
    <kbd key={key} className={classes['keycap']}>
      {key}
    </kbd>,
  ]);
  return fillSlots(message, { ...Object.fromEntries(drawn), ...slots });
}
