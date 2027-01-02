import { useEffect } from 'react';

import { FIRST_SHARED_FLOOR } from '@/cube/shared/backend-protocol';
import { installConsole } from '@/cube/shared/console';
import { groundAt } from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';
import { world } from '@/cube/widgets/session';

import { visitorAt } from '../../../../others';
import { before } from '../lib/before';

/** `cube.echo()` and `cube.echo(false)`. */
function echo(isHere?: unknown): string | undefined {
  if (isHere !== undefined && typeof isHere !== 'boolean') {
    throw new TypeError('cube.echo takes true, false or nothing');
  }
  if (isHere === false) {
    world.echo.goAway();
    return undefined;
  }
  const at = world.standsAt();
  if (at === null || visitorAt(at).n < FIRST_SHARED_FLOOR) {
    throw new Error(
      `Players meet from floor ${String(FIRST_SHARED_FLOOR)} down`,
    );
  }
  const spot = before(at, plantedWalls.slants);
  if (spot === null) throw new Error('There is no room here for anybody else');
  const eyeAbove = spot.eyeAbove + groundAt(plantedWalls, visitorAt(spot));
  return world.echo.stand({ ...spot, eyeAbove });
}

/**
 * The console's `cube.echo()`, which has somebody stand before the player and
 * say back whatever they say, and answers with their name; asked again, has them
 * come over to the player. `cube.echo(false)` sends them away.
 */
export function useEcho(): void {
  useEffect(() => {
    const installed = installConsole({ echo });
    return () => {
      installed.dispose();
      world.echo.goAway();
    };
  }, []);
}
