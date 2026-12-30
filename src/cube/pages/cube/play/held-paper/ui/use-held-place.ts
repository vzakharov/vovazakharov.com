import { useEffect, useRef, useState } from 'react';

import type { Vec3 } from '@/cube/entities/world';

import { heldPlace } from '../../sheets/index.node-safe';

/**
 * Where the hands are to hold a sheet of paper for it to be seen just where a
 * dialog over the whole walk, `screenRef`'s, has `sheetRef`'s laid out on
 * `deskRef`'s; null until they are.
 */
export function useHeldPlace() {
  const screenRef = useRef<HTMLDialogElement>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<Vec3 | null>(null);

  useEffect(() => {
    const [screen, desk, sheet] = [
      screenRef.current,
      deskRef.current,
      sheetRef.current,
    ];
    if (screen === null || desk === null || sheet === null) return;
    const measure = (): void => {
      const over = screen.getBoundingClientRect();
      const { left, top, width, height } = sheet.getBoundingClientRect();
      if (width === 0) return;
      setHeld(
        heldPlace(
          { left: left - over.left, top: top - over.top, width, height },
          over,
        ),
      );
    };
    const observer = new ResizeObserver(measure);
    for (const laid of [screen, desk, sheet]) observer.observe(laid);
    return () => {
      observer.disconnect();
    };
  }, []);

  return { screenRef, deskRef, sheetRef, held };
}
