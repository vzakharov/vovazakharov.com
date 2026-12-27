import type { Reach } from '@/scene/shared/lib/plane';

import type {
  Design,
  Figure,
  GameRole,
  Kind,
  KindId,
  Words,
} from '@/arcade/entities/game';

import type { Machine } from '../../machine';
import type { Subject } from '../../sprites';
import {
  type Floor,
  FLOORS,
  type TextureName,
  type Wall,
  WALLS,
} from '../../tiles';
import { bearingOf } from './bearing';
import { mountOf } from './mount';

/** How one kind of a design is shown on its machine: `reach` is how many cells across its picture is. */
export type Member = Reach & {
  id: KindId;
  nature: Kind;
  thing: Subject;
  /** How far its foot is below its middle, in cells. */
  sole: number;
  /** What its cell is filled with; null for one that stands in its cell. */
  texture: TextureName | null;
  /** Whether it stands up from the floor. */
  isTall: boolean;
  /** What a machine that has only letters writes for it. */
  sign: string;
};

export type WithMember = { member: Member };

/** What each stuff a figure is of is painted with, where it fills its cell. */
const STUFFS: Partial<Record<Figure, Floor>> = {
  water: 'waves',
  grass: 'tufts',
  sand: 'screen',
  flame: 'embers',
  web: 'hatch',
  drop: 'bubbles',
  cloud: 'screen',
};

/** How many cells across one of those is that lie everywhere: small, or nothing would be seen among them. */
export const CRUMB = 0.45;

/** What a wall drawn by itself is in on a tube of lines. */
const WIRES: readonly Wall[] = ['neon', 'double', 'frame'];

const ofNames = <T extends string>(table: Record<T, unknown>): T[] =>
  // `Object.keys` forgets whose keys they are.
  Object.keys(table).filter((name): name is T => name in table);

/** What is written for a kind whose name has no letter left. */
const SPARE = '&$!0123456789';

/** Each its own letter, its name's own where that is free. */
function lettersOf(design: Design, words: Words): string[] {
  const taken = new Set<string>();
  const signs: Partial<Record<GameRole, string>> = {
    quarry: '*',
    supply: '+',
    shot: "'",
    hazard: '%',
    place: '=',
  };
  const free = (letters: string): string => {
    for (const one of letters) {
      if (one !== ' ' && !taken.has(one)) return one;
    }
    return 'X';
  };
  return design.kinds.map(({ role, form }, id) => {
    if (id === 0) return '@';
    if (role === 'ground') return '#';
    if (role === 'trail') return ':';
    const english = words.names[id]?.one ?? '';
    const name = english.toUpperCase();
    const sign = signs[role] ?? '?';
    const wished = form === 'tile' ? `${sign}${name}` : `${name}${sign}`;
    const letter = free(`${wished}${SPARE}`);
    taken.add(letter);
    return letter;
  });
}

/**
 * How many cells across a body's picture is: a good deal more than what it hits
 * with, and as large as what goes between two walls can be, or larger in the
 * open, so as to be told what it is.
 */
const bodyReach = (size: number, isOpen: boolean): number =>
  size < 0.25
    ? 0.55
    : Math.max(0.9, Math.min(4, size * 2 * (isOpen ? 2 : 1.6)));

/** Every kind of `design` as this machine shows it. */
export function castOf(
  { design, words, rolls: all }: Machine,
  isWire: boolean,
): Member[] {
  const rolls = all.under('cast');
  const { kinds, laws, board } = design;
  const { plan } = board;
  const letters = lettersOf(design, words);
  const walls = rolls.shuffled('walls', isWire ? WIRES : ofNames<Wall>(WALLS));
  const floors = rolls.shuffled('floors', ofNames<Floor>(FLOORS));
  const isOpen = plan === 'open' || plan === 'pillars' || plan === 'halves';
  let nthWall = 0;
  let nthFloor = 0;
  return kinds.map((kind, id): Member => {
    const figure = words.names[id]?.figure ?? 'mark';
    const thing = {
      key: id,
      plan: figure,
      isChanged: kind.role === 'changed',
      bearing: bearingOf(design, id),
      mount: mountOf(design, id),
    };
    const own = {
      id,
      nature: kind,
      thing,
      sole: 0.5,
      sign: letters[id] ?? 'X',
    };
    if (kind.form === 'body') {
      return {
        ...own,
        reach: bodyReach(kind.halfWidth, isOpen),
        sole: kind.halfWidth,
        texture: null,
        isTall: true,
      };
    }
    const isStuff =
      id === laws.trail || id === laws.fills || kind.spreads !== undefined;
    if (kind.solid && !kind.shoved && !kind.falls) {
      const texture = walls[nthWall] ?? 'block';
      nthWall += 1;
      return { ...own, reach: 1, texture, isTall: true };
    }
    if (isStuff) {
      const texture = STUFFS[figure] ?? floors[nthFloor] ?? 'sheet';
      nthFloor += 1;
      return { ...own, reach: 1, texture, isTall: false };
    }
    const { place } = kind.stock;
    const isCrumb = place === 'everywhere' || place === 'lattice';
    return {
      ...own,
      reach: isCrumb && !kind.solid ? CRUMB : 1,
      texture: null,
      isTall: kind.solid,
    };
  });
}
