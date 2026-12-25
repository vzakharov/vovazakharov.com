import type { Beam } from '../../hardware';
import type { Kit } from '../../kit';
import type { Gaze } from '../model/sight';
import { aboveOf, flatGazeOf, nearOf } from './above';
import type { Painter } from './actors';
import { afarGazeOf, afarOf } from './afar';
import { glyphsOf } from './glyphs';
import { raisedGazeOf, raisedOf } from './raised';
import { segmentsOf } from './segments';
import { towerGazeOf, towerOf } from './tower';
import { tunnelGazeOf, tunnelOf } from './tunnel';
import { wiresOf } from './wires';

type Way = {
  /** Paints in dots. */
  painter: (kit: Kit) => Painter;
  /** How its places are seen, for what paints in lines, and what is drawn before them. */
  gaze: (kit: Kit) => { gaze: Gaze; before: Painter | null };
};

const bare =
  (gazeOf: (kit: Kit) => Gaze): Way['gaze'] =>
  (kit) => ({
    gaze: gazeOf(kit),
    before: null,
  });

const PAINTERS: Record<Kit['view'], Way> = {
  above: { painter: aboveOf, gaze: bare(flatGazeOf) },
  near: { painter: nearOf, gaze: bare(flatGazeOf) },
  raised: { painter: raisedOf, gaze: bare(raisedGazeOf) },
  tunnel: { painter: tunnelOf, gaze: bare(tunnelGazeOf) },
  tower: { painter: towerOf, gaze: bare(towerGazeOf) },
  floor: {
    painter: (kit) => afarOf(kit, 'floor'),
    gaze: (kit) => afarGazeOf(kit, 'floor'),
  },
  chase: {
    painter: (kit) => afarOf(kit, 'chase'),
    gaze: (kit) => afarGazeOf(kit, 'chase'),
  },
  cockpit: {
    painter: (kit) => afarOf(kit, 'cockpit'),
    gaze: (kit) => afarGazeOf(kit, 'cockpit'),
  },
};

/** What paints the games of `kit`'s machine: with `beam` where its tube has one, else in letters, segments or dots. */
export function painterOf(kit: Kit, beam: Beam | null): Painter {
  const { painter, gaze } = PAINTERS[kit.view];
  if (beam !== null) return wiresOf(kit, gaze(kit), beam);
  if (kit.view === 'above' && kit.chip === 'terminal') return glyphsOf(kit);
  if (kit.view === 'above' && kit.chip === 'lcd') return segmentsOf(kit);
  return painter(kit);
}
