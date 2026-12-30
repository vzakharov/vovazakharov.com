import { useEffect, useState } from 'react';

import {
  CUBE_BACKEND,
  entriesSchema,
  LEDGER_PATH,
  overlaid,
} from '@/cube/shared/backend-protocol';
import { type Altered, alteredBy } from '@/cube/entities/ledger';

/** How often the world is asked again, in ms. */
const ASKS_EVERY = 60_000;

/** The drawings on the walls, by the key of their restroom; `unreachable` where the world has never answered. */
export type Hanging = Altered['drawings'] | 'unreachable';

/** What hangs in the world now; null while it is out of reach. */
async function hangingNow(): Promise<Altered['drawings'] | null> {
  const answer = await fetch(`${CUBE_BACKEND}${LEDGER_PATH}`).catch(() => null);
  if (answer?.ok !== true) return null;
  const entries = entriesSchema.parse(await answer.json());
  return alteredBy(overlaid(new Map(), entries)).drawings;
}

/** What hangs in the world, kept up to date; null until it is first known. An answer that makes no sense throws. */
export function useHanging(): Hanging | null {
  const [hanging, setHanging] = useState<Hanging | null>(null);
  const [broken, setBroken] = useState<Error | null>(null);
  useEffect(() => {
    let isLeft = false;
    const ask = (): void => {
      hangingNow()
        .then((drawings) => {
          if (isLeft) return;
          // Out of reach for a while, what it last said stands.
          setHanging((last) => drawings ?? last ?? 'unreachable');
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
  return hanging;
}
