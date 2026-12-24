import { useId } from 'react';

import type COPY from '../config/messages/en.json';
import type { Tallies, Tally } from '../lib/tallies';
import { clock, filled } from '../lib/worded';
import { Check } from './check';
import classes from './settings.module.scss';
import type { WithPlayed } from './use-game';

type RulesProps = WithPlayed & { copy: (typeof COPY)['rules'] };

const RULES = ['hides', 'comes'] as const satisfies ReadonlyArray<
  keyof Tallies
>;

/** How many looks at the revenants are counted in a second. */
const LOOKS = 10;

const shareOf = ({ taken, two }: Tally): number =>
  taken === 0 ? 0 : (100 * two) / taken;

/** The two ways the revenants may hunt, each with how often it had two of them in sight. */
export function Rules({ played, copy }: RulesProps) {
  const { settings, tallies, set } = played;
  const id = useId();
  const told = (tally: Tally): string => {
    const share = shareOf(tally);
    return tally.taken === 0
      ? copy.unplayed
      : filled(copy.share, {
          share: share.toFixed(share > 0 && share < 10 ? 1 : 0),
          time: clock(tally.taken / LOOKS),
        });
  };
  return (
    <fieldset className={classes['rules']}>
      <legend>{copy.title}</legend>
      {RULES.map((rule) => (
        <label key={rule} htmlFor={id + rule} className={classes['rule']}>
          <input
            id={id + rule}
            aria-label={copy[rule]}
            type="radio"
            name="rule"
            checked={settings.isHiding === (rule === 'hides')}
            onChange={() => {
              set({ isHiding: rule === 'hides' });
            }}
          />
          <span>{copy[rule]}</span>
          <span className={classes['track']}>
            <i style={{ width: `${shareOf(tallies[rule])}%` }} />
          </span>
          <small>{told(tallies[rule])}</small>
        </label>
      ))}
      <Check
        isOn={settings.isApart}
        isDisabled={!settings.isHiding}
        onSwitch={(isApart) => {
          set({ isApart });
        }}
        label={copy.apart}
      />
    </fieldset>
  );
}
