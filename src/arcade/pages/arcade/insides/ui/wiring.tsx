'use client';

import { useMemo, useState } from 'react';

import type { WithText } from '@/kernel/shared/typings';

import { type Genome, readSentence, spell } from '@/arcade/entities/game';

import { choicesOf } from '../../language';
import { Chip } from './chip';
import classes from './insides.module.scss';

type WiringProps = WithText & {
  genome: Genome;
  onSay: (text: string) => void;
};

/** Every place of the sentence with the words that fit there, those that are in it in their sockets. */
export function Wiring({ genome, text, onSay }: WiringProps) {
  const [looked, setLooked] = useState<{ name: string; means: string }>();
  const { number, heat } = readSentence(text);
  const rows = useMemo(() => choicesOf(genome, number), [genome, number]);
  return (
    <section className={classes['wiring']} aria-label="The words that fit">
      <p className={classes['gloss']} role="status">
        {looked === undefined ? (
          'Every word in its socket is in the sentence. Press another and it is another game.'
        ) : (
          <>
            <b>{looked.name}</b> {looked.means}
          </>
        )}
      </p>
      {rows.map(({ part, words }, at) => (
        <div key={`${part}/${String(at)}`} className={classes['row']}>
          <h3>{part}</h3>
          <div className={classes['chips']}>
            {words.map(({ name, means, isSaid, makes }) => (
              <Chip
                key={name}
                {...{ name }}
                isIn={isSaid}
                onLook={() => {
                  setLooked({ name, means });
                }}
                onPress={() => {
                  onSay(spell(makes, { number, heat }));
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
