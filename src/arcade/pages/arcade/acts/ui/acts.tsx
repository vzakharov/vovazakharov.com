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
import { type HandlesLook, Press } from '../../parts';
import { ActBoard } from './act';
import classes from './acts.module.scss';

type ActsProps = HandlesLook & {
  written: Script;
  /** The machine's own of the same. */
  holds: Held;
  onRewrite: (written: Script) => void;
};

/** The acts of a game in the order they are played, one of them open where there are several. */
export function Acts({ written, holds, onLook, onRewrite }: ActsProps) {
  const [open, setOpen] = useState<number | null>(0);
  const { number, acts } = written;
  const dice = rollsOf(number);
  const isAlone = acts.length === 1;
  const boards = acts.flatMap((act, nth) => {
    const cast = holds.acts[nth];
    if (cast === undefined) return [];
    const board = (
      <ActBoard
        key={nth}
        written={act}
        holds={cast}
        {...{ isAlone, onLook }}
        verdictOn={(one) => holds.verdicts.get(one) ?? null}
        thrown={diceOfAct(dice, nth)}
        deep={0}
        onRewrite={(next) => {
          onRewrite(withAct(written, nth, next));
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
                  <Press
                    onPress={() => {
                      setOpen(Math.max(0, nth - 1));
                      onRewrite(withoutAct(written, nth));
                    }}
                  >
                    Take this act off
                  </Press>
                </>
              )}
            </details>
          ))}
      <div className={classes['next']}>
        <Press
          onPress={() => {
            setOpen(acts.length);
            onRewrite(withAnother(written));
          }}
        >
          And then another act
        </Press>
        <p className={classes['note']}>
          <b>then</b> {JOINTS.following}
        </p>
      </div>
    </section>
  );
}
