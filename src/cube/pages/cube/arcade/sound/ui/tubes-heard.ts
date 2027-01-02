import type { CanDispose } from '@/kernel/shared/typings';

import { rollsOf } from '@/arcade/shared/rolls';

import type { Pose } from '@/cube/entities/world';
import {
  type Ears,
  LAWS,
  levelAt,
  type Outlet,
  placedFrom,
  tubeOn,
} from '@/cube/features/sound';

import type { StandingMachine } from '../../../machines';
import { machineReach } from '../lib/machine-reach';

/** The tubes heard as they come on. */
export type Tubes = CanDispose & {
  /** Has each of `begun` heard coming on, and those that still are, by an ear at `ear`. A frame calls this. */
  hear: (begun: readonly StandingMachine[], ear: Pose) => void;
};

/** One coming on: what it sounds from, and when it is over by its outlet's clock. */
type Tube = { standing: StandingMachine; outlet: Outlet; endsAt: number };

/** Samples a second: a tube has nothing higher than its whistle. */
const RATE = 22_050;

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

export function tubesHeard({ outlet }: Ears): Tubes {
  let sounding: readonly Tube[] = [];

  const begin = (standing: StandingMachine, ear: Pose): Tube[] => {
    const placed = placing(standing, ear);
    const from = placed.levels.heard > 0 ? outlet() : null;
    if (from === null) return [];
    const { currentTime: at } = from.context;
    const rolls = rollsOf(standing.slot.number).under('tube');
    const samples = tubeOn(rolls.whole('seed', 0, 0xff_ff_ff), RATE);
    from.place(placed);
    from.sound({ samples, rate: RATE }, at);
    const endsAt = at + samples.length / RATE + RINGS;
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
