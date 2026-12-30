import { useEffect, useState } from 'react';

import {
  CUBE_BACKEND,
  ENTRIES,
  LEDGER_PATH,
  overlaid,
} from '@/cube/shared/backend-protocol';
import { alteredBy } from '@/cube/entities/ledger';
import { CREATURES, madeOf } from '@/cube/features/creatures';

import { type Waking, wakingOf } from '../../waking';

/** How often the world is asked again, in ms. */
const ASKS_EVERY = 60_000;

/** The creatures whose drawings hang in the world now, each at the restroom its own is in; null while the world is out of reach. */
async function wakingNow(): Promise<Waking[] | null> {
  const answer = await fetch(`${CUBE_BACKEND}${LEDGER_PATH}`).catch(() => null);
  if (answer?.ok !== true) return null;
  const entries = ENTRIES.parse(await answer.json());
  const hung = [...alteredBy(overlaid(new Map(), entries)).drawings];
  const there = CREATURES.flatMap((creature) => {
    const own = hung.find(([, pinned]) => madeOf(pinned) === creature);
    return own === undefined ? [] : [wakingOf(creature, own[0])];
  });
  return Promise.all(there);
}

/**
 * The creatures there are in the world, kept up to date: null until that is
 * first known, `unreachable` where the world has never answered. An answer that
 * makes no sense throws.
 */
export function useWakings(): readonly Waking[] | 'unreachable' | null {
  const [wakings, setWakings] = useState<ReturnType<typeof useWakings>>(null);
  const [broken, setBroken] = useState<Error | null>(null);
  useEffect(() => {
    let isLeft = false;
    const ask = (): void => {
      wakingNow()
        .then((now) => {
          if (isLeft) return;
          // Out of reach for a while, what it last said stands.
          setWakings((last) => now ?? last ?? 'unreachable');
        })
        .catch(setBroken);
    };
    ask();
    const timer = setInterval(ask, ASKS_EVERY);
    return () => {
      isLeft = true;
      clearInterval(timer);
    };
  }, []);
  if (broken !== null) throw broken;
  return wakings;
}
