import { useCallback, useState } from 'react';

import { pick } from '@/kernel/shared/lib/collections';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { jottedOn, jottedText } from '../lib/jotted';

const JOTTED_KEY = 'cube.jotted';

function kept(sheet: string | null): Drawing {
  if (sheet === null) return [];
  try {
    return jottedOn(sheet, localStorage.getItem(JOTTED_KEY));
  } catch {
    // Storage refused (a private window, blocked site data): as a new sheet is.
    return [];
  }
}

function keep(sheet: string, drawing: Drawing): void {
  try {
    if (drawing.length === 0) localStorage.removeItem(JOTTED_KEY);
    else localStorage.setItem(JOTTED_KEY, jottedText(sheet, drawing));
  } catch {
    // Storage refused, or full: the drawing still holds until the page closes.
  }
}

/**
 * What is drawn on `sheet`, the one the player holds, null for none: kept in
 * this browser until `clear`, or until something is drawn on another sheet,
 * which begins blank.
 */
export function useJotted(sheet: string | null) {
  const [jotted, setJotted] = useState(() => ({ sheet, drawing: kept(sheet) }));
  if (jotted.sheet !== sheet) setJotted({ sheet, drawing: kept(sheet) });

  const draw = useCallback(
    (drawing: Drawing): void => {
      if (sheet === null) return;
      keep(sheet, drawing);
      setJotted({ sheet, drawing });
    },
    [sheet],
  );
  const clear = useCallback(() => {
    draw([]);
  }, [draw]);
  return { ...pick(jotted, 'drawing'), draw, clear };
}
