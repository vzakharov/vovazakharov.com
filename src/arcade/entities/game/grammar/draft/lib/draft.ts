import type { Rolls, WithRolls } from '@/arcade/shared/rolls';

import {
  type Aim,
  type BoardGait,
  type Body,
  bodyOf,
  type Control,
  CONTROLS,
  type Drive,
  type Effect,
  type Falling,
  type Kind,
  type KindId,
  type Lead,
  type Loss,
  type OfKind,
  PLAIN_LAWS,
  type Plan,
  PLANS,
  type Reaction,
  type Rule,
  type Setting,
  stockOf,
  type Terms,
  type Tile,
  tileOf,
  type Which,
  type Why,
  type WithHeat,
  type WithWhy,
  YOU,
} from '../../../design';

/** What is to become of a thing: it ends, stays as it is, or becomes another. */
export type Outcome = OfKind & {
  into: KindId | 'end' | 'same';
  /** What else comes of it, whoever does it. */
  also: readonly Effect[];
};

export type Change = Outcome & WithWhy;

/** What a draft still lacks for its aim to come about. */
export type Need =
  | { need: 'nothing' }
  | ({ need: 'change' } & Change)
  /** The kinds must be got somewhere: to `to`, or wherever the aim wants them. */
  | { need: 'move'; of: readonly KindId[]; to: KindId | null }
  /** The tile must come to lie where there is nothing. */
  | { need: 'lay'; of: KindId };

/** A design being written, gene by gene. */
export type Draft = Setting &
  WithRolls &
  WithHeat & {
    kinds: Kind[];
    rules: Rule[];
    reactions: Reaction[];
    losses: Loss[];
    leads: Lead[];
    need: Need;
    /** What the aim is about, and what it becomes. */
    quarry: KindId[];
    changed: KindId | null;
    foes: KindId[];
    /** The controls and plans that what is written so far still allows. */
    controls: readonly Control[];
    plans: readonly Plan[];
    /** The bodies whose gait goes by the control and the plan, and those nobody has told what to do. */
    loose: Set<KindId>;
    idle: Set<KindId>;
    /** What the player falls as, where they do. */
    falling: Falling | null;
    /** Who keeps the other side of the board, where it is played across. */
    rival: KindId | null;
    /** What everything falls to in the middle: a sun, or ground where the player stands on it. */
    sun: KindId | null;
    /** How many times its own size the board has been made, across and down. */
    stretch: readonly [number, number];
  };

/** The tile every arena is built of; a plan that has none leaves it unused. */
export const WALL: KindId = 1;

const NEVER: Aim = { want: 'last', ticks: 1 };

export const blankDraft = (rolls: Rolls, heat: number): Draft => ({
  rolls,
  heat,
  kinds: [
    bodyOf({ role: 'you', stock: stockOf(1), speed: 7 }),
    tileOf({ role: 'ground', solid: true, stock: stockOf(0) }),
  ],
  rules: [],
  reactions: [],
  losses: [],
  leads: [],
  aim: NEVER,
  laws: { ...PLAIN_LAWS },
  board: { wide: 24, tall: 18, plan: 'open', wall: WALL },
  control: 'walk',
  deed: null,
  meter: null,
  lives: 3,
  need: { need: 'nothing' },
  quarry: [],
  changed: null,
  foes: [],
  controls: CONTROLS,
  plans: PLANS,
  loose: new Set(),
  idle: new Set(),
  falling: null,
  rival: null,
  sun: null,
  stretch: [1, 1],
});

/** How many kinds a gene may still count on having room for. */
export const roomIn = ({ kinds }: Draft): number => 15 - kinds.length;

export function add(draft: Draft, kind: Kind): KindId {
  draft.kinds.push(kind);
  return draft.kinds.length - 1;
}

/** Adds a body; what `rest` does not say of its gait and its drive is chosen once the rest is written. */
export function addBody(
  draft: Draft,
  rest: Parameters<typeof bodyOf>[0],
): KindId {
  const kind = add(draft, bodyOf(rest));
  if (rest.gait === undefined) draft.loose.add(kind);
  if (rest.drive === undefined) draft.idle.add(kind);
  return kind;
}

export const bodyIn = ({ kinds }: Draft, kind: KindId): Body | null => {
  const being = kinds[kind];
  return being?.form === 'body' ? being : null;
};

export const tileIn = ({ kinds }: Draft, kind: KindId): Tile | null => {
  const being = kinds[kind];
  return being?.form === 'tile' ? being : null;
};

/** Has `kind` do as `drive` says; one that turns only in cells or never does goes by `gait`. */
export function driven(
  draft: Draft,
  kind: KindId,
  drive: Drive,
  gait?: BoardGait,
): void {
  const body = bodyIn(draft, kind);
  if (body === null) return;
  draft.kinds[kind] = { ...body, drive, gait: gait ?? body.gait };
  draft.idle.delete(kind);
  if (gait !== undefined) draft.loose.delete(kind);
}

export function amendBody(
  draft: Draft,
  kind: KindId,
  rest: Partial<Body>,
): void {
  const body = bodyIn(draft, kind);
  if (body !== null) draft.kinds[kind] = { ...body, ...rest };
}

/** Has bodies of `kind` come back when they are gone, or an aim that wants them could be out of reach. */
export function comesBack(draft: Draft, kind: KindId): void {
  const stock = bodyIn(draft, kind)?.stock;
  if (stock === undefined) return;
  const again = Math.max(stock.again, 40);
  amendBody(draft, kind, { stock: { ...stock, again } });
}

export function amendTile(
  draft: Draft,
  kind: KindId,
  rest: Partial<Tile>,
): void {
  const tile = tileIn(draft, kind);
  if (tile !== null) draft.kinds[kind] = { ...tile, ...rest };
}

/** A count as hard as the draft is, one at the least. */
export const crowd = ({ heat }: Draft, count: number): number =>
  Math.max(1, Math.round(count * (0.4 + 0.6 * heat)));

/** The speed of what is against the player, as hard as the draft is. */
export const pace = ({ heat }: Draft, speed: number): number =>
  speed * (0.65 + 0.35 * heat);

/** Narrows what the draft can be steered by; false, and nothing narrowed, where that leaves none. */
export const steersBy = (
  { controls }: Draft,
  wanted: readonly Control[],
): boolean => controls.some((control) => wanted.includes(control));

/** Whether the player is somewhere on the board, to be harmed at all. */
export const isThere = (draft: Draft): boolean =>
  roomIn(draft) > 1 && draft.controls.some((control) => control !== 'tilt');

export function steer(draft: Draft, wanted: readonly Control[]): void {
  draft.controls = draft.controls.filter((control) => wanted.includes(control));
}

export const layable = ({ plans }: Draft, wanted: readonly Plan[]): boolean =>
  plans.some((plan) => wanted.includes(plan));

export function plot(draft: Draft, wanted: readonly Plan[]): void {
  draft.plans = draft.plans.filter((plan) => wanted.includes(plan));
}

/** The ways of steering that take the player all over the board. */
export const ROAMING = [
  'walk',
  'glide',
  'float',
  'skid',
  'ship',
  'car',
  'run',
  'flap',
  'swing',
] as const satisfies readonly Control[];

/** Whether the player may yet be one that goes all over the board. */
export const roams = (draft: Draft): boolean => steersBy(draft, ROAMING);

/** Whether the button has nothing to do yet. */
export const hasButton = ({ deed }: Draft): boolean => deed === null;

/** Those that go anywhere at once, in no cells. */
export const FLOATING = [
  'float',
  'skid',
  'ship',
  'car',
] as const satisfies readonly Control[];

/** Has a body of kind `a` meeting `b` come to what `does` says. */
export function when(
  draft: Draft,
  a: KindId,
  b: KindId,
  why: Why,
  does: readonly Effect[],
  terms: Terms = 'any',
): void {
  draft.rules.push({ a, b, terms, does, why });
}

const END = (to: Which): Effect => ({ do: 'end', to });

/** What `change` does to the one of the two it is done to. */
const effectsOf = ({ into, also }: Change, to: Which): Effect[] => {
  if (into === 'same') return [...also];
  return [into === 'end' ? END(to) : { do: 'turn', to, into }, ...also];
};

type StrikeOptions = { terms?: Terms; cost?: (agent: Which) => Effect[] };

/**
 * Has `agent` bring `change` about by meeting what it is to be done to.
 * `cost` is what comes of the agent.
 */
export function strike(
  draft: Draft,
  agent: KindId,
  change: Change,
  { terms = 'any', cost = () => [] }: StrikeOptions = {},
): void {
  // In a row it is the tile that does it, and no body has to meet it.
  const agentIsTile = terms !== 'row' && tileIn(draft, agent) !== null;
  const [a, b] = agentIsTile ? [change.of, agent] : [agent, change.of];
  const [who, whom]: [Which, Which] = agentIsTile ? ['b', 'a'] : ['a', 'b'];
  when(
    draft,
    a,
    b,
    change.why,
    [...effectsOf(change, whom), ...cost(who)],
    terms,
  );
}

/**
 * What the aim has done to `kind` by whatever meets it, as done to the one
 * that is `to` of another meeting; null where it is not by a meeting.
 */
export function doneTo(
  { rules, kinds }: Draft,
  kind: KindId,
  to: Which,
): Effect[] | null {
  const wanted = rules.find(
    ({ a, b, why, terms }) =>
      why === 'aim' &&
      terms !== 'row' &&
      (a === kind ? b !== kind && kinds[b]?.role !== 'place' : b === kind),
  );
  if (wanted === undefined) return null;
  const its = wanted.a === kind ? 'a' : 'b';
  return wanted.does.flatMap((effect): Effect[] => {
    if (!('to' in effect)) return [effect];
    return effect.to === its ? [{ ...effect, to }] : [];
  });
}

/** Has the player end on `foe`, a body or a tile, whatever else they have a rule for. */
export function hurts(draft: Draft, foe: KindId): void {
  const isSaid = draft.rules.some(
    ({ a, b, terms }) => a === YOU && b === foe && terms === 'any',
  );
  if (isSaid) return;
  when(draft, YOU, foe, 'peril', [END('a')]);
  draft.leads.push({ a: YOU, b: foe, bond: -0.6 });
}

/** Takes back that the player ends on `kind`. */
export function spare(draft: Draft, kind: KindId): void {
  draft.rules = draft.rules.filter(
    ({ a, b, why }) => a !== YOU || b !== kind || why !== 'peril',
  );
  draft.leads = draft.leads.filter(({ a, b }) => a !== YOU || b !== kind);
}

export const leads = (
  draft: Draft,
  a: KindId,
  b: KindId,
  weight: number,
): void => {
  draft.leads.push({ a, b, bond: weight });
};

/** Whether the draft already says what comes of the player and `kind` meeting. */
export const isMet = ({ rules }: Draft, kind: KindId): boolean =>
  rules.some(({ a, b }) => a === YOU && b === kind);

export const score = (points: number): Effect => ({ do: 'score', points });
