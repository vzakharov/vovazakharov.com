import { z } from 'zod';

import { type Drawing, STROKES } from '@/cube/shared/backend-protocol';

/** A drawing not pinned yet, with the sheet it is on. */
const JOTTED = z.object({ sheet: z.string(), drawing: STROKES });

/** `drawing` on `sheet`, as a browser keeps it. */
export const jottedText = (sheet: string, drawing: Drawing): string =>
  JSON.stringify({ sheet, drawing } satisfies z.infer<typeof JOTTED>);

/** What `text`, kept by `jottedText`, has on `sheet`: nothing where it is of another, or cannot be read. */
export function jottedOn(sheet: string, text: string | null): Drawing {
  if (text === null) return [];
  let kept: unknown;
  try {
    kept = JSON.parse(text);
  } catch {
    // Not a drawing at all: the sheet is blank.
    return [];
  }
  const { data } = JOTTED.safeParse(kept);
  return data?.sheet === sheet ? data.drawing : [];
}
