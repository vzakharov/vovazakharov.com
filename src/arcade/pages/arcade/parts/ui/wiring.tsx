import type { Rolls } from '@/arcade/shared/rolls';
import type { Genome } from '@/arcade/entities/game';

import { choicesOf, type Glossed } from '../../language';
import { Chip } from './chip';
import { Chips } from './chips';
import classes from './wiring.module.scss';

const FIT = 'The words that fit';

/** Hears of each word somebody looks at. */
export type HandlesLook = { onLook: (looked: Glossed) => void };

/** What the words of one act are chosen by. */
export type Thrown = HandlesLook & {
  /** The act's own dice. */
  thrown: Rolls;
};

type WiringProps = Thrown & {
  said: Genome;
  onSwap: (genome: Genome) => void;
};

/** Every place of an act's sentence with the words that fit there, those that are in it in their sockets. */
export function Wiring({ said, thrown, onLook, onSwap }: WiringProps) {
  return (
    <section aria-label={FIT}>
      {choicesOf(said, thrown).map(({ part, words }, at) => (
        <div key={`${part}/${String(at)}`} className={classes['row']}>
          <h3>{part}</h3>
          <Chips>
            {words.map(({ name, means, isSaid, makes }) => (
              <Chip
                key={name}
                {...{ name }}
                isIn={isSaid}
                onLook={() => {
                  onLook({ name, means });
                }}
                onPress={() => {
                  onSwap(makes);
                }}
              />
            ))}
          </Chips>
        </div>
      ))}
    </section>
  );
}
