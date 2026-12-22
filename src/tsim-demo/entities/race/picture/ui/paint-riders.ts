import {
  alongNow,
  COLUMNS,
  heightOf,
  layerOf,
  type Race,
  type Rider,
  runOf,
  spotOfRider,
  sure,
} from '../../rulebook';
import { circle, fill, glow, letter, stroke, thin } from './brush';
import type { Look } from './look';

/** How long you wait at a neuron before the picture says so, in seconds, and before it says how to get out. */
const TOLD_AFTER = 0.25;
const TOLD_THE_WAY_AFTER = 0.9;

/** What stands under a racer: who it is before the race, and what holds you up during it. */
function captionOf(race: Race, { who, waited, column }: Rider, { says }: Look) {
  if (race.phase === 'ready') return says[who];
  if (who !== 'you') return '';
  if (waited > TOLD_THE_WAY_AFTER) return says.goBack;
  return waited > TOLD_AFTER && runOf(column) === 0 ? says.waiting : '';
}

/** `left` is where the left edge of the picture is on the track. */
export function paintRider(
  brush: CanvasRenderingContext2D,
  race: Race,
  rider: Rider,
  look: Look,
  left: number,
) {
  const { palette, labelFont } = look;
  const { who, trail, hurt } = rider;
  const yours = who === 'you';
  const ink = palette[who];
  const [x, ground] = spotOfRider(race, rider, alongNow(race, rider));
  const height = heightOf(rider);
  const y = ground - height;
  if (height > 0) {
    brush.beginPath();
    brush.ellipse(x, ground, 11 - height * 0.1, 4, 0, 0, Math.PI * 2);
    fill(brush, thin(palette.lost, 0.6));
  }
  for (let i = 1; i < trail.length; i += 1) {
    const share = i / trail.length;
    brush.beginPath();
    brush.moveTo(...sure(trail[i - 1]));
    brush.lineTo(...sure(trail[i]));
    stroke(brush, thin(ink, share * 0.7), share * 6);
  }
  const hit = yours && hurt > 0.5;
  glow(brush, x, y, hit ? 48 : 34, hit ? palette.flash : ink, 0.6);
  circle(brush, x, y, (yours ? 9 : 8) + height * 0.07);
  fill(brush, ink);
  stroke(brush, palette.edge, 2);
  const caption = captionOf(race, rider, look);
  if (!caption) return;
  const font = `700 15px ${labelFont}`;
  brush.font = font;
  const half = brush.measureText(caption).width / 2;
  letter(brush, caption, Math.max(x, left + half + 14), y + 36, {
    font,
    letterInk: ink,
    edge: thin(palette.edge, 0.75),
  });
}

/** A line for the run you are on, with both racers on it. */
export function paintProgress(
  brush: CanvasRenderingContext2D,
  race: Race,
  { palette }: Look,
  up: number,
) {
  const { you, friend, view } = race;
  const start = Math.max(view.across * 0.05, 16) + 6;
  const long = view.across - start * 2;
  const y = view.fullHeight - up;
  brush.beginPath();
  brush.moveTo(start, y);
  brush.lineTo(start + long, y);
  stroke(brush, thin(palette.wire, 0.45), 2);
  for (const rider of [friend, you]) {
    const share = (layerOf(rider.column) + rider.along) / COLUMNS;
    brush.globalAlpha = runOf(rider.column) === runOf(you.column) ? 1 : 0.45;
    circle(brush, start + long * share, y, 7);
    fill(brush, palette[rider.who]);
    stroke(brush, palette.edge, 2);
    brush.globalAlpha = 1;
  }
}
