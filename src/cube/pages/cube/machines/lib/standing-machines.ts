import { scaled, unit3 } from '@/gpu/shared/view';

import type { Slot } from '@/arcade/entities/game';

import { machineIn } from '@/cube/shared/backend-protocol';
import { METRE } from '@/cube/shared/lib/room-shape';
import {
  blended,
  type Facet,
  inPlace,
  minus,
  placed,
  plus,
  type Quad,
  type Room,
  roomKey,
  type Setting,
  type Vec3,
} from '@/cube/entities/world';
import type { Cabinet } from '@/cube/features/decor';

import { pack, type RoomLook, type Scenery } from '../../mesh';
import type { Placing } from './awake';
import { GLASS_PARTS } from './glass-parts';
import { centreOf, liesFlat } from './seat';
import { slotOf } from './slot';
import { wakingOf, type WithWaking } from './waking';

/** One machine's faces that its own pictures are on, in the eye's frame. */
export type Glazing = {
  /** Its glass and its marquee. */
  lit: Scenery;
  /** What the light of its glass falls on. */
  thrown: Scenery;
  /** The bands on its sides, printed as its marquee is. */
  bands: Scenery;
};

/** A machine where it stands in the rooms drawn: which game it holds, and its glass in the eye's frame. */
export type StandingMachine = Placing &
  WithWaking & {
    slot: Slot;
    built: Cabinet;
    glazing: () => Glazing;
  };

/** How far a live face is drawn before the cabinet's own, and the light before what it falls on. */
const LIVE_BEFORE = 0.003 * METRE;
const LIGHT_BEFORE = 0.002 * METRE;

/** The floor's pool of light: how wide, how far out, and how far over the floor. */
const POOL = { wide: 1.3 * METRE, long: 0.85 * METRE, over: 0.003 * METRE };

const partOf = (
  { corners, normal, room }: Facet,
  part: keyof typeof GLASS_PARTS,
  before: number,
): Quad => {
  const out = scaled(normal, before);
  const [a, b, c, d] = corners;
  return {
    room,
    normal,
    corners: [plus(a, out), plus(b, out), plus(c, out), plus(d, out)],
    surface: 'screen',
    paint: GLASS_PARTS[part],
  };
};

const level = ([x, , z]: Vec3, y: number): Vec3 => [x, y, z];

/** The floor before a cabinet whose glass stands up, lit by it; none under one that lies flat. */
function poolOf({ room, glass, panel }: Cabinet): Facet[] {
  if (liesFlat(glass)) return [];
  const [left, right] = panel.corners;
  const out = unit3(level(glass.normal, 0));
  const across = unit3(level(minus(right, left), 0));
  const near = level(blended(left, right, 0.5), POOL.over);
  const half = scaled(across, POOL.wide / 2);
  const far = plus(near, scaled(out, POOL.long));
  return [
    {
      room,
      normal: [0, 1, 0],
      corners: [
        minus(far, half),
        plus(far, half),
        plus(near, half),
        minus(near, half),
      ],
    },
  ];
}

/** `cabinets` of `setting`'s room as an eye in room `from` has them, each face taking its room's look. */
export function standingIn(
  setting: Setting,
  cabinets: readonly Cabinet[],
  from: Room,
  lookOf: (room: Room) => RoomLook,
): StandingMachine[] {
  const place = placed(from, setting.room);
  const stood = (quads: readonly Quad[]): Scenery =>
    pack(inPlace(quads, place), lookOf);
  return cabinets.map((cabinet) => {
    const { ordinal, glass, marquee, panel, bands } = cabinet;
    const { origin, roomSide } = place;
    const slot = slotOf(setting, ordinal);
    return {
      id: machineIn(roomKey(setting.room), ordinal),
      slot,
      waking: () => wakingOf(slot),
      built: cabinet,
      centredAt: plus(origin, scaled(centreOf(glass), roomSide)),
      faces: glass.normal,
      glazing: () => ({
        lit: stood([
          partOf(glass, 'tube', LIVE_BEFORE),
          partOf(marquee, 'marquee', LIVE_BEFORE),
        ]),
        thrown: stood([
          partOf(panel, 'sheen', LIGHT_BEFORE),
          ...poolOf(cabinet).map((pool) => partOf(pool, 'pool', 0)),
        ]),
        bands: stood(
          bands.map((band) => ({
            ...partOf(band, 'marquee', LIGHT_BEFORE),
            surface: 'paper',
          })),
        ),
      }),
    };
  });
}

/** Whatever has machines in sight. */
export type WithMachines = { machines: readonly StandingMachine[] };
