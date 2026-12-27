'use client';

import { lazy, Suspense, useState } from 'react';

import { shownId } from '@/cube/shared/backend-protocol';
import { Cubles } from '@/cube/entities/cuble';
import { NOBODY } from '@/cube/features/account';
import { giftSaid, useHeld, useTold, world } from '@/cube/widgets/session';

import COPY from '../config/messages/en.json';
import classes from './account-corner.module.scss';

const load = async () => import('./arcade-account');

const Account = lazy(async () => {
  const { ArcadeAccount } = await load();
  return { default: ArcadeAccount };
});

/**
 * Who plays in the arcade: the way to sign in, or the player's name and what
 * they have, which opens the account window. That is loaded by the first press,
 * for the page to be as light as without it.
 */
export function AccountCorner() {
  const held = useHeld();
  const { purse, gift } = useTold();
  /** The account window; missing where a deploy has taken its script from under the page. */
  const [shown, setShown] = useState<'not yet' | 'open' | 'shut' | 'missing'>(
    'not yet',
  );
  const open = (): void => {
    load().then(
      () => {
        setShown('open');
      },
      () => {
        setShown('missing');
      },
    );
  };
  // The static page does not know yet who is here.
  if (held === NOBODY) return null;
  const { identity } = held;
  return (
    <>
      <button
        type="button"
        className={classes['who']}
        aria-haspopup="dialog"
        onClick={open}
      >
        {identity === null ? (
          COPY.signIn
        ) : (
          <>
            {purse !== null && (
              <span className={classes['purse']}>
                <Cubles sum={purse.balance} label={COPY.cubles} />
              </span>
            )}
            <span className={classes['name']}>{shownId(identity.id)}</span>
          </>
        )}
      </button>
      {shown === 'missing' && (
        <output className={classes['line']}>{COPY.missing}</output>
      )}
      {gift !== null && shown !== 'missing' && (
        <output
          className={classes['line']}
          data-passing
          onAnimationEnd={world.thanked}
        >
          {giftSaid(gift)}
        </output>
      )}
      {(shown === 'open' || shown === 'shut') && (
        <Suspense>
          <Account
            opened={shown === 'open'}
            onClose={() => {
              setShown('shut');
            }}
          />
        </Suspense>
      )}
    </>
  );
}
