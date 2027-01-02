import { type Crossroads, type Spot, TOWN } from '../../grid';
import { type Leg, legBy, type Towns } from './halts';
import { gateBy, type Town, townBy } from './lines';

/** A floor of four towns by four laid by the dice of `seed`, each gate told alike from both its sides. */
export function floorBy(seed: number): Towns {
  const towns = 4;
  const gate = (x: number, y: number, salt: number): number =>
    gateBy(7919 * (x * 31 + y * 17 + salt + seed));
  const laid = new Map<string, Town>();
  return {
    towns,
    townAt: ([x, y]: Spot) => {
      const key = `${x}/${y}`;
      const town =
        laid.get(key) ??
        townBy(6271 * (x + towns * y + 101 * seed) + 5, {
          west: gate(x, y, 1),
          east: gate(x + 1, y, 1),
          north: gate(x, y, 2),
          south: gate(x, y + 1, 2),
        });
      laid.set(key, town);
      return town;
    },
  };
}

/** Every crossroads of such a floor. */
export function crossroadsOn({ towns }: Towns): readonly Crossroads[] {
  const across = towns * TOWN + 1;
  return Array.from({ length: across ** 2 }, (_, nth) => [
    nth % across,
    Math.floor(nth / across),
  ]);
}

/** Every leg of every line of it. */
export const legsOn = (floor: Towns): readonly Leg[] =>
  crossroadsOn(floor).flatMap((from) =>
    [false, true].flatMap((isUpright) => legBy(floor, from, isUpright) ?? []),
  );
