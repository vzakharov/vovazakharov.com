import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged } from '@/kernel/shared/typings';

import {
  alongNow,
  busyness,
  choiceAhead,
  type Race,
  type Spike,
  spotOn,
  type Wire,
  wireAhead,
  wiresFrom,
} from '../../rulebook';
import { stroke, thin } from './brush';
import type { Look } from './look';

const PIECES = 22;

/** Draws every strand of a wire, from one place along it to another. */
function strands(
  brush: CanvasRenderingContext2D,
  race: Race,
  column: number,
  wire: Wire,
  { start = 0, end = 1 } = {},
) {
  brush.beginPath();
  for (let k = 0; k < wire.strands; k += 1) {
    const offset = k - (wire.strands - 1) / 2;
    brush.moveTo(...spotOn(race, column, wire, start, offset));
    for (let i = 1; i <= PIECES; i += 1) {
      const along = start + ((end - start) * i) / PIECES;
      brush.lineTo(...spotOn(race, column, wire, along, offset));
    }
  }
}

/** All wires, the busier the brighter, and your way in the colour that is yours. */
export function paintWires(
  brush: CanvasRenderingContext2D,
  race: Race,
  look: Look,
  { from, to }: Ranged,
) {
  const { palette } = look;
  for (let column = from; column <= to; column += 1) {
    for (const wire of wiresFrom(race, column)) {
      const busy = busyness(race, column, wire.source);
      strands(brush, race, column, wire);
      stroke(brush, thin(palette.wire, 0.18 + 0.67 * busy), 0.9 + 1.7 * busy);
    }
  }
  if (race.phase === 'over') return;
  const { you } = race;
  const along = alongNow(race, you);
  strands(
    brush,
    race,
    you.column,
    you.wire,
    you.goingBack ? { end: along } : { start: along },
  );
  stroke(brush, palette.you, 2);
  const next = wireAhead(race);
  if (next) {
    strands(brush, race, choiceAhead(race).column, next);
    stroke(brush, palette.you, 2);
  }
}

/** Whether you will run into it if you neither jump nor steer away. */
function inYourWay({ you }: Race, spike: Spike): boolean {
  return (
    !spike.caughtBy &&
    spike.wire === you.wire &&
    spike.column === you.column &&
    (you.goingBack ? spike.along < you.along : spike.along > you.along) &&
    Math.abs(spike.offMiddle - you.offMiddle) < 0.6
  );
}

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
  if (around !== null) stroke(brush, around, 9.5);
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
