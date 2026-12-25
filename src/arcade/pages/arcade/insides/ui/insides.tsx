'use client';

import { useState } from 'react';

import { pick } from '@/kernel/shared/lib/collections';

import { type Script, spellScript } from '@/arcade/entities/game';
import type { Held, Trouble } from '@/arcade/widgets/machine';

import { CLASSICS, scriptOf, withOtherDice } from '../../language';
import type { Sight, Visit } from '../../visit';
import { Acts } from './acts';
import { Chip } from './chip';
import { Dice } from './dice';
import { Gloss } from './gloss';
import classes from './insides.module.scss';
import { Paper } from './paper';
import { Testers } from './testers';
import type { Looked } from './wiring';

const OPENED = 'The machine, opened up';

type InsidesProps = { sight: Sight; visit: Visit | null };

type OpenedProps = {
  held: Held;
  trouble: Trouble | null;
  isRewired: boolean;
  visit: Visit | null;
};

function Opened({ held, trouble, isRewired, visit }: OpenedProps) {
  const [looked, setLooked] = useState<Looked>();
  const [draft, setDraft] = useState<string | null>(null);
  const { text, verdict, acts, inside } = held;
  const script = scriptOf(text);
  const isInParts = acts.length > 1 || inside !== null;
  const say = (next: string): boolean => visit?.say(next) ?? false;
  const put = (next: string): void => {
    setDraft(null);
    say(next);
  };
  const rewrite = (next: Script): void => {
    put(spellScript(next));
  };
  return (
    <>
      <Paper {...{ text, draft }} onDraft={setDraft} onSay={say} />
      <Gloss {...{ trouble, looked }} />
      {script !== null && (
        <>
          <Acts {...{ script, held }} onLook={setLooked} onRewrite={rewrite} />
          <Dice
            {...pick(script, 'number')}
            onType={(number) => {
              rewrite({ ...script, number });
            }}
            onThrow={() => {
              rewrite(withOtherDice(script));
            }}
          />
        </>
      )}
      {isRewired && (
        <button
          type="button"
          className={classes['act']}
          onClick={() => {
            setDraft(null);
            visit?.putBack();
          }}
        >
          Put its own game back
        </button>
      )}
      <Testers {...{ verdict, isInParts }} asked="it">
        {verdict !== null && verdict.moves.length > 0 && (
          <button
            type="button"
            className={classes['act']}
            onClick={visit?.watch}
          >
            Watch the expert
          </button>
        )}
      </Testers>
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
                put(known);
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
  const { front, held, trouble, isRewired } = sight;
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
        <Opened key={front} {...{ held, trouble, isRewired, visit }} />
      )}
    </aside>
  );
}
