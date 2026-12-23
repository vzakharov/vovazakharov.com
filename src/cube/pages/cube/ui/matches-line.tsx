import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { Cubles, type WithCubles } from './cubles-mark';

/** The lines about matches, and why the world refuses. */
export type MatchesCopy = (typeof COPY)['matches'];

type MatchesLineProps = WithCubles & {
  prompt: MatchesPrompt;
  copy: MatchesCopy;
};

/** The line of `prompt`, its price in cubles, under the tag with its fine. */
export function MatchesLine({
  prompt: { line, fine },
  copy,
  cubles,
}: MatchesLineProps) {
  return (
    <>
      {fine !== null && (
        <span className={classes['tag']}>
          {fillSlots(copy.fine, {
            fine: <Cubles sum={fine} label={cubles} />,
          })}
        </span>
      )}
      {line !== null &&
        (line.says === 'refused'
          ? copy.refused[line.why]
          : 'price' in line
            ? fillSlots(copy[line.says], {
                price: <Cubles sum={line.price} label={cubles} />,
              })
            : copy[line.says])}
    </>
  );
}
