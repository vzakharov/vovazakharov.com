import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import classes from './hint.module.scss';

/** A key in a line, or the four of `WASD`: in braces, by what is printed on it, whose capital tells it from any other place. */
const KEY = /(?<={)[A-Z][A-Za-z]*(?=})/g;

/** What says a line, as `keyed` draws it. */
export type Worded = { children: string };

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
