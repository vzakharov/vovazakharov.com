import { Tabs, Text } from '@mantine/core';
import { type ReactNode, useState } from 'react';

import type { TitledBlock, WithKey } from '@/kernel/shared/typings';

import classes from './inventory.module.scss';

/** All the player has of one kind of thing. */
export type OwnedKind = WithKey &
  TitledBlock & {
    /** How many of them the player has. */
    owned: number;
    /** What else to know of them at a glance. */
    note?: ReactNode;
  };

type InventoryTabsProps = {
  kinds: readonly OwnedKind[];
  /** What is said of a kind the player has none of. */
  none: string;
};

/**
 * A tab for each of `kinds`, always in its place, how many there are beside its
 * name. The first the player has any of is open until they choose another,
 * which is still open the next time.
 */
export function InventoryTabs({ kinds, none }: InventoryTabsProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const first = kinds.find(({ owned }) => owned > 0) ?? kinds[0];
  return (
    <Tabs
      value={chosen ?? first?.key ?? null}
      onChange={setChosen}
      color="gray.3"
      keepMounted={false}
    >
      <Tabs.List grow className={classes['tabs']}>
        {kinds.map(({ key, title, owned }) => (
          <Tabs.Tab key={key} value={key} className={classes['tab']}>
            {title} <span>{owned}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {kinds.map(({ key, owned, note, children }) => (
        <Tabs.Panel key={key} value={key} className={classes['kind']}>
          {owned === 0 ? (
            <Text c="dimmed">{none}</Text>
          ) : (
            <>
              {note !== undefined && (
                <Text size="sm" c="dimmed" mb="sm">
                  {note}
                </Text>
              )}
              {children}
            </>
          )}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}
