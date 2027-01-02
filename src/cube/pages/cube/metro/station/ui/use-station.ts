import { useEffect, useState } from 'react';

import type { WithLink } from '@/kernel/shared/typings';

import {
  carriedAddress,
  type Crossroads,
  planted,
  type WithStation,
} from '@/cube/entities/world';
import { cctvOverPlatform } from '@/cube/features/decor';

import { takeBy, type Taken } from '../../../pictures';
import { anyStation, fragmentOf, stationIn } from '../lib/any-station';

/** A station as the page shows it, and where in the cube one stands on its platform, where the camera looks from. */
export type Shown = Taken & WithLink & WithStation;

/** What the page's URL ends in now. */
const fragmentNow = (): string => location.hash;

/** A number nobody has rolled: which station a press comes to is this page's own. */
const freshSeed = (): number =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/** The URL of this page at the station at `crossroads`. */
function urlAt(crossroads: Crossroads): string {
  const url = new URL(location.href);
  url.hash = fragmentOf(crossroads);
  return url.href;
}

/** That at a station nobody has chosen. */
const urlAtAnother = (): string => urlAt(anyStation(freshSeed()).station.at);

/** Goes to the station at `crossroads`, the one before staying a step back. */
export const goToStation = (crossroads: Crossroads): void => {
  location.assign(urlAt(crossroads));
};

/** Goes on to another station, the one before staying a step back. */
export const goToAnother = (): void => {
  location.assign(urlAtAnother());
};

async function shownAt(fragment: string): Promise<Shown | null> {
  const watched = stationIn(fragment);
  if (watched === null) return null;
  const { station, camera } = watched;
  const take = takeBy(cctvOverPlatform(camera));
  const address = await carriedAddress(planted, { ...take.pose, elevation: 0 });
  return { station, take, href: `/cube#${address}` };
}

/** The station the page's URL ends in; where it ends in none, it is given one. Null until the page knows. */
export function useStation(): Shown | null {
  const [shown, setShown] = useState<Shown | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;
  useEffect(() => {
    let isLeft = false;
    const show = (): void => {
      const fragment = fragmentNow();
      shownAt(fragment)
        .then((next) => {
          if (isLeft || fragmentNow() !== fragment) return;
          if (next === null) location.replace(urlAtAnother());
          else setShown(next);
        })
        .catch(setFailure);
    };
    show();
    globalThis.addEventListener('hashchange', show);
    return () => {
      isLeft = true;
      globalThis.removeEventListener('hashchange', show);
    };
  }, []);
  return shown;
}
