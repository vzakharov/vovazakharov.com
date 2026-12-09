import { storedSwitch } from '@/cube/shared/lib/stored-switch';

const pace = storedSwitch('cube.runsUnheld', { on: 'run', off: 'walk' });

/**
 * Whether this browser's body last ran with no Shift held, or null where none
 * was stored or storage is refused; the body then walks, as on a first visit.
 */
export const storedRunsUnheld = pace.read;

/** Keeps `runsUnheld` for this browser's next visit, where it may. */
export const storeRunsUnheld = pace.store;
