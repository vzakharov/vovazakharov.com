import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import type { Machine } from '@/arcade/widgets/machine';

import type { Pose } from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';
import { type Outlet, placedFrom, type Speaker } from '@/cube/features/sound';

import { callingOf } from '../lib/calling';
import { reachOf } from '../lib/earshot';
import { centreOf } from '../lib/seat';
import type { StandingMachine } from '../lib/standing-machines';

/** What a page has machines heard through; both null until it may sound. */
export type Ears = {
  /** Straight in the ear, for whoever plays. */
  speaker: () => Speaker | null;
  /** From a place in the room. */
  outlet: () => Outlet | null;
};

export type Callers = CanDispose & {
  /**
   * Has the nearest of `machines` call out, each from its glass, to an ear at
   * `ear` at `epochMs`; `played` is the one whoever listens plays. A frame may
   * call this.
   */
  hear: (
    machines: readonly StandingMachine[],
    ear: Pose,
    epochMs: number,
    played: string | null,
  ) => void;
};

/** Seconds a machine's call takes to die away once it is out of earshot. */
const DIES = 0.25;

/** A call out of `outlet`, and what ends it. */
type Call = { outlet: Outlet; stop: () => void };

export function callersOf(
  { outlet }: Ears,
  machineAt: (standing: StandingMachine) => Machine,
): Callers {
  const calls = new Map<string, Call>();

  const end = (id: string, { outlet: from, stop }: Call): void => {
    calls.delete(id);
    from.letGo(DIES);
    setTimeout(stop, DIES * 1000);
  };
  const begun = (standing: StandingMachine, epochMs: number): Call | null => {
    const machine = machineAt(standing);
    if (machine.held() === null) return null;
    const from = outlet();
    if (from === null) return null;
    const stop = machine.call(pick(from, 'context', 'out'), epochMs);
    const call = { outlet: from, stop };
    calls.set(standing.id, call);
    return call;
  };

  return {
    hear: (machines, ear, epochMs, played) => {
      const calling = callingOf(
        machines.map(({ id, cabinet: { room, glass } }) => ({
          id,
          from: reachOf(plantedWalls, ear, { room, at: centreOf(glass) }),
        })),
        new Set(calls.keys()),
        played,
      );
      for (const [id, call] of calls) {
        if (!calling.some((one) => one.id === id)) end(id, call);
      }
      for (const { id, from, level } of calling) {
        const standing = machines.find((machine) => machine.id === id);
        if (standing === undefined) continue;
        const call = calls.get(id) ?? begun(standing, epochMs);
        call?.outlet.place({ ...placedFrom(from), levels: { heard: level } });
      }
    },
    dispose: () => {
      for (const { stop } of calls.values()) stop();
      calls.clear();
    },
  };
}
