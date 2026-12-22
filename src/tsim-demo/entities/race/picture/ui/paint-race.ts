import { alongNow, type Race, spotOfRider, YOUR_PLACE } from '../../rulebook';
import { thin } from './brush';
import { layFog } from './fog';
import type { Look } from './look';
import { paintColumns } from './paint-columns';
import { paintProgress, paintRider } from './paint-riders';
import { paintSpikes, paintWires } from './paint-wires';

/** Fades the far end of the track, which is also where words turn up before anyone can read them. */
function layVeil(brush: CanvasRenderingContext2D, { view }: Race, ink: string) {
  const { across, fullHeight } = view;
  const veil = brush.createLinearGradient(across * 0.6, 0, across, 0);
  veil.addColorStop(0, thin(ink, 0));
  veil.addColorStop(0.75, thin(ink, 0.72));
  veil.addColorStop(1, thin(ink, 0.97));
  brush.fillStyle = veil;
  brush.fillRect(across * 0.6, 0, across * 0.4, fullHeight);
}

/** Draws a race as it now stands onto a canvas whose units are the frame's pixels. */
export function paintRace(
  brush: CanvasRenderingContext2D,
  race: Race,
  look: Look,
) {
  const { palette, fog, progressAt } = look;
  const { view, you, friend, filled } = race;
  brush.clearRect(0, 0, view.across, view.fullHeight);
  if (palette.backdrop) {
    const [top, middle, bottom] = palette.backdrop;
    const sky = brush.createLinearGradient(0, 0, 0, view.fullHeight);
    sky.addColorStop(0, top);
    sky.addColorStop(0.5, middle);
    sky.addColorStop(1, bottom);
    brush.fillStyle = sky;
    brush.fillRect(0, 0, view.across, view.fullHeight);
  }
  if (fog) layFog(brush, race, fog, { passing: 0.08, long: 1.7, density: 0.5 });

  const [yours] = spotOfRider(race, you, alongNow(race, you));
  const left = yours - view.across * YOUR_PLACE;
  const inSight = {
    from: Math.max(0, Math.floor(left / view.layer) - 1),
    // Asked about a column beyond those, the race would settle it too early.
    to: Math.min(filled, Math.ceil((left + view.across) / view.layer) + 1),
  };
  brush.save();
  brush.translate(-left, 0);
  brush.lineCap = 'round';
  paintWires(brush, race, look, inSight);
  paintSpikes(brush, race, look, inSight);
  paintColumns(brush, race, look, inSight, left);
  paintRider(brush, race, friend, look, left);
  paintRider(brush, race, you, look, left);
  brush.restore();

  if (fog)
    layFog(brush, race, fog, { passing: 0.35, long: 2.6, density: 0.28 });
  if (palette.veil !== null) layVeil(brush, race, palette.veil);
  if (progressAt !== null) paintProgress(brush, race, look, progressAt);
}
