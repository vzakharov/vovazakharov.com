import type { Rolls } from '@/arcade/shared/rolls';

import { type Design, type KindId, YOU } from '../../../design';
import type { Cast } from '../../casting';
import { fill, type Subject } from '../../speech';
import {
  FIRST_HALVES,
  PLACES,
  SECOND_HALVES,
  TRADES_OF_MAKERS,
  YEARS,
} from '../config/makers';
import { LOST, WHO, WHOSE_FAULT, WHY, WON } from '../config/stories';
import { KNOWN_TITLES, LONGEST_TITLE, TITLES, TRIMMED } from '../config/titles';

/** What a machine says of itself, besides how it is played. */
export type Glass = {
  title: string;
  /** Who made the machine, and the year its glass says. */
  maker: string;
  year: number;
  /** What the player is told it is all about, in a line or two. */
  story: readonly string[];
  /** What it says when a round is won, and when the game is lost. */
  won: string;
  lost: string;
};

/** The most letters one line over the board has. */
const LONGEST_CALL = 30;

/** The kinds the game is about, and those it has to be feared from. */
function partiesOf({ kinds, aim }: Design): Record<'about' | 'foes', KindId[]> {
  const of = (...roles: readonly string[]): KindId[] =>
    kinds.flatMap(({ role }, kind) => (roles.includes(role) ? [kind] : []));
  const wanted = 'of' in aim ? [aim.of] : [];
  const about = [...wanted, ...of('quarry', 'ward')];
  const foes = of('foe');
  return {
    about: about.length > 0 ? about : of('foe', 'hazard', 'supply', 'tool'),
    foes: foes.length > 0 ? foes : of('hazard', 'quarry', 'tool'),
  };
}

function makerOf(rolls: Rolls): string {
  if (rolls.happens('far', 0.5)) {
    return (
      rolls.among('first', FIRST_HALVES) + rolls.among('second', SECOND_HALVES)
    );
  }
  const place = rolls.among('place', PLACES);
  return `${place} ${rolls.among('trade', TRADES_OF_MAKERS)}`;
}

/** The first of `patterns`, in an order the dice give them, that comes out no longer than `most`. */
function said(
  patterns: readonly string[],
  slots: Parameters<typeof fill>[1],
  most: number,
): string {
  const all = patterns.map((pattern) => fill(pattern, slots));
  const shortest = all.toSorted((one, other) => one.length - other.length)[0];
  return all.find((one) => one.length <= most) ?? shortest ?? '';
}

export function glassOf(design: Design, cast: Cast, rolls: Rolls): Glass {
  const { about, foes } = partiesOf(design);
  const { at, meter } = cast.theme;
  const one = (name: string, kinds: readonly KindId[]): Subject[] =>
    kinds.length === 0
      ? []
      : [cast.subjects[rolls.among(name, kinds)] ?? []].flat();
  const you = [cast.subjects[YOU] ?? []].flat();
  const K = one('about', about.length > 0 ? about : [YOU]);
  const F = one('foe', foes.length > 0 ? foes : [YOU]);
  const slots = { Y: you, K, F, at, meter };
  const titles = Array.from({ length: 12 }, (_, nth) => {
    const title = fill(rolls.weighed(`title/${String(nth)}`, TITLES), slots);
    const trim = rolls.weighed(`trim/${String(nth)}`, TRIMMED);
    return fill(trim, { title });
  }).filter((title) => !KNOWN_TITLES.has(title));
  const whys = foes.length > 0 ? [...WHY, ...WHOSE_FAULT] : WHY;
  return {
    title: said(titles, {}, LONGEST_TITLE),
    maker: makerOf(rolls.under('maker')),
    year: rolls.weighed('year', YEARS),
    story: [
      fill(rolls.among('who', WHO), slots),
      fill(rolls.among('why', whys), slots),
    ],
    won: said(rolls.shuffled('won', WON), slots, LONGEST_CALL),
    lost: said(rolls.shuffled('lost', LOST), slots, LONGEST_CALL),
  };
}
