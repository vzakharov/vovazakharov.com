'use client';

import { useState } from 'react';

import { rollsOf } from '@/arcade/shared/rolls';
import { diceOfAct, type Script } from '@/arcade/entities/game';
import type { Held } from '@/arcade/widgets/machine';

import {
  aimOf,
  JOINTS,
  withAct,
  withAnother,
  withoutAct,
} from '../../language';
import { ActBoard } from './act';
import classes from './insides.module.scss';
import type { Looked } from './wiring';

type ActsProps = {
  script: Script;
  held: Held;
  onLook: (looked: Looked) => void;
  onRewrite: (script: Script) => void;
};

/** The acts of a game in the order they are played, one of them open where there are several. */
export function Acts({ script, held, onLook, onRewrite }: ActsProps) {
  const [open, setOpen] = useState<number | null>(0);
  const { verdicts } = held;
  const { number, acts } = script;
  const dice = rollsOf(number);
  const isAlone = acts.length === 1;
  const boards = acts.flatMap((act, nth) => {
    const cast = held.acts[nth];
    if (cast === undefined) return [];
    const board = (
      <ActBoard
        key={nth}
        {...{ act, cast, verdicts, onLook }}
        dice={diceOfAct(dice, nth)}
        stands={isAlone ? 'alone' : 'act'}
        onRewrite={(next) => {
          onRewrite(withAct(script, nth, next));
        }}
      />
    );
    return [{ nth, aim: aimOf(act.genome), board }];
  });
  return (
    <section className={classes['acts']}>
      {isAlone
        ? boards.map(({ board }) => board)
        : boards.map(({ nth, aim, board }) => (
            <details
              key={nth}
              className={classes['one']}
              open={open === nth}
              onToggle={({ currentTarget }) => {
                const isOpen = currentTarget.open;
                setOpen((was) => (isOpen ? nth : was === nth ? null : was));
              }}
            >
              <summary>
                <b>Act {nth + 1}</b> {aim}
              </summary>
              {open === nth && (
                <>
                  {board}
                  <button
                    type="button"
                    className={classes['act']}
                    onClick={() => {
                      setOpen(Math.max(0, nth - 1));
                      onRewrite(withoutAct(script, nth));
                    }}
                  >
                    Take this act off
                  </button>
                </>
              )}
            </details>
          ))}
      <div className={classes['next']}>
        <button
          type="button"
          className={classes['act']}
          onClick={() => {
            setOpen(acts.length);
            onRewrite(withAnother(script));
          }}
        >
          And then another act
        </button>
        <p>
          <b>then</b> {JOINTS.following}
        </p>
      </div>
    </section>
  );
}
