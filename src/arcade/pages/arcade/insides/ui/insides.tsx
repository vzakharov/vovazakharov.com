'use client';

import type { Held, Trouble } from '@/arcade/widgets/machine';

import { CLASSICS, plainly } from '../../language';
import type { Sight, Visit } from '../../visit';
import { Chip } from './chip';
import { Dials } from './dials';
import classes from './insides.module.scss';
import { Paper } from './paper';
import { Testers } from './testers';
import { Wiring } from './wiring';

const OPENED = 'The machine, opened up';

type InsidesProps = { sight: Sight; visit: Visit | null };

type OpenedProps = {
  held: Held;
  trouble: Trouble | null;
  isRewired: boolean;
  visit: Visit | null;
};

function Opened({ held, trouble, isRewired, visit }: OpenedProps) {
  const { genome, text, verdict } = held;
  const say = (next: string): void => visit?.say(next);
  return (
    <>
      <Paper {...{ text, trouble }} onSay={say} />
      <p className={classes['plain']}>{plainly(genome)}</p>
      <Wiring {...{ genome, text }} onSay={say} />
      <Dials {...{ text }} onSay={say} />
      {isRewired && (
        <button
          type="button"
          className={classes['act']}
          onClick={visit?.putBack}
        >
          Put its own game back
        </button>
      )}
      <Testers {...{ verdict }} onWatch={visit?.watch} />
      <details className={classes['fold']}>
        <summary>Games you may have met</summary>
        <p>The same few words say these too, more or less.</p>
        <div className={classes['chips']}>
          {CLASSICS.map(({ name, text: known }) => (
            <Chip
              key={name}
              {...{ name }}
              isIn={known === text}
              onPress={() => {
                say(known);
              }}
            />
          ))}
        </div>
      </details>
    </>
  );
}

/** The machine in front, opened up: the sentence its game is made of, and every word that could be in it. */
export function Insides({ sight, visit }: InsidesProps) {
  const { held, trouble, isRewired } = sight;
  return (
    <aside className={classes['insides']} aria-label={OPENED} data-own>
      <header>
        <h2>One sentence runs this machine</h2>
        <button
          type="button"
          className={classes['act']}
          onClick={() => visit?.lay('nothing')}
        >
          Shut it
        </button>
      </header>
      {held === null ? (
        <p className={classes['plain']}>
          It is still starting up. Give it a moment.
        </p>
      ) : (
        <Opened {...{ held, trouble, isRewired, visit }} />
      )}
    </aside>
  );
}
