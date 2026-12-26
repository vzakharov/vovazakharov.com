import type { Kin } from '@/arcade/entities/game';

/** What a machine says of its family, which is all it says of how strange it is. */
export function kinLine({ name, likeness }: Kin): string {
  const known = name.toUpperCase();
  if (likeness > 0.99) return `${known} BY ANOTHER NAME`;
  if (likeness > 0.65) return `A COUSIN OF ${known}`;
  if (likeness > 0.4) return `SOME ${known} IN IT`;
  if (likeness > 0.2) return `ONCE MET ${known}`;
  return 'NO KNOWN RELATIVES';
}
