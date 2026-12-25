import { type Glossed, troubleOf } from '../../language';
import type { WithNullableTrouble } from '../../visit';
import classes from './insides.module.scss';

type GlossProps = WithNullableTrouble & { looked: Glossed | undefined };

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
