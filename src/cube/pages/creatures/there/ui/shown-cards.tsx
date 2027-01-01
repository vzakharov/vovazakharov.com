import { useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { Titled } from '@/kernel/shared/typings';

import { WakingCard } from '../../card';
import {
  ASKED_FOR,
  type AskedFor,
  isAmong,
  left,
  nightsFrom,
} from '../../nights';
import type { WakingsAt } from '../../waking';
import { COPY } from '../../words';
import classes from './creatures-there.module.scss';

/** Who of `wakings` is the next to come out, and when. */
function nextOut({ wakings, epochMs }: WakingsAt) {
  const ahead = wakings.flatMap(({ title, pace }) =>
    nightsFrom(pace, { epochMs }, 2)
      .filter(({ outAt }) => outAt > epochMs)
      .map(({ outAt }): Titled & { outAt: number } => ({ title, outAt })),
  );
  return ahead.toSorted((one, other) => one.outAt - other.outAt)[0];
}

/** The cards of the creatures the reader asks for, and the buttons that ask. */
export function ShownCards({ wakings, epochMs }: WakingsAt) {
  const [askedFor, setAskedFor] = useState<AskedFor>('all');
  const among = (who: AskedFor) =>
    wakings.filter(({ pace }) =>
      nightsFrom(pace, { epochMs }, 1).some((night) =>
        isAmong(who, night, epochMs),
      ),
    );
  const shown = among(askedFor);
  const next = shown.length === 0 ? nextOut({ wakings, epochMs }) : undefined;
  return (
    <section>
      <fieldset className={classes['asking']} aria-label={COPY.show}>
        {ASKED_FOR.map((who) => (
          <button
            key={who}
            type="button"
            aria-pressed={who === askedFor}
            onClick={() => {
              setAskedFor(who);
            }}
          >
            {COPY.askedFor[who]} <span>{among(who).length}</span>
          </button>
        ))}
      </fieldset>
      {next && (
        <p>
          {fillSlots(COPY.noneNow, {
            ...pick(next, 'title'),
            left: left(next.outAt - epochMs),
          })}
        </p>
      )}
      <div className={classes['cards']}>
        {shown.map((waking) => (
          <WakingCard key={waking.name} {...{ waking, epochMs }} />
        ))}
      </div>
    </section>
  );
}
