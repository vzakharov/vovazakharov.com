import { useEffect, useState } from 'react';

import type { Charted } from '@/cube/entities/world';

import { stationsCalled } from '../lib/called';

/** The stations a query may mean: those found by now, and whether that is all. */
type Called = { stations: readonly Charted[]; isAll: boolean };

/**
 * The stations `query` may mean, looked for a crossroads at a time, so that the
 * page answers whoever is typing. Those of the query before stay until the
 * first of its own is found.
 */
export function useCalled(query: string): Called {
  const [called, setCalled] = useState<Called>({ stations: [], isAll: false });
  useEffect(() => {
    const looked = stationsCalled(query);
    let stations: readonly Charted[] = [];
    let timer = setTimeout(look);
    function look(): void {
      const { done: isAll = false, value: station } = looked.next();
      if (station) stations = [...stations, station];
      if (station || isAll) setCalled({ stations, isAll });
      if (!isAll) timer = setTimeout(look);
    }
    return () => {
      clearTimeout(timer);
    };
  }, [query]);
  return called;
}
