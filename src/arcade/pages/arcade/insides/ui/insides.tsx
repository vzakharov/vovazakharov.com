'use client';

import { useState } from 'react';

import { type Script, spellScript } from '@/arcade/entities/game';

import { Acts } from '../../acts';
import {
  CLASSICS,
  type Glossed,
  scriptOf,
  withOtherDice,
} from '../../language';
import { Chip, Chips, Fold, Press, Testers } from '../../parts';
import type { Visited } from '../../visit';
import { Dice } from './dice';
import { Gloss } from './gloss';
import classes from './insides.module.scss';
import { Paper } from './paper';

const OPENED = 'The machine, opened up';

/** All that is on the board; `key` it by the machine, whose words are looked at and written over. */
function Opened({ seen, visit }: Visited) {
  const [looked, setLooked] = useState<Glossed>();
  const [draft, setDraft] = useState<string | null>(null);
  const { game, trouble, isRewired } = seen;
  if (game === null) {
    return (
      <p className={classes['waiting']}>
        It is still starting up. Give it a moment.
      </p>
    );
  }
  const { text, verdict, acts, inside } = game;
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
          <Acts
            written={script}
            holds={game}
            onLook={setLooked}
            onRewrite={rewrite}
          />
          <Dice
            digits={script.number}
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
        <Press
          onPress={() => {
            setDraft(null);
            visit?.putBack();
          }}
        >
          Put its own game back
        </Press>
      )}
      <Testers found={verdict} {...{ isInParts }} asked="it">
        {verdict !== null && verdict.moves.length > 0 && (
          <Press onPress={visit?.watch}>Watch the expert</Press>
        )}
      </Testers>
      <Fold says="Games you may have met">
        <p>The same few words say these too, more or less.</p>
        <Chips>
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
        </Chips>
      </Fold>
    </>
  );
}

/** The machine in front, opened up: the sentence its game is made of, and every word that could be in it. */
export const Insides = ({ seen, visit }: Visited) => (
  <aside className={classes['insides']} aria-label={OPENED} data-own>
    <header>
      <h2>One sentence runs this machine</h2>
      <Press onPress={() => visit?.lay('nothing')}>Shut it</Press>
    </header>
    <Opened key={seen.standsAt} {...{ seen, visit }} />
  </aside>
);
