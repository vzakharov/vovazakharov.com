import { type ReactNode, useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import type { WithOnClose } from '@/kernel/shared/typings';

import type { WithJotterCopy } from '../../pens';
import classes from './pin-consent.module.scss';

const LICENCE_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';

type PinConsentProps = WithOnClose &
  WithJotterCopy & {
    /** What the pinning costs, as the button that agrees to it says. */
    price: ReactNode;
    /** Hears whether they are to be asked the next time. */
    onAgree: (isForGood: boolean) => void;
  };

/**
 * What a player gives up by pinning their drawing, asked over the sheet and
 * before anything is paid. The order to the server says they agreed, so there is
 * no way to it but this, or having answered this for good.
 */
export function PinConsent({ price, copy, onAgree, onClose }: PinConsentProps) {
  const screenRef = useRef<HTMLDialogElement>(null);
  const declineRef = useRef<HTMLButtonElement>(null);
  const [isForGood, setIsForGood] = useState(false);
  const { consent } = copy;

  useEffect(() => {
    screenRef.current?.showModal();
    // A stray Enter then gives nothing away.
    declineRef.current?.focus();
  }, []);

  // The keys of the walk and of the sheet under this wait for the answer.
  useEffect(() => {
    const screen = screenRef.current;
    const keep = (event: KeyboardEvent): void => {
      event.stopPropagation();
    };
    screen?.addEventListener('keydown', keep);
    return () => {
      screen?.removeEventListener('keydown', keep);
    };
  }, []);

  return (
    <dialog
      ref={screenRef}
      className={classes['consent']}
      aria-labelledby="pin-consent"
      {...{ onClose }}
    >
      <h2 id="pin-consent" className={classes['title']}>
        {consent.title}
      </h2>
      <p>{consent.hangs}</p>
      <p>
        {fillSlots(consent.gives, {
          licence: (
            <a href={LICENCE_URL} target="_blank" rel="noreferrer">
              {consent.licence}
            </a>
          ),
        })}
      </p>
      <p>{consent.own}</p>
      <label className={classes['remember']} htmlFor="pin-consent-remember">
        <input
          id="pin-consent-remember"
          aria-label={consent.remember}
          type="checkbox"
          checked={isForGood}
          onChange={({ target }) => {
            setIsForGood(target.checked);
          }}
        />
        <span>{consent.remember}</span>
      </label>
      <div className={classes['answers']}>
        <button ref={declineRef} type="button" onClick={onClose}>
          {consent.decline}
        </button>
        <button
          type="button"
          className={classes['agree']}
          onClick={() => {
            onAgree(isForGood);
          }}
        >
          {fillSlots(consent.agree, { price })}
        </button>
      </div>
    </dialog>
  );
}
