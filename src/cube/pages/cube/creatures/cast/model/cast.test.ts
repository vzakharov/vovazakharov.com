import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import {
  maze,
  mazeDoored,
  NIGHT,
  planted,
  roomKey,
  settingOf,
  traits,
  whenItSays,
} from '@/cube/entities/world';
import { type Creature, CREATURES } from '@/cube/features/creatures';
import { pinSpotIn, restroomClockIn } from '@/cube/features/decor';
<<<<<<< HEAD
import {
  type Creature,
  CREATURES,
  homeOf,
  NOTHING,
} from '@/cube/features/happenings';
=======
import { NOTHING } from '@/cube/features/happenings';
>>>>>>> origin/creatures

import { creaturesOut } from './cast';

const rolled = maze(planted);
const walls = mazeDoored(rolled);

/** The home of `creature`, and the instants of one of its nights, from before it falls to after it ends. */
function hauntOf(creature: Creature) {
  const home = homeOf(rolled, creature, () => false);
  const setting = settingOf(walls, traits(planted.seed), home, null);
  const [spot, clock] = [pinSpotIn(setting), restroomClockIn(setting)];
  if (spot === null || clock === null) throw new Error('Nowhere to pin one');
  const { pace } = clock;
  const falls = pace.isBackwards ? 24 - NIGHT.falls : NIGHT.falls;
  const fallsAt = whenItSays(pace, falls, { epochMs: Date.UTC(2026, 11, 29) });
  const lasts = (NIGHT.hours * 3_600_000) / pace.speedup;
  const count = 600;
  const instants = Array.from(
    { length: count },
    (_, nth) => fallsAt + (nth / count) * 1.1 * lasts - 0.05 * lasts,
  );
  return { haunt: { setting, spot, clock }, instants, falls: fallsAt, lasts };
}

const worldOf = (
  restroom: string,
  { name, pinnedAt }: Creature,
  pinned: Partial<Pinned> | null,
) => ({
  ...UNALTERED,
  drawings: new Map(
    pinned === null
      ? []
      : [[restroom, { pinnedAt, creature: name, ...pinned }]],
  ),
});

await Promise.all(
  CREATURES.map(async (creature) =>
    describe(creature.name, async () => {
      const { haunt, instants, falls, lasts } = hauntOf(creature);
      const home = roomKey(haunt.setting.room);
      const seen = (pinned: Partial<Pinned> | null, epochMs: number) =>
        creaturesOut(haunt, {
          world: worldOf(home, creature, pinned),
          epochMs,
        });

      await it('is as if it never was all night while its drawing is hidden', () => {
        for (const epochMs of instants) {
          assert.deepEqual(
            seen({ fate: 'hidden' }, epochMs),
            seen(null, epochMs),
          );
        }
      });

      await it('is out by night, alike however often it is asked, and gone by day', () => {
        for (const epochMs of instants) {
          const into = epochMs - falls;
          const now = seen({}, epochMs);
          assert.deepEqual(now, seen({}, epochMs));
          if (into < 0 || into >= lasts) assert.equal(now, NOTHING);
        }
        assert.ok(seen({}, falls + lasts / 2).quads.length > 0);
      });

      await it('shows nothing that is nowhere', () => {
        for (const epochMs of instants) {
          for (const { corners } of seen({}, epochMs).quads) {
            assert.ok(corners.flat().every((part) => Number.isFinite(part)));
          }
        }
      });
    }),
  ),
);
