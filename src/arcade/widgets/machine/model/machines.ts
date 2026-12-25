import type { Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';

import type { Machine, Machines, Slot } from './machine';

const nothing = (): void => undefined;

/** Bars that roll by the clock in a machine's own colours. */
function bars({ number }: Slot, seconds: number, glass: Glass): void {
  const rolls = rollsOf(number);
  const tints = [0, 1, 2].map((n) => rolls.share(`tint/${String(n)}`));
  const { wide, tall, pixels } = glass;
  for (let y = 0; y < tall; y += 1) {
    const band = Math.floor(y / 16 + seconds * 4) % 8;
    for (let x = 0; x < wide; x += 1) {
      const at = (y * wide + x) * 4;
      const lit = (Math.floor(x / 16) + band) % 8;
      for (const [n, tint] of tints.entries()) {
        pixels[at + n] = lit * 32 * (0.25 + 0.75 * tint);
      }
      pixels[at + 3] = 255;
    }
  }
}

function machineOf(slot: Slot): Machine {
  return {
    slot,
    isReady: () => true,
    show: (epochMs, glass) => {
      bars(slot, epochMs / 1000, glass);
    },
    marquee: (glass) => {
      bars(slot, 0, glass);
    },
    call: () => nothing,
    play: () => {
      let ran = 0;
      return {
        frame: (seconds, input, glass) => {
          ran += input === 0 ? seconds : seconds * 4;
          bars(slot, ran, glass);
        },
        isOver: () => false,
        dispose: nothing,
      };
    },
  };
}

/** Machines for whoever stands them in a room or on a page; one lot is enough for all of them. */
export function createMachines(): Machines {
  const machines = new Map<string, Machine>();
  return {
    at: (slot) => {
      const key = `${slot.number}/${String(slot.strangeness)}`;
      const machine = machines.get(key) ?? machineOf(slot);
      machines.set(key, machine);
      return machine;
    },
    prefer: nothing,
    dispose: () => {
      machines.clear();
    },
  };
}
