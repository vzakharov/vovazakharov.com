import type COPY from '../config/messages/en.json';
import type { Line, Tag } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { Cubles, type WithCubles } from './cubles-mark';

/** The lines about matches, and why the world refuses. */
export type MatchesCopy = (typeof COPY)['matches'] & {
  refused: (typeof COPY)['denials'];
};

/** What `line` says. */
export const matchesLine = (line: Line, copy: MatchesCopy): string =>
  line.says === 'refused' ? copy.refused[line.why] : copy[line.says];

type PriceTagProps = WithCubles & { tag: Tag; copy: MatchesCopy };

/** `tag` on paper: what it is for, and its price. */
export function PriceTag({ tag, copy, cubles }: PriceTagProps) {
  return (
    <p className={classes['tag']} aria-live="polite">
      {copy.tags[tag.on]} <Cubles sum={tag.price} label={cubles} />
    </p>
  );
}
