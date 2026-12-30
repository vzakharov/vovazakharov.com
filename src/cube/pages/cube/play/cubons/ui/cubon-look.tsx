import { SheetPile } from '../../sheets';
import { cubonFace, cubonPaper } from '../lib/cubon-face';
import type { WithCubon } from './cubon-in-hand';

/** A cubon, small, among what the player carries. */
export function CubonLook({ cubon: { id } }: WithCubon) {
  return (
    <SheetPile
      top={{ ...cubonPaper(id), cubon: id }}
      drawing={cubonFace(id)}
      sheets={1}
    />
  );
}
