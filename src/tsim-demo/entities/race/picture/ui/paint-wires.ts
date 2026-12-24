import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged } from '@/kernel/shared/typings';

import {
  alongNow,
  busyness,
  choiceAhead,
  edgeOf,
  goneFrom,
  type Race,
  sharesStrand,
  type Spike,
  spotOn,
  type Wire,
  wireAhead,
  wiresFrom,
} from '../../rulebook';
import { stroke, thin } from './brush';
import type { Look } from './look';

const PIECES = 22;

/** Which strands of a wire to draw, `from` one up to but without another, and from how far along it on. */
type Part = Ranged & { start?: number };

/** Draws strands of a wire: all it has, unless told which. */
function strands(
  brush: CanvasRenderingContext2D,
  race: Race,
  column: number,
  wire: Wire,
  part?: Part,
) {
  const { from, to, start = 0 } = part ?? { from: 0, to: wire.strands };
  brush.beginPath();
  for (let k = from; k < to; k += 1) {
    const offset = k - edgeOf(wire);
    brush.moveTo(...spotOn(race, column, wire, start, offset));
    for (let i = 1; i <= PIECES; i += 1) {
      const along = start + ((1 - start) * i) / PIECES;
      brush.lineTo(...spotOn(race, column, wire, along, offset));
    }
  }
}

/** Dots a lost strand is drawn in: a dash and a gap, in pixels, which round caps turn into dots. */
const LOST_DOTS = [0.5, 7];

/** All wires of a column, the busier the brighter, with the strands the lessons have added and taken away. */
function paintGap(
  brush: CanvasRenderingContext2D,
  race: Race,
  { palette }: Look,
  column: number,
) {
  for (const wire of wiresFrom(race, column)) {
    const { source, strands: to, untaught } = wire;
    const busy = busyness(race, column, source);
    const width = 0.9 + 1.7 * busy;
    strands(brush, race, column, wire, { from: 0, to: Math.min(to, untaught) });
    stroke(brush, thin(palette.wire, 0.18 + 0.67 * busy), width);
    if (to > untaught) {
      strands(brush, race, column, wire, { from: untaught, to });
      brush.setLineDash(palette.addedDash);
      stroke(brush, thin(palette.added, 0.45 + 0.5 * busy), width);
      brush.setLineDash([]);
    }
  }
  brush.setLineDash(LOST_DOTS);
  for (const wire of [...wiresFrom(race, column), ...goneFrom(race, column)]) {
    const { strands: from, untaught: to } = wire;
    if (to <= from) continue;
    strands(brush, race, column, wire, { from, to });
    stroke(brush, thin(palette.gone, 0.7), 2);
  }
  brush.setLineDash([]);
}

/** Draws the strands just laid out as your way. */
function strokeWay(brush: CanvasRenderingContext2D, { palette }: Look) {
  const { width, clear } = palette.way;
  if (clear > 0) stroke(brush, palette.edge, width + clear * 2);
  stroke(brush, palette.you, width);
}

/** All wires, and your way in the colour that is yours. */
export function paintWires(
  brush: CanvasRenderingContext2D,
  race: Race,
  look: Look,
  { from, to }: Ranged,
) {
  for (let gap = from; gap <= to; gap += 1) {
    paintGap(brush, race, look, gap);
  }
  if (race.phase === 'over') return;
  const { you } = race;
  const { column, wire } = you;
  strands(brush, race, column, wire, {
    from: 0,
    to: wire.strands,
    start: alongNow(race, you),
  });
  strokeWay(brush, look);
  const next = wireAhead(race);
  if (next) {
    strands(brush, race, choiceAhead(race).column, next);
    strokeWay(brush, look);
  }
}

/** Whether you will run into it if you neither jump nor steer away. */
const inYourWay = ({ you }: Race, spike: Spike): boolean =>
  sharesStrand(you, spike) && spike.along > you.along;

const LONG = 16;

/** Draws spikes of one kind. A `tint` takes the place of what makes the kind stand out. */
function dashes(
  brush: CanvasRenderingContext2D,
  race: Race,
  { palette }: Look,
  spikes: readonly Spike[],
  kind: Spike['kind'],
  tint?: string,
) {
  brush.beginPath();
  for (const spike of spikes) {
    if (spike.kind !== kind) continue;
    const { column, wire, offMiddle, caughtBy } = spike;
    // A caught one keeps up with the racer.
    const along = alongNow(race, {
      ...pick(spike, 'along'),
      ...pick(caughtBy ?? spike, 'speed'),
    });
    const tail = Math.max(0, along - LONG / race.view.layer);
    brush.moveTo(...spotOn(race, column, wire, tail, offMiddle));
    brush.lineTo(...spotOn(race, column, wire, along, offMiddle));
  }
  const { core, rim } = kind > 0 ? palette.white : palette.black;
  const tintsCore = kind > 0;
  stroke(
    brush,
    thin(palette.edge, kind > 0 ? 0.75 : 0.6),
    rim === null ? 9 : 12,
  );
  const around = tintsCore ? rim : (tint ?? rim);
  if (around !== null) {
    // A line the kind does not have needs a gap to be told from the core.
    const gap = rim === null;
    stroke(brush, around, gap ? 13 : 9.5);
    if (gap) stroke(brush, palette.edge, 9);
  }
  stroke(brush, tintsCore ? (tint ?? core) : core, 5.5);
}

export function paintSpikes(
  brush: CanvasRenderingContext2D,
  race: Race,
  look: Look,
  { from, to }: Ranged,
) {
  const { palette } = look;
  const seen = race.spikes.filter(
    ({ column }) => column >= from && column <= to,
  );
  const paint = (spikes: Spike[], tint?: string) => {
    dashes(brush, race, look, spikes, 1, tint);
    dashes(brush, race, look, spikes, -1, tint);
  };
  paint(seen);
  if (race.phase === 'over') return;
  paint(
    seen.filter((spike) => inYourWay(race, spike)),
    palette.danger,
  );
  paint(
    seen.filter((spike) => spike.caughtBy === race.you),
    palette.you,
  );
}
