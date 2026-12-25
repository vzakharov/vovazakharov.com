import type { Tongue } from '@/arcade/shared/tongue';

/**
 * `text` as it stands on the glass from left to right. In a line that runs
 * left a number still runs right.
 */
export function standing(text: string, tongue: Tongue | null): string {
  if (tongue?.runs !== 'left') return text;
  const letters = [...text].toReversed().join('');
  return letters.replaceAll(/\d+/gu, (digits) =>
    [...digits].toReversed().join(''),
  );
}
