import { useCallback, useEffect, useState } from 'react';

import { world } from '@/cube/widgets/session';

import { backFrom, fallenAt } from '../lib/rising';
import { type Start, startOf, writeAwake, writeNowhere } from '../lib/start';
import { leftNow } from './use-last-place';

/** A walk: from `start`, or, given none, from its URL; `opens`, the page's first. */
export type Visit = { start: Start | null; opens: boolean };

/** Where a player goes with no walking there. */
export type Gone = {
  /** Where their last trip to a room of theirs came out, null before one. */
  gone: Start | null;
};

/** Whether the page was only loaded again where it was. */
const isReloaded = (): boolean =>
  performance
    .getEntriesByType('navigation')
    .some((entry) => 'type' in entry && entry.type === 'reload');

/** Where `visit` starts: null for a URL that leads nowhere. */
export async function startOfVisit(
  { start: given, opens }: Visit,
  query: URLSearchParams,
): Promise<Start | null> {
  if (given !== null) return given;
  const { death, isHunted } = world.told();
  if (death !== null) return fallenAt(death);
  const left = opens ? leftNow() : null;
  const start = await startOf(query, globalThis.location.hash.slice(1));
  if (start === null) return null;
  const back = left === null ? start : backFrom(start, left, isHunted);
  const isUntold = opens && back.ashore !== null && world.told().left === null;
  const from: Start = isUntold ? { ...back, isUntold } : back;
  // Loaded again, the page goes straight on with a walk past its waking.
  if (from.ashore === 'awake') writeAwake();
  return opens && isReloaded() ? from : { ...from, isArrival: true };
}

/** The walk under way, and the way to start another; each new `gone` starts one there. */
export function useVisit({ gone }: Gone) {
  const [visit, setVisit] = useState<Visit>({ start: gone, opens: true });
  const [followed, setFollowed] = useState(gone);
  if (followed !== gone) {
    setFollowed(gone);
    setVisit({ start: gone, opens: false });
  }
  // Back from a portal's far side leads to where the walk went through it.
  useEffect(() => {
    const revisit = (): void => {
      setVisit({ start: null, opens: false });
    };
    globalThis.addEventListener('popstate', revisit);
    return () => {
      globalThis.removeEventListener('popstate', revisit);
    };
  }, []);
  /** Has the walk go on from `start`, wherever its URL has it. */
  const goOn = useCallback((start: Start): void => {
    writeNowhere();
    setVisit({ start, opens: false });
  }, []);
  return { visit, goOn };
}
