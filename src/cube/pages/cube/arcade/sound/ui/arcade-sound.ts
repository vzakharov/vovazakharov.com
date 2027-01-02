import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, Hushing } from '@/kernel/shared/typings';

import type { Fed, Machine } from '@/arcade/widgets/machine';

import type { Pose } from '@/cube/entities/world';
import { type Ears, type Outlet, placedFrom } from '@/cube/features/sound';

import type { StandingMachine } from '../../../machines';
import { callingOf } from '../lib/calling';
import { machineReach } from '../lib/machine-reach';

export type Callers = CanDispose & {
  /**
   * Has the nearest of `machines` call out, each from its glass, to an ear at
   * `ear` at `epochMs`, or sound as what somebody else plays there does;
   * `played` is the one whoever listens plays. A frame may call this.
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

/** What comes out of `outlet`, a play where it is `of` one and the machine's own call where not, and what ends it. */
type Call = Hushing & { outlet: Outlet; of: Fed | null };

/** `machineAt` tells the machine standing there, null while there is none to run; `playAt` what somebody else plays at one, null for nothing. */
export function callersOf(
  { outlet }: Ears,
  machineAt: (standing: StandingMachine) => Machine | null,
  playAt: (id: string) => Fed | null,
): Callers {
  const calls = new Map<string, Call>();

  const end = (id: string, { outlet: from, stop }: Call): void => {
    calls.delete(id);
    from.letGo(DIES);
    setTimeout(stop, DIES * 1000);
  };
  const begun = (standing: StandingMachine, epochMs: number): Call | null => {
    const machine = machineAt(standing);
    if (!machine?.held()) return null;
    const from = outlet();
    if (from === null) return null;
    const heard = pick(from, 'context', 'out');
    const of = playAt(standing.id);
    const stop = of?.hear(heard) ?? machine.call(heard, epochMs);
    const call = { outlet: from, stop, of };
    calls.set(standing.id, call);
    return call;
  };

  return {
    hear: (machines, ear, epochMs, played) => {
      const calling = callingOf(
        machines.map((machine) => ({
          ...pick(machine, 'id'),
          reach: machineReach(machine, ear),
        })),
        new Set(calls.keys()),
        played,
      );
      for (const [id, call] of calls) {
        const isHeard = calling.some((one) => one.id === id);
        if (!isHeard || call.of !== playAt(id)) end(id, call);
      }
      for (const { id, reach, loudness } of calling) {
        const standing = machines.find((machine) => machine.id === id);
        if (standing === undefined) continue;
        const call = calls.get(id) ?? begun(standing, epochMs);
        call?.outlet.place({
          ...placedFrom(reach),
          levels: { heard: loudness },
        });
      }
    },
    dispose: () => {
      for (const { stop } of calls.values()) stop();
      calls.clear();
    },
  };
}
