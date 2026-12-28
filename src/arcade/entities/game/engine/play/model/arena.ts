import {
  FOUR_WAYS,
  isPlumb,
  isToPoint,
  isVast,
  type KindId,
  NOTHING,
  type Plan,
} from '../../../design';
import { happens } from '../../law';
import {
  AT,
  cellBeside,
  columnOf,
  type Game,
  lay,
  levelsOf,
  OFF,
  pick,
  roadCells,
  rowOf,
  tileAt,
  whole,
  type World,
} from '../../world';

/** Lays `kind` wherever `isWall` says of a column and a row. */
function lie(
  game: Game,
  world: World,
  kind: KindId,
  isWall: (x: number, y: number) => boolean,
): void {
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (isWall(columnOf(game, cell), rowOf(game, cell))) {
      lay(game, world, cell, kind);
    }
  }
}

/**
 * A maze with a lane one cell wide on the odd cells, dug from its middle, and
 * a share of its dead ends opened, so that there is always a second way.
 */
function maze(game: Game, world: World, wall: KindId): void {
  const { wide, tall } = game;
  lie(game, world, wall, () => true);
  const inside = (x: number, y: number) =>
    x > 0 && y > 0 && x < wide - 1 && y < tall - 1;
  const at = (x: number, y: number) => y * wide + x;
  const path = [at(1, 1)];
  lay(game, world, at(1, 1), NOTHING);
  while (path.length > 0) {
    const cell = path.at(-1) ?? 0;
    const [x, y] = [columnOf(game, cell), rowOf(game, cell)];
    const ways = FOUR_WAYS.filter(
      ([dx, dy]) =>
        inside(x + dx * 2, y + dy * 2) &&
        tileAt(world, at(x + dx * 2, y + dy * 2)) === wall,
    );
    const way = ways[pick(world, Math.max(1, ways.length))];
    if (way === undefined) {
      // Coming back from a dead end is when a way through it may be broken.
      const [dx, dy] = FOUR_WAYS[pick(world, 4)] ?? FOUR_WAYS[0];
      if (inside(x + dx * 2, y + dy * 2) && happens(world, 0.3)) {
        lay(game, world, at(x + dx, y + dy), NOTHING);
      }
      path.pop();
      continue;
    }
    lay(game, world, at(x + way[0], y + way[1]), NOTHING);
    lay(game, world, at(x + way[0] * 2, y + way[1] * 2), NOTHING);
    path.push(at(x + way[0] * 2, y + way[1] * 2));
  }
}

/** Caves: noise, smoothed until it is rock and hollows. */
function caves(game: Game, world: World, wall: KindId): void {
  lie(game, world, wall, () => happens(world, 0.4));
  for (let pass = 0; pass < 3; pass += 1) {
    const next = Array.from({ length: game.cells }, (_, cell) => {
      let near = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const beside = cellBeside(game, cell, dx, dy);
          if (beside === OFF || tileAt(world, beside) === wall) near += 1;
        }
      }
      return near >= 5;
    });
    lie(game, world, NOTHING, (x, y) => next[y * game.wide + x] === false);
    lie(game, world, wall, (x, y) => next[y * game.wide + x] === true);
  }
}

/** Ledges a leap apart, each with a gap in it. */
function ledges(game: Game, world: World, wall: KindId): void {
  const { wide, tall } = game;
  lie(game, world, wall, (_, y) => y === tall - 1);
  for (let y = tall - 4; y > 1; y -= 3) {
    const many = isVast(game) ? Math.round(wide / 12) : 2;
    const gaps = Array.from({ length: many }, () => pick(world, wide));
    const width = 3 + pick(world, 2);
    lie(
      game,
      world,
      wall,
      (x, row) =>
        row === y && gaps.every((from) => (x - from + wide) % wide >= width),
    );
  }
}

/** Ledges where the ground is not simply below: along every third level above it, each with two gaps. */
function terraces(game: Game, world: World, wall: KindId): void {
  const { design, wide, tall } = game;
  const { board, laws, kinds } = design;
  const core = kinds.find(({ stock }) => stock.place === 'core');
  const ground = (core?.stock.count ?? 1) - 1;
  const levels = levelsOf(board, laws.pull)[whole(world, AT.down)] ?? [];
  const isInside = (cell: number): boolean => {
    const [x, y] = [columnOf(game, cell), rowOf(game, cell)];
    return x > 0 && y > 0 && x < wide - 1 && y < tall - 1;
  };
  for (let height = ground + 3; height < levels.length - 2; height += 3) {
    const level = levels[height] ?? [];
    // A ring that the edge cuts through would shut in what is beyond it.
    if (isToPoint(laws.pull) && !level.every((cell) => isInside(cell))) {
      continue;
    }
    const gaps = [0, 1].map(() => level[pick(world, level.length)] ?? OFF);
    const width = 1 + pick(world, 2);
    for (const cell of level) {
      const isGap = gaps.some(
        (gap) =>
          Math.abs(columnOf(game, cell) - columnOf(game, gap)) <= width &&
          Math.abs(rowOf(game, cell) - rowOf(game, gap)) <= width,
      );
      if (!isGap) lay(game, world, cell, wall);
    }
  }
}

/** Rooms three by two, more of them on a vast board, a door in every wall between. */
function rooms(game: Game, world: World, wall: KindId): void {
  const { wide, tall } = game;
  const columns = isVast(game) ? Math.round(wide / 8) : 3;
  const rows = isVast(game) ? Math.round(tall / 9) : 2;
  /** Where the walls between are, along a side, and where the doors, half-way between those. */
  const parted = (side: number, many: number) => ({
    walls: Array.from({ length: many - 1 }, (_, nth) =>
      Math.floor(((nth + 1) * side) / many),
    ),
    doors: Array.from({ length: many }, (_, nth) =>
      Math.floor(((2 * nth + 1) * side) / (2 * many)),
    ),
  });
  const [across, down] = [parted(wide, columns), parted(tall, rows)];
  lie(
    game,
    world,
    wall,
    (x, y) => across.walls.includes(x) || down.walls.includes(y),
  );
  const open = (x: number, y: number): void => {
    lay(game, world, y * wide + x, NOTHING);
  };
  for (const x of across.walls) {
    for (const y of down.doors) {
      open(x, y);
      open(x, y + 1);
    }
  }
  for (const x of across.doors) {
    for (const y of down.walls) {
      open(x, y);
      if (!across.walls.includes(x + 1)) open(x + 1, y);
    }
  }
}

type Layer = (game: Game, world: World, wall: KindId) => void;

/** How each plan is laid; null for one that is no more than its edges. */
const LAYERS: Record<Plan, Layer | null> = {
  open: null,
  maze,
  caves,
  ledges: (game, world, wall) => {
    const along = isPlumb(game.design.laws.pull) ? ledges : terraces;
    along(game, world, wall);
  },
  rooms,
  pillars: (game, world, wall) => {
    const every = 3 + pick(world, 2);
    lie(
      game,
      world,
      wall,
      (x, y) => x % every === every - 1 && y % every === every - 1,
    );
  },
  blocks: (game, world, wall) => {
    const spread = isVast(game) ? Math.round(game.cells / 432) : 1;
    const count = (5 + pick(world, 4)) * spread;
    for (let n = 0; n < count; n += 1) {
      const [bw, bh] = [1 + pick(world, 4), 1 + pick(world, 3)];
      const bx = 1 + pick(world, game.wide - bw - 1);
      const by = 1 + pick(world, game.tall - bh - 1);
      // Each is laid with its likeness across the middle.
      lie(
        game,
        world,
        wall,
        (x, y) =>
          y >= by &&
          y < by + bh &&
          [x, game.wide - 1 - x].some((at) => at >= bx && at < bx + bw),
      );
    }
  },
  rings: (game, world, wall) => {
    const { wide, tall } = game;
    lie(game, world, wall, (x, y) => {
      const ring = Math.min(x, y, wide - 1 - x, tall - 1 - y);
      if (ring % 3 !== 2 || ring > Math.min(wide, tall) / 2 - 2) return false;
      // Openings by turns in the sides and in the ends.
      return ring % 6 === 2
        ? Math.abs(x - wide / 2) > 1.6
        : Math.abs(y - tall / 2) > 1.6;
    });
  },
  lanes: null,
  solid: (game, world, wall) => {
    lie(game, world, wall, (_, y) => y > 1);
    const hollows = 4 + pick(world, 3);
    for (let n = 0; n < hollows; n += 1) {
      // The first is in the middle, for whoever comes in there.
      const isFirst = n === 0;
      const hx = isFirst
        ? Math.floor(game.wide / 2) - 2
        : pick(world, game.wide - 4);
      const hy = isFirst
        ? Math.floor(game.tall / 2)
        : 3 + pick(world, game.tall - 5);
      lie(game, world, NOTHING, (x, y) => y === hy && x >= hx && x < hx + 4);
    }
  },
  halves: (game, world, wall) => {
    const middle = Math.floor(game.wide / 2);
    const { laws, control } = game.design;
    if (laws.pull === 'down' && control !== 'drop') {
      // Where things fall, whoever is there can only send them over the top.
      const net = Math.round(game.tall * 0.64);
      lie(game, world, wall, (x, y) => x === middle && y >= net);
      return;
    }
    const gap = 2 + pick(world, game.tall - 6);
    lie(game, world, wall, (x, y) => x === middle && (y < gap || y >= gap + 3));
  },
  loop: (game, world, wall) => {
    lie(game, world, wall, () => true);
    for (const cell of roadCells(game, world)) lay(game, world, cell, NOTHING);
  },
};

/**
 * Fills a third of each side in at every corner, so that pieces that fall to
 * all four have a well to each.
 */
function fourWells(game: Game, world: World, wall: KindId): void {
  const { wide, tall } = game;
  const [across, along] = [Math.round(wide / 3), Math.round(tall / 3)];
  lie(
    game,
    world,
    wall,
    (x, y) =>
      Math.min(x, wide - 1 - x) < across && Math.min(y, tall - 1 - y) < along,
  );
}

/** Lays the arena out: its plan, and where its edges are walls, a wall all round. */
export function layOut(game: Game, world: World): void {
  const { board, laws, control } = game.design;
  const { plan, wall } = board;
  if (wall === NOTHING) return;
  LAYERS[plan]?.(game, world, wall);
  if (laws.pull === 'out' && control === 'drop') {
    fourWells(game, world, wall);
  }
  const { wide, tall } = game;
  const isShut = laws.edges === 'wall';
  const isTube = laws.edges === 'tube';
  if (!isShut && !isTube) return;
  if (plan === 'lanes' || plan === 'solid') return;
  lie(
    game,
    world,
    wall,
    (x, y) =>
      y === 0 || y === tall - 1 || (isShut && (x === 0 || x === wide - 1)),
  );
}

/** Lays one more ring of wall, from the outside in. */
export function closeIn(game: Game, world: World): void {
  const ring = whole(world, AT.closed) + 1;
  const { wide, tall, design } = game;
  if (ring > Math.min(wide, tall) / 2 - 2) return;
  world.whole[AT.closed] = ring;
  lie(
    game,
    world,
    design.board.wall,
    (x, y) => Math.min(x, y, wide - 1 - x, tall - 1 - y) === ring,
  );
}
