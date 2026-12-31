import type { Aim, Control, Design, Kind } from '@/arcade/entities/game';
import type { Suited, Temper } from '@/arcade/entities/theme';

const HUNTS: ReadonlySet<string> = new Set([
  'chase',
  'stalk',
  'statue',
  'echo',
  'march',
]);
const HURRIED: ReadonlySet<Control> = new Set([
  'glide',
  'ship',
  'car',
  'rail',
  'run',
]);
const PATIENT: ReadonlySet<Control> = new Set(['hand', 'tilt', 'walk']);
const THOUGHTFUL: ReadonlySet<Aim['want']> = new Set([
  'joined',
  'apart',
  'order',
  'band',
  'penned',
  'cover',
  'many',
]);

const asShare = (value: number): number => Math.max(0, Math.min(1, value));

/** How much of a threat a kind is by itself. */
function menaceOf(kind: Kind): number {
  if (kind.role === 'hazard') return 0.2;
  if (kind.role !== 'foe') return 0;
  if (kind.form === 'tile') return 0.25;
  const many = Math.max(1, kind.stock.count) + kind.stock.more;
  const hunts = HUNTS.has(kind.drive.do) ? 1.4 : 0.8;
  return Math.min(0.7, (hunts * many * kind.speed) / 22);
}

/** What a game is like to be in, as far as its design says. */
export function temperOf(design: Design): Temper {
  const { kinds, laws, losses, control, deed, aim, reactions } = design;
  const { lives, meter, quickens } = design;
  const menace = kinds.reduce((sum, kind) => sum + menaceOf(kind), 0);
  const isLate = losses.some(({ when }) => when === 'late');
  const isYours = laws.time === 'yours';
  const shoots = deed?.do === 'shoot';
  const threat = asShare(
    menace +
      0.25 * Number(laws.litWithin > 0) +
      0.25 * Number(laws.closesEvery > 0) +
      0.15 * Number(lives === 1),
  );
  const haste = asShare(
    0.3 * Number(isLate) +
      0.3 * Number((meter?.drains ?? 0) > 0) +
      0.2 * Number(HURRIED.has(control)) +
      0.2 * Number(shoots) +
      quickens -
      0.5 * Number(isYours),
  );
  const puzzle = asShare(
    0.4 * Number(THOUGHTFUL.has(aim.want)) +
      0.2 * Number(PATIENT.has(control)) +
      0.3 * Number(laws.time !== 'flows') +
      0.2 * Number(menace === 0) +
      0.15 * Number(reactions.length > 0) -
      0.3 * Number(shoots),
  );
  const calm = asShare(
    0.9 - 0.9 * threat - 0.6 * haste + 0.2 * Number(isYours),
  );
  return { threat, haste, calm, puzzle };
}

/** What sets a game apart from the others of its machine, which each have music of their own. */
export const gistOf = ({ aim, control, board, deed, kinds }: Design): string =>
  [
    aim.want,
    control,
    board.plan,
    deed?.do ?? 'no deed',
    ...kinds.map((kind) => (kind.form === 'tile' ? kind.role : kind.drive.do)),
  ].join(' ');

/** `weight` and what `temper` adds to it. */
export function suited({ odds, suits }: Suited, temper: Temper): number {
  const { threat = 0, haste = 0, calm = 0, puzzle = 0 } = suits;
  return (
    odds +
    threat * temper.threat +
    haste * temper.haste +
    calm * temper.calm +
    puzzle * temper.puzzle
  );
}
