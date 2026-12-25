import type { Rolls } from '@/arcade/shared/rolls';
import { type Act, diceInside, type Verdict } from '@/arcade/entities/game';
import type { Cast } from '@/arcade/widgets/machine';

import {
  JOINTS,
  plainly,
  rewritten,
  withDoor,
  withoutDoor,
} from '../../language';
import { Heat } from './heat';
import classes from './insides.module.scss';
import { Testers } from './testers';
import { type Looked, Wiring } from './wiring';

/** What a part is of the whole: all of it, an act among others, or what is behind a door. */
export type Standing = 'alone' | 'act' | 'inside';

export type ActBoardProps = {
  act: Act;
  /** The same act as the machine holds it. */
  cast: Cast;
  dice: Rolls;
  stands: Standing;
  verdicts: ReadonlyMap<Cast, Verdict>;
  onLook: (looked: Looked) => void;
  onRewrite: (act: Act) => void;
};

const ASKED = {
  alone: 'this part',
  act: 'this act',
  inside: 'the game in here',
} as const;

/** One act: what it says, the words that could be in it, how hard it is, and what is behind its door. */
export function ActBoard({ stands, ...board }: ActBoardProps) {
  const { act, cast, dice, verdicts, onLook, onRewrite } = board;
  const { genome, heat, inside } = act;
  const doored = inside === null ? withDoor(act, dice) : null;
  const doorless = inside === null ? null : withoutDoor(act, dice);
  const isWhole = stands === 'alone' && inside === null;
  return (
    <>
      <p className={classes['plain']}>{plainly(genome)}</p>
      <Wiring
        {...{ genome, dice, onLook }}
        onSwap={(next) => {
          onRewrite(rewritten(act, next, dice));
        }}
      />
      <Heat
        {...{ heat }}
        onTurn={(turned) => {
          onRewrite({ ...act, heat: turned });
        }}
      />
      {doored !== null && (
        <button
          type="button"
          className={classes['act']}
          onPointerEnter={() => {
            onLook({ name: 'a door', means: JOINTS.door });
          }}
          onFocus={() => {
            onLook({ name: 'a door', means: JOINTS.door });
          }}
          onClick={() => {
            onRewrite(doored);
          }}
        >
          Put a door in it
        </button>
      )}
      {!isWhole && (
        <Testers verdict={verdicts.get(cast) ?? null} asked={ASKED[stands]} />
      )}
      {inside !== null && cast.inside !== null && (
        <details className={classes['behind']} open>
          <summary>Behind the door</summary>
          <p>There is {JOINTS.door}.</p>
          <ActBoard
            {...{ verdicts, onLook }}
            act={inside}
            cast={cast.inside}
            dice={diceInside(dice)}
            stands="inside"
            onRewrite={(next) => {
              onRewrite({ ...act, inside: next });
            }}
          />
          {doorless !== null && (
            <button
              type="button"
              className={classes['act']}
              onClick={() => {
                onRewrite(doorless);
              }}
            >
              Take this door out
            </button>
          )}
        </details>
      )}
    </>
  );
}
