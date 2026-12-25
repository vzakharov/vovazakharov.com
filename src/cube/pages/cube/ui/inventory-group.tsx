import { type ReactNode, useId } from 'react';

import type { TitledBlock } from '@/kernel/shared/typings';

import classes from './inventory.module.scss';

/** All the player has of one type of thing. */
export type InventoryGroupProps = TitledBlock & {
  /** How many of them the player has. */
  owned: number;
  /** What else to know of them at a glance. */
  note?: ReactNode;
};

/** One type of thing in the inventory, under a heading that stays in sight while they scroll by. */
export function InventoryGroup({
  title,
  owned,
  note,
  children,
}: InventoryGroupProps) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <header className={classes['head']}>
        <h3 {...{ id }}>
          {title} <span>{owned}</span>
        </h3>
        {note !== undefined && <p>{note}</p>}
      </header>
      {children}
    </section>
  );
}
