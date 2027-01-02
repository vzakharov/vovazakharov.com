import { type ReactNode, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { WithChildren, WithOnClose } from '@/kernel/shared/typings';

import { Question } from '@/cube/shared/ui';

import { PaperTick } from '../../held-paper';
import type { WithJotterCopy } from '../../pens';
import classes from './pin-consent.module.scss';

const LICENCE_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';

/** The name of what a drawing is given away under, its `children`, leading to its full text. */
export const Licence = ({ children }: WithChildren) => (
  <a href={LICENCE_URL} target="_blank" rel="noreferrer">
    {children}
  </a>
);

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
  const [isForGood, setIsForGood] = useState(false);
  const { consent } = copy;
  return (
    <Question
      {...{ onClose }}
      {...pick(consent, 'title', 'decline')}
      agree={fillSlots(consent.agree, { price })}
      onAgree={() => {
        onAgree(isForGood);
      }}
    >
      <p>{consent.hangs}</p>
      <p>
        {fillSlots(consent.gives, {
          licence: <Licence>{consent.licence}</Licence>,
        })}
      </p>
      <p>{consent.own}</p>
<<<<<<< HEAD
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
    </Question>
=======
      <PaperTick
        label={consent.remember}
        isTicked={isForGood}
        onTick={setIsForGood}
      />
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
>>>>>>> origin/main
  );
}
