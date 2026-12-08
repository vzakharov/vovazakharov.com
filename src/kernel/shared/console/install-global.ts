import type { CanDispose } from '@/kernel/shared/typings';

/** Whether `a` and `b` describe one knob: the same value, or the same accessors. */
const sameKnob = (
  a: PropertyDescriptor | undefined,
  b: PropertyDescriptor,
): boolean =>
  a !== undefined && a.value === b.value && a.get === b.get && a.set === b.set;

/**
 * Puts each of `knobs` on the page's global `name`, beside what other parts of
 * the page put there, until disposed; `name` goes with the last of them. A
 * getter stays a getter, so the console reads it live.
 */
export function installGlobal(name: string, knobs: object): CanDispose {
  const found: unknown = Reflect.get(globalThis, name);
  const target: object =
    typeof found === 'object' && found !== null ? found : {};
  Reflect.set(globalThis, name, target);
  const entries = Object.entries(Object.getOwnPropertyDescriptors(knobs));
  for (const [key, knob] of entries) {
    Reflect.defineProperty(target, key, { ...knob, configurable: true });
  }
  return {
    dispose: () => {
      for (const [key, knob] of entries) {
        if (sameKnob(Reflect.getOwnPropertyDescriptor(target, key), knob)) {
          Reflect.deleteProperty(target, key);
        }
      }
      if (
        Reflect.get(globalThis, name) === target &&
        Reflect.ownKeys(target).length === 0
      ) {
        Reflect.deleteProperty(globalThis, name);
      }
    },
  };
}
