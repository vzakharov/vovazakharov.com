import { type Act, diceInside, type Verdict } from '@/arcade/entities/game';
import type { Cast } from '@/arcade/widgets/machine';

import {
  aimOf,
  JOINTS,
  plainly,
  rewritten,
  withDoor,
  withoutDoor,
} from '../../language';
import { Press, Testers, type Thrown, Wiring } from '../../parts';
import classes from './acts.module.scss';
import { type Deep, Door } from './door';
import { Heat } from './heat';

type ActBoardProps = Deep &
  Thrown & {
    written: Act;
    /** The same act as the machine holds it. */
    holds: Cast;
    /** Whether the game has no other act. */
    isAlone: boolean;
    /** What the four who tried an act made of it; null until they are through. */
    verdictOn: (cast: Cast) => Verdict | null;
    onRewrite: (act: Act) => void;
  };

/** One act: what it says, the words that could be in it, how hard it is, and what is behind its door. */
export function ActBoard({ isAlone, doorsIn, ...board }: ActBoardProps) {
  const { written, holds, thrown, verdictOn, onLook, onRewrite } = board;
  const { genome, heat, inside } = written;
  const doored = inside === null ? withDoor(written, thrown) : null;
  const doorless = inside === null ? null : withoutDoor(written, thrown);
  const isWhole = isAlone && doorsIn === 0 && inside === null;
  const here = isAlone ? 'this part' : 'this act';
  return (
    <>
      <p className={classes['plain']}>{plainly(genome)}</p>
      <Wiring
        said={genome}
        {...{ thrown, onLook }}
        onSwap={(next) => {
          onRewrite(rewritten(written, next, thrown));
        }}
      />
      <Heat
        setTo={heat}
        onTurn={(turned) => {
          onRewrite({ ...written, heat: turned });
        }}
      />
      {doored !== null && (
        <Press
          onLook={() => {
            onLook({ name: 'a door', means: JOINTS.door });
          }}
          onPress={() => {
            onRewrite(doored);
          }}
        >
          Put a door in it
        </Press>
      )}
      {!isWhole && (
        <Testers
          found={verdictOn(holds)}
          asked={doorsIn === 0 ? here : 'the game in here'}
        />
      )}
      {inside !== null && holds.inside !== null && (
        <Door
          aim={aimOf(inside.genome)}
          doorsIn={doorsIn + 1}
          onTakeOut={
            doorless &&
            (() => {
              onRewrite(doorless);
            })
          }
        >
          <ActBoard
            {...{ verdictOn, isAlone, onLook }}
            written={inside}
            holds={holds.inside}
            thrown={diceInside(thrown)}
            doorsIn={doorsIn + 1}
            onRewrite={(next) => {
              onRewrite({ ...written, inside: next });
            }}
          />
        </Door>
      )}
    </>
  );
}
