import type { Named } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';
import type { Genome } from '@/arcade/entities/game';

import { choicesOf } from '../../language';
import { Chip } from './chip';
import classes from './insides.module.scss';

const FIT = 'The words that fit';

/** A word somebody looks at, and what it means. */
export type Looked = Named & { means: string };

type WiringProps = {
  genome: Genome;
  /** Its act's own. */
  dice: Rolls;
  onLook: (looked: Looked) => void;
  onSwap: (genome: Genome) => void;
};

/** Every place of an act's sentence with the words that fit there, those that are in it in their sockets. */
export function Wiring({ genome, dice, onLook, onSwap }: WiringProps) {
  return (
    <section aria-label={FIT}>
      {choicesOf(genome, dice).map(({ part, words }, at) => (
        <div key={`${part}/${String(at)}`} className={classes['row']}>
          <h3>{part}</h3>
          <div className={classes['chips']}>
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
          </div>
        </div>
      ))}
    </section>
  );
}
