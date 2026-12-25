import type { WithOptionalChildren } from '@/kernel/shared/typings';

import type { Verdict } from '@/arcade/entities/game';

import { summed, summedOfParts, testers } from '../../language';
import { Fold } from './fold';

type TestersProps = WithOptionalChildren & {
  /** Null until they are through with it. */
  found: Verdict | null;
  /** What they were asked about. */
  asked: 'it' | 'this act' | 'this part' | 'the game in here';
  /** Whether it is of several parts, each with its four. */
  isInParts?: boolean;
};

/** What the four who tried a game made of it, and `children` once they are through: folded away since it gives the game away. */
export function Testers({
  found,
  asked,
  isInParts = false,
  children,
}: TestersProps) {
  return (
    <Fold says={`Can ${asked} be won? Four people tried`}>
      {found === null ? (
        <p>They are at it now.</p>
      ) : (
        <>
          <p>{isInParts ? summedOfParts(found) : summed(found)}</p>
          {!isInParts && (
            <dl>
              {testers(found).map(({ name, fared }) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{fared}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </>
      )}
    </Fold>
  );
}
