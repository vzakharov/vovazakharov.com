import type { Verdict } from '@/arcade/entities/game';

import { summed, testers } from '../../language';
import classes from './insides.module.scss';

type TestersProps = {
  /** Null until they are through with it. */
  verdict: Verdict | null;
  onWatch: (() => void) | undefined;
};

/** What the four who tried the game made of it, folded away since it gives the game away. */
export function Testers({ verdict, onWatch }: TestersProps) {
  return (
    <details className={classes['fold']}>
      <summary>Can it be won? Four people tried</summary>
      {verdict === null ? (
        <p>They are at it now.</p>
      ) : (
        <>
          <p>{summed(verdict)}</p>
          <dl>
            {testers(verdict).map(({ who, fared }) => (
              <div key={who}>
                <dt>{who}</dt>
                <dd>{fared}</dd>
              </div>
            ))}
          </dl>
          {verdict.moves.length > 0 && (
            <button type="button" className={classes['act']} onClick={onWatch}>
              Watch the expert
            </button>
          )}
        </>
      )}
    </details>
  );
}
