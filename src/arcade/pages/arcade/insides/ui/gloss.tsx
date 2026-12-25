import type { Trouble } from '@/arcade/widgets/machine';

import { troubleOf } from '../../language';
import classes from './insides.module.scss';
import type { Looked } from './wiring';

type GlossProps = { trouble: Trouble | null; looked: Looked | undefined };

/** A line that stays in sight however far the board is scrolled: why the last thing said makes no game, or what the word looked at means. */
export function Gloss({ trouble, looked }: GlossProps) {
  if (trouble !== null) {
    return (
      <output className={classes['gloss']} data-trouble>
        {troubleOf(trouble)} The machine keeps the game it had.
      </output>
    );
  }
  return (
    <output className={classes['gloss']}>
      {looked === undefined ? (
        'Every word in its socket is in the sentence. Press another and it is another game.'
      ) : (
        <>
          <b>{looked.name}</b> {looked.means}
        </>
      )}
    </output>
  );
}
