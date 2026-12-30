import {
  LATIN,
  placedAt,
  type Polyline,
  scrawled,
  strokes,
} from '@/cube/shared/lettering';

/** From one row to the next, and how much further in every other one begins, in capitals. */
const ROW_EVERY = 1.95;
const INDENT = 1.2;

/** `rows` one under another as hand `hand` scrawls them, in the units of `lettering`. */
export const written = (rows: readonly string[], hand: number): Polyline[] =>
  scrawled(
    rows.flatMap((text, row) =>
      placedAt(
        strokes(text, LATIN),
        1,
        row % 2 === 0 ? 0 : INDENT,
        -row * ROW_EVERY,
      ),
    ),
    hand,
  );
