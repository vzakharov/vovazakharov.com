import {
  downOf,
  eastOf,
  headingOf,
  HEADINGS,
  lengthOf,
} from '@/arcade/shared/headings';

import { type Control, TICKS, YOU } from '../../../design';
import { isOffBeat } from '../../drives';
import { type Bump, guidePiece, PULL, setOff } from '../../law';
import {
  AT,
  cellBeside,
  cellOf,
  type Game,
  gapAcross,
  gapAlong,
  GROUNDED,
  HEADING,
  HUE,
  isOpen,
  isPressed,
  kindOf,
  LEFT,
  mark,
  NOBODY,
  OFF,
  paceOf,
  placeOf,
  PLAYER,
  pullAt,
  real,
  send,
  setMark,
  setReal,
  stickOf,
  STUN,
  type Tell,
  VX,
  VY,
  whole,
  type World,
  X,
  Y,
} from '../../world';

const QUARTER = HEADINGS / 4;
const HALF = HEADINGS / 2;

/**
 * How fast the player goes up from the ground, in cells a second: a little over
 * three cells high, which is how far apart ledges are.
 */
const LEAP = 16;

/**
 * How much of its velocity a body keeps each tick: of what goes along the way
 * it points, and of what goes across it.
 */
type Grip = { rolling: number; sliding: number };

const GRIPS = {
  skid: { rolling: 0.955, sliding: 0.955 },
  ship: { rolling: 0.992, sliding: 0.992 },
  // It rolls on the way it points, and hardly slides.
  car: { rolling: 0.975, sliding: 0.8 },
} satisfies Partial<Record<Control, Grip>>;

/** The speed, in cells a tick, from which a car turns every tick; below it, every third. */
const ROLLING = 0.1;

const setVelocity = (world: World, vx: number, vy: number): void => {
  setReal(world, PLAYER, VX, vx);
  setReal(world, PLAYER, VY, vy);
};

/** The player's velocity after a tick with `grip`, sped up along `heading`, never past `most`. */
function thrust(
  world: World,
  heading: number,
  gain: number,
  most: number,
  { rolling, sliding }: Grip,
): void {
  const [east, down] = [eastOf(heading), downOf(heading)];
  const [wasX, wasY] = [real(world, PLAYER, VX), real(world, PLAYER, VY)];
  const kept = gain + (wasX * east + wasY * down) * (rolling - sliding);
  const vx = wasX * sliding + east * kept;
  const vy = wasY * sliding + down * kept;
  const speed = lengthOf(vx, vy);
  const share = speed > most ? most / speed : 1;
  setVelocity(world, vx * share, vy * share);
}

/** Turned by the stick to either side as it goes, and sent on or back by it the way it points. */
function roll(world: World, pace: number): void {
  const [sx, sy] = stickOf(world);
  const speed = lengthOf(real(world, PLAYER, VX), real(world, PLAYER, VY));
  const turns = speed > ROLLING || whole(world, AT.tick) % 3 === 0 ? sx : 0;
  const heading = (mark(world, PLAYER, HEADING) + turns + HEADINGS) % HEADINGS;
  setMark(world, PLAYER, HEADING, heading);
  const gain = sy < 0 ? pace * 0.05 : sy * pace * -0.03;
  thrust(world, heading, gain, pace, GRIPS.car);
}

/** From cell to cell; one that glides goes on when the stick is let go. */
function step(
  game: Game,
  world: World,
  glides: boolean,
  tell: Tell,
  bump: Bump,
): void {
  const [sx, sy] = stickOf(world);
  const now = mark(world, PLAYER, HEADING);
  const left = real(world, PLAYER, LEFT);
  // The way asked for is kept, so that a corner is taken by asking early.
  let wanted = mark(world, PLAYER, HUE) - 1;
  if (sx !== 0 || sy !== 0) {
    const isAcross = now % HALF === 0;
    const turnsAcross = sx !== 0 && (sy === 0 || !isAcross);
    wanted = turnsAcross ? headingOf(sx, 0) : headingOf(0, sy);
    if (glides && game.design.deed?.do !== 'hue') {
      setMark(world, PLAYER, HUE, wanted + 1);
    }
  } else if (!glides) wanted = -1;
  if (left > 0) {
    // A tail would be bitten by turning straight back.
    if (wanted === (now + HALF) % HEADINGS && whole(world, AT.tail) === 0) {
      const beat = game.design.laws.time === 'beat';
      if (!beat && left < 1) {
        setMark(world, PLAYER, HEADING, wanted);
        setReal(world, PLAYER, LEFT, 1 - left);
      }
    }
    return;
  }
  if (isOffBeat(game, world)) return;
  const back = (now + HALF) % HEADINGS;
  const turnsBack = wanted === back && whole(world, AT.tail) > 0;
  if (wanted >= 0 && !turnsBack) {
    const here = cellOf(game, world, PLAYER);
    const ahead = cellBeside(
      game,
      here,
      Math.round(eastOf(wanted)),
      Math.round(downOf(wanted)),
    );
    // One that glides past a shut turning keeps on its way until it opens.
    const waits =
      glides &&
      wanted !== now &&
      (ahead === OFF || !isOpen(game, world, YOU, ahead));
    if (!waits) {
      setOff(game, world, PLAYER, wanted, tell, bump);
      return;
    }
  }
  if (glides) setOff(game, world, PLAYER, now, tell, bump);
}

/** Along the ground and up from it, or, for one that flaps, up at every beat. */
function lift(
  game: Game,
  world: World,
  flaps: boolean,
  pace: number,
  tell: Tell,
): void {
  const [sx, sy] = stickOf(world);
  const [px, py] = pullAt(game, world, PLAYER);
  // Along the ground is square to the pull, the way the stick most nearly points.
  const along = px === 0 ? sx : sy;
  const [ax, ay] = px === 0 ? [1, 0] : [0, 1];
  const vx = real(world, PLAYER, VX);
  const vy = real(world, PLAYER, VY);
  let falls = vx * px + vy * py;
  const keeps = flaps ? 0.96 : 0.6;
  const was = vx * ax + vy * ay;
  const slides = was * keeps + along * pace * (1 - keeps);
  if (along !== 0)
    setMark(world, PLAYER, HEADING, headingOf(ax * along, ay * along));
  const away = sx * -px + sy * -py > 0;
  const beats = away || (game.design.deed === null && isPressed(world));
  if (beats && flaps)
    falls = Math.max(falls - (PULL * 1.9) / TICKS / TICKS, -0.3);
  if (beats && !flaps && mark(world, PLAYER, GROUNDED) === 1) {
    falls = -LEAP / TICKS;
    tell('jump', YOU, ...placeOf(world, PLAYER));
  }
  setVelocity(world, px * falls + ax * slides, py * falls + ay * slides);
}

/** Along the bottom, or along all four edges, facing in. */
function skirt(game: Game, world: World, pace: number, rim: boolean): void {
  const [sx, sy] = stickOf(world);
  const x = real(world, PLAYER, X);
  const y = real(world, PLAYER, Y);
  const half = 0.5;
  const [least, mostX, mostY] = [half, game.wide - half, game.tall - half];
  if (!rim) {
    setMark(world, PLAYER, HEADING, 3 * QUARTER);
    const to = Math.max(least, Math.min(mostX, x + sx * pace));
    setVelocity(world, to - x, 0);
    return;
  }
  const isAt = (value: number, edge: number) => Math.abs(value - edge) < 1e-6;
  const onSide = isAt(x, least) || isAt(x, mostX);
  const onEnd = isAt(y, least) || isAt(y, mostY);
  const toX = Math.max(least, Math.min(mostX, x + sx * pace));
  const toY = Math.max(least, Math.min(mostY, y + sy * pace));
  if (sx !== 0 && onEnd && toX !== x) setVelocity(world, toX - x, 0);
  else if (sy !== 0 && onSide && toY !== y) setVelocity(world, 0, toY - y);
  else setVelocity(world, 0, 0);
  const inward = isAt(y, mostY)
    ? 3 * QUARTER
    : isAt(y, least)
      ? QUARTER
      : isAt(x, least)
        ? 0
        : HALF;
  setMark(world, PLAYER, HEADING, inward);
}

/** Round a peg while the button is up; straight on, to the next in reach, while it is down. */
function swing(game: Game, world: World, pace: number): void {
  const held = whole(world, AT.peg) - 1;
  const letsGo = isPressed(world);
  let peg = letsGo ? NOBODY : held;
  const x = real(world, PLAYER, X);
  const y = real(world, PLAYER, Y);
  const from = (body: number): readonly [number, number] => [
    gapAcross(game, x, real(world, body, X)),
    gapAlong(game, y, real(world, body, Y)),
  ];
  if (!letsGo && held < 0) {
    let least = 6 * 6;
    for (let body = 1; body < whole(world, AT.bodies); body += 1) {
      if (game.bodies[kindOf(world, body)]?.role !== 'ground') continue;
      const [dx, dy] = from(body);
      if (dx * dx + dy * dy < least) {
        least = dx * dx + dy * dy;
        peg = body;
      }
    }
  }
  world.whole[AT.peg] = peg + 1;
  const heading = mark(world, PLAYER, HEADING);
  if (peg === NOBODY) {
    send(world, PLAYER, heading, pace);
    return;
  }
  const [dx, dy] = from(peg);
  // Whichever way round it was going, it keeps going.
  const side = dx * downOf(heading) - dy * eastOf(heading) > 0 ? 1 : -1;
  const far = Math.max(0.5, lengthOf(dx, dy));
  const [tx, ty] = [(-dy / far) * side, (dx / far) * side];
  const draw = (far - 2.6) * 0.06;
  const vx = tx * pace + (dx / far) * (draw + (pace * pace) / far);
  const vy = ty * pace + (dy / far) * (draw + (pace * pace) / far);
  setVelocity(world, vx, vy);
  setMark(world, PLAYER, HEADING, headingOf(vx, vy));
}

/** Leans the place: everything heavy is pushed the way the stick is held. */
function tilt(game: Game, world: World): void {
  const [sx, sy] = stickOf(world);
  const lean = 11 / TICKS / TICKS;
  for (let body = 1; body < whole(world, AT.bodies); body += 1) {
    if (game.bodies[kindOf(world, body)]?.heavy !== true) continue;
    setReal(world, body, VX, real(world, body, VX) * 0.985 + sx * lean);
    setReal(world, body, VY, real(world, body, VY) * 0.985 + sy * lean);
  }
}

/** Has the player go as the stick says, by the game's `control`. */
export function steerPlayer(
  game: Game,
  world: World,
  control: Control,
  tell: Tell,
  bump: Bump,
): void {
  const pace = paceOf(game, world, YOU);
  const [sx, sy] = stickOf(world);
  const held = sx !== 0 || sy !== 0;
  if (control === 'tilt') tilt(game, world);
  if (kindOf(world, PLAYER) !== YOU) return;
  if (whole(world, AT.dash) > 0) {
    world.whole[AT.dash] = whole(world, AT.dash) - 1;
    if (game.bodies[YOU]?.gait === 'free') return;
  }
  const stun = mark(world, PLAYER, STUN);
  if (stun !== 0) {
    setMark(world, PLAYER, STUN, stun - Math.sign(stun));
    if (stun > 0) setVelocity(world, 0, 0);
    return;
  }
  const heading = mark(world, PLAYER, HEADING);
  switch (control) {
    case 'walk':
    case 'glide': {
      step(game, world, control === 'glide', tell, bump);
      return;
    }
    case 'float':
    case 'hand': {
      const way = held ? headingOf(sx, sy) : heading;
      send(world, PLAYER, way, held ? pace : 0);
      return;
    }
    case 'skid': {
      const way = held ? headingOf(sx, sy) : heading;
      setMark(world, PLAYER, HEADING, way);
      thrust(world, way, held ? pace * 0.09 : 0, pace, GRIPS.skid);
      return;
    }
    case 'ship': {
      const turned = (heading + sx + HEADINGS) % HEADINGS;
      setMark(world, PLAYER, HEADING, turned);
      thrust(world, turned, sy < 0 ? pace * 0.05 : 0, pace, GRIPS.ship);
      return;
    }
    case 'car': {
      roll(world, pace);
      return;
    }
    case 'run':
    case 'flap': {
      lift(game, world, control === 'flap', pace, tell);
      return;
    }
    case 'rail':
    case 'rim': {
      skirt(game, world, pace, control === 'rim');
      return;
    }
    case 'swing': {
      swing(game, world, pace);
      return;
    }
    case 'turret': {
      const turned = (heading + sx + HEADINGS) % HEADINGS;
      setMark(world, PLAYER, HEADING, turned);
      setVelocity(world, 0, 0);
      return;
    }
    case 'drop': {
      guidePiece(game, world, tell);
      return;
    }
    case 'tilt': {
      return;
    }
    default: {
      throw new TypeError(`Not a control: ${String(control satisfies never)}`);
    }
  }
}
