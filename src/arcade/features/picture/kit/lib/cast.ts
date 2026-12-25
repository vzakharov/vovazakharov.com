import type {
  Design,
  Figure,
  Kind,
  KindId,
  Role,
} from '@/arcade/entities/game';

import type { Told } from '../../signs';
import type { Thing } from '../../sprites';
import type { Tongue } from '../../type';
import type { Machine } from '../model/machine';
import {
  type Floor,
  FLOORS,
  type TextureName,
  type Wall,
  WALLS,
} from '../../tiles';

/** How one kind of a design is shown on its machine. */
export type Member = {
  id: KindId;
  kind: Kind;
  thing: Thing;
  /** How many cells its picture is across. */
  reach: number;
  /** What its cell is filled with; null for one that stands in its cell. */
  texture: TextureName | null;
  /** Whether it stands up from the floor. */
  isTall: boolean;
  /** What a machine that has only letters writes for it. */
  letter: string;
};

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

/** What a wall drawn by itself is in on a tube of lines. */
const WIRES: readonly Wall[] = ['neon', 'double', 'frame'];

const ofNames = <T extends string>(table: Record<T, unknown>): T[] =>
  // `Object.keys` forgets whose keys they are.
  Object.keys(table).filter((name): name is T => name in table);

/** What is written for a kind whose name has no letter left. */
const SPARE = [
  '&',
  '$',
  '!',
  ...Array.from({ length: 10 }, (_, n) => String(n)),
];

/** Each its own letter, its name's own where that is free. */
function lettersOf(
  design: Design,
  words: Told,
  tongue: Tongue | null,
): string[] {
  const taken = new Set<string>();
  const signs: Partial<Record<Role, string>> = {
    quarry: '*',
    supply: '+',
    shot: "'",
    hazard: '%',
    place: '=',
  };
  return design.kinds.map(({ role, form }, id) => {
    if (id === 0) return '@';
    if (role === 'ground') return '#';
    if (role === 'trail') return ':';
    const english = words.names[id]?.one ?? '';
    const name = tongue?.say(english) ?? english.toUpperCase();
    const sign = signs[role] ?? '?';
    const wished =
      form === 'tile'
        ? [sign, ...Array.from(name)]
        : [...Array.from(name), sign];
    const spare = [...wished, ...SPARE];
    const letter = spare.find((one) => one !== ' ' && !taken.has(one)) ?? 'X';
    taken.add(letter);
    return letter;
  });
}

/** How many cells across a body's picture is: a little more than what it hits with. */
const bodyReach = (size: number): number =>
  size < 0.25 ? 0.42 : Math.max(0.7, Math.min(4, size * 2 * 1.2));

/** Every kind of `design` as this machine shows it. */
export function castOf(
  { design, words, tongue, rolls: all }: Machine,
  isWire: boolean,
): Member[] {
  const rolls = all.under('cast');
  const { kinds, laws } = design;
  const letters = lettersOf(design, words, tongue);
  const walls = rolls.shuffled('walls', isWire ? WIRES : ofNames<Wall>(WALLS));
  const floors = rolls.shuffled('floors', ofNames<Floor>(FLOORS));
  let nthWall = 0;
  let nthFloor = 0;
  return kinds.map((kind, id): Member => {
    const figure = words.names[id]?.figure ?? 'mark';
    const thing = { key: id, figure, lit: kind.role === 'changed' };
    const own = { id, kind, thing, letter: letters[id] ?? 'X' };
    if (kind.form === 'body') {
      return {
        ...own,
        reach: bodyReach(kind.size),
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
      reach: isCrumb && !kind.solid ? 0.55 : 1,
      texture: null,
      isTall: kind.solid,
    };
  });
}
