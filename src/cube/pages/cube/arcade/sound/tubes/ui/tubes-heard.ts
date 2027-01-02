import { keptIn } from '@/kernel/shared/cache';
import type { CanDispose } from '@/kernel/shared/typings';

import { rollsOf } from '@/arcade/shared/rolls';

import type { Pose } from '@/cube/entities/world';
import {
  LAWS,
  levelAt,
  type Mouthpieces,
  placedFrom,
  type Sounding,
  tubeOn,
} from '@/cube/features/sound';

import type { StandingMachine } from '../../../../machines';
import { machineReach } from '../../reach';

/** The tubes heard as they come on. */
export type Tubes = CanDispose & {
  /** Has each of `begun` heard coming on, and those that still are, by an ear at `ear`. A frame calls this. */
  hear: (begun: readonly StandingMachine[], ear: Pose) => void;
};

type Tube = Sounding & { standing: StandingMachine };

/** Samples a second: a tube has nothing higher than its whistle. */
const RATE = 22_050;

/** How many tubes are made for all there are to play, each at a pace of its own: making one takes most of a frame, and a hall comes on by the dozen. */
const MADE = 4;

/** The level under which one is too faint to be missed. */
const MISSED_FROM = 0.03;

/** Seconds after the last of it that the room still answers. */
const RINGS = 1;

/** What an ear at `ear` hears of a tube coming on in `standing`. */
const placing = (standing: StandingMachine, ear: Pose) => {
  const reach = machineReach(standing, ear);
  return {
    ...placedFrom(reach),
    levels: { heard: levelAt(LAWS.tube, reach) },
  };
};

export function tubesHeard({ outlet }: Mouthpieces): Tubes {
  let sounding: readonly Tube[] = [];
  const made = new Map<number, ReturnType<typeof tubeOn>>();

  const begin = (standing: StandingMachine, ear: Pose): Tube[] => {
    const placed = placing(standing, ear);
    const from = placed.levels.heard < MISSED_FROM ? null : outlet();
    if (from === null) return [];
    const { currentTime: at } = from.context;
    const rolls = rollsOf(standing.slot.number).under('tube');
    const samples = keptIn(made, rolls.whole('made', 1, MADE), (seed) =>
      tubeOn(seed, RATE),
    );
    // One whose beam dawdles is drawn out, and the lower for it.
    const rate = RATE / standing.waking().dawdle;
    from.place(placed);
    from.sound({ samples, rate }, at);
    const endsAt = at + samples.length / rate + RINGS;
    return [{ standing, outlet: from, endsAt }];
  };

  return {
    hear: (begun, ear) => {
      sounding = sounding.filter(({ standing, outlet: from, endsAt }) => {
        const isOver = from.context.currentTime > endsAt;
        if (isOver) from.letGo(0);
        else from.place(placing(standing, ear));
        return !isOver;
      });
      if (begun.length === 0) return;
      sounding = [
        ...sounding,
        ...begun.flatMap((standing) => begin(standing, ear)),
      ];
    },
    dispose: () => {
      for (const { outlet: from } of sounding) from.letGo(0);
      sounding = [];
    },
  };
}
