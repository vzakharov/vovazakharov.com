import type { ReactNode } from 'react';

import type { Verdict } from '@/arcade/entities/game';

import { summed, summedOfParts, testers } from '../../language';
import classes from './insides.module.scss';

type TestersProps = {
  /** Null until they are through with it. */
  verdict: Verdict | null;
  /** What they were asked about. */
  asked: 'it' | 'this act' | 'this part' | 'the game in here';
  /** Whether it is of several parts, each with its four. */
  isInParts?: boolean;
  /** What else there is to do about it once they are through. */
  children?: ReactNode;
};

/** What the four who tried a game made of it, folded away since it gives the game away. */
export function Testers({
  verdict,
  asked,
  isInParts = false,
  children,
}: TestersProps) {
  return (
    <details className={classes['fold']}>
      <summary>Can {asked} be won? Four people tried</summary>
      {verdict === null ? (
        <p>They are at it now.</p>
      ) : (
        <>
          <p>{isInParts ? summedOfParts(verdict) : summed(verdict)}</p>
          {!isInParts && (
            <dl>
              {testers(verdict).map(({ who, fared }) => (
                <div key={who}>
                  <dt>{who}</dt>
                  <dd>{fared}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </>
      )}
    </details>
  );
}
