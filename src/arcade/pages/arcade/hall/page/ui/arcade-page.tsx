import { Hall, type WithCorner } from '../../floor';
import { FONT_CLASSES } from '../config/fonts';
import { carpetTile } from '../lib/carpet';

/** An endless row of machines, each with a game of its own. */
export function ArcadePage({ corner }: WithCorner) {
  return (
    <main className={FONT_CLASSES}>
      <Hall carpet={carpetTile()} {...{ corner }} />
    </main>
  );
}
