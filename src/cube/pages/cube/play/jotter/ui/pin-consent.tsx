import { type ReactNode, useEffect, useRef } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import type { WithOnClose } from '@/kernel/shared/typings';

import type { WithJotterCopy } from '../../pens';
import classes from './pin-consent.module.scss';

const LICENCE_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';

type PinConsentProps = WithOnClose &
  WithJotterCopy & {
    /** What the pinning costs, as the button that agrees to it says. */
    price: ReactNode;
    onAgree: () => void;
  };

/**
 * What a player gives up by pinning their drawing, asked over the sheet and
 * before anything is paid. The order to the server says they agreed, so this is
 * the one way to it.
 */
export function PinConsent({ price, copy, onAgree, onClose }: PinConsentProps) {
  const screenRef = useRef<HTMLDialogElement>(null);
  const declineRef = useRef<HTMLButtonElement>(null);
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
      <div className={classes['answers']}>
        <button ref={declineRef} type="button" onClick={onClose}>
          {consent.decline}
        </button>
        <button type="button" className={classes['agree']} onClick={onAgree}>
          {fillSlots(consent.agree, { price })}
        </button>
      </div>
    </dialog>
  );
}
