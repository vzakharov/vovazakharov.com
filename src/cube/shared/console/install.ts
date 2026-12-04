import type { CanDispose } from '@/kernel/shared/typings';

const CONSOLE_NAME = 'cube';

/**
 * Puts each of `knobs` on the page's `cube`, beside what other parts of the
 * game put there, until disposed; `cube` goes with the last of them.
 */
export function installConsole(knobs: object): CanDispose {
  const found: unknown = Reflect.get(globalThis, CONSOLE_NAME);
  const cube: object = typeof found === 'object' && found !== null ? found : {};
  Reflect.set(globalThis, CONSOLE_NAME, cube);
  const entries = Object.entries(knobs);
  for (const [key, value] of entries) Reflect.set(cube, key, value);
  return {
    dispose: () => {
      for (const [key, value] of entries) {
        if (Reflect.get(cube, key) === value) Reflect.deleteProperty(cube, key);
      }
      if (
        Reflect.get(globalThis, CONSOLE_NAME) === cube &&
        Reflect.ownKeys(cube).length === 0
      ) {
        Reflect.deleteProperty(globalThis, CONSOLE_NAME);
      }
    },
  };
}
