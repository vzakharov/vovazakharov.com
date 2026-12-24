import { useId } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import { HUNTED_FLOORS, MOST } from '@/hide-and-seek/widgets/round';

import { calledBy, filled } from '../lib/worded';
import { Check } from './check';
import { Legend } from './legend';
import { RoundAsText } from './round-as-text';
import { Rules } from './rules';
import classes from './settings.module.scss';
import type { WithCopy } from './start-card';
import type { WithPlayed } from './use-game';

/** What there may be of each, at the least and the most. */
const DIALS = { pack: [1, MOST.pack], matchbox: [0, MOST.matches] } as const;

const SWITCHES = ['showsAll', 'playsItself', 'looksAtMouse'] as const;

type SettingsPanelProps = WithPlayed &
  WithCopy & {
    /** Whether it lies over the map rather than beside it. */
    isCovering: boolean;
  };

/** Every switch of the game, what is counted of it, and what its map shows. */
export function SettingsPanel({
  played,
  copy,
  isCovering,
}: SettingsPanelProps) {
  const { settings, switches, told, set, switchTo, anotherRoom, togglePanel } =
    played;
  const { dials, rules, text, legend } = copy;
  const id = useId();
  const dial = (name: keyof typeof DIALS) => {
    const [min, max] = DIALS[name];
    return (
      <label htmlFor={id + name}>
        <span className={classes['title']}>
          {filled(dials[name], { count: settings[name] })}
        </span>
        <input
          id={id + name}
          type="range"
          {...{ min, max }}
          value={settings[name]}
          onChange={({ target }) => {
            set({ [name]: target.valueAsNumber });
          }}
        />
      </label>
    );
  };
  return (
    <aside
      className={cx(classes['panel'], isCovering && classes['covering'])}
      aria-label={copy.settings}
    >
      <div className={classes['head']}>
        <h2>{copy.settings}</h2>
        <button type="button" onClick={togglePanel}>
          {copy.close}
        </button>
      </div>
      <Rules {...{ played }} copy={rules} />
      {dial('pack')}
      {dial('matchbox')}
      <div>
        <p className={classes['title']}>
          {told !== null && filled(dials.from, calledBy(told.home))}
        </p>
        <div className={classes['place']}>
          <select
            aria-label={dials.floors}
            value={settings.startsOn}
            onInput={({ currentTarget: target }) => {
              set({ startsOn: Number(target.value) });
            }}
          >
            {HUNTED_FLOORS.map((floor) => (
              <option key={floor} value={floor}>
                {filled(dials.floor, { floor })}
              </option>
            ))}
          </select>
          <button type="button" onClick={anotherRoom}>
            {dials.another}
          </button>
        </div>
      </div>
      <div>
        <Check
          isOn={settings.isOwned}
          onSwitch={(isOwned) => {
            set({ isOwned });
          }}
          label={copy.switches.isOwned}
        />
        {SWITCHES.map((name) => (
          <Check
            key={name}
            isOn={switches[name]}
            onSwitch={(isOn) => {
              switchTo({ [name]: isOn });
            }}
            label={copy.switches[name]}
          />
        ))}
      </div>
      <RoundAsText {...{ played }} copy={text} />
      <Legend copy={legend} />
    </aside>
  );
}
