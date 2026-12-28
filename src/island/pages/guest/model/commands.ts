import type { TimeKeys } from '@/island/features/clock';

/** Per data channel. Repeat edges to survive packet loss without an idle
 * guest continually selecting a world or setting the shared clock. */
export function guestCommands() {
  let world: string | undefined;
  let repeats = 0;
  let toggle = 0;
  return {
    choose(value: string) {
      world = value;
      repeats = 3;
    },
    read({ scrub, fast, toggled }: ReturnType<TimeKeys['read']>) {
      if (toggled) toggle++;
      const command = { world, clock: { scrub, fast, toggle } };
      if (repeats > 0 && --repeats === 0) world = undefined;
      return command;
    },
  };
}
