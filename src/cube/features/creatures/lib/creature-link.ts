import type { Named } from '@/kernel/shared/typings';

/** What the fragment of a link to a creature starts with, before its name. */
const CREATURE_PREFIX = 'creature=';

/** The link that brings whoever opens it to a creature, wherever it is by then. */
export const creatureLink = ({ name }: Named): string =>
  `/cube#${CREATURE_PREFIX}${name}`;

/** The name `fragment`, a URL's, has of a creature, there being one or not; null for any other fragment. */
export const creatureInFragment = (fragment: string): string | null =>
  fragment.startsWith(CREATURE_PREFIX)
    ? fragment.slice(CREATURE_PREFIX.length)
    : null;
