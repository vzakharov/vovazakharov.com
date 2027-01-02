import { pick } from '@/kernel/shared/lib/collections';
import type { WithOnError } from '@/kernel/shared/typings';

import type { Stepped } from '@/arcade/shared/steps';

import type { Emptied } from '@/cube/entities/ledger';
import {
  type Ajar,
  boughtFirst,
  doorLeaf,
  faces,
  type Facet,
  type Facing,
  type Find,
  furnishedRooms,
  inPlace,
  type InRoomOf,
  isSameWall,
  landingsSeen,
  type LyingPen,
  maze,
  mazeBuilt,
  pastWall,
  placed,
  planted,
  plaquesSeen,
  plus,
  type Pose,
  type Quad,
  type Room,
  roomKey,
  type Setting,
  type Settings,
  sight,
  sightBeyond,
  type Sign,
  signPost,
  signsSeen,
  type Slanted,
  stationBoardsSeen,
  times,
  turnsIn,
  type WithLots,
  withOpen,
} from '@/cube/entities/world';
import {
  type Cctv,
  cctvsIn,
  cctvsOverPlatforms,
  type PinSpot,
  type RestroomClock,
} from '@/cube/features/decor';
import type { Badge, NearPortals, StoodIn } from '@/cube/features/happenings';
import { plantedTraits } from '@/cube/features/player';
import type { Inked } from '@/cube/features/talk';

import {
  badgeBoards,
  hintBoards,
  pinnedAt,
  type Plaques,
  plaquesAt,
  posterBoards,
  signBoards,
  type SignCopy,
} from '../../boards';
import { type Bulblit, FAR } from '../../lens';
import { standingIn, type WithMachines } from '../../machines';
import {
  plantedWelcome,
  type RoomHeld,
  roomHeldIn,
  throughHoles,
  viewAlong,
} from '../../maze';
import {
  type Boards,
  type Ink,
  pack,
  packing,
  packInk,
  type RoomLook,
  type Scenery,
  type WithBoards,
} from '../../mesh';
import type { Rooms } from '../../others';
import { orderOf, stationBoards } from '../../stations';
import { unlaidAt } from '../../unlaid';
import { bulbsNear } from '../lib/bulbs-near';
import { leftLying } from '../lib/lying';
import { roomLooks } from '../lib/room-look';
import { pastTelling } from '../lib/telling';

type LookOf = (room: Room) => RoomLook;

const rolled = maze(planted);
const walls = mazeBuilt(rolled);

/**
 * The sign of each room on the eye's floor, null where it has none or the scene
 * has not resolved it yet, and the slanted walls that say which room one is in.
 */
export type WithSigns = Slanted & { signOf: (room: Room) => Sign | null };

/**
 * What the rooms drawn hold for the hand, each null where a room has none or
 * the scene has not resolved it yet: its sign, the find and the pen lying in
 * it, taken or not, the place for a drawing in it, taken or not, and its
 * setting.
 */
type KnownOfRooms = Settings &
  WithSigns & {
    lyingIn: (room: Room) => Find | null;
    penIn: (room: Room) => LyingPen | null;
    pinIn: (room: Room) => PinSpot | null;
  };

/** What a frame knows: of its rooms, and which portals are near them. */
export type Known = KnownOfRooms & NearPortals;

export const NOTHING_KNOWN: KnownOfRooms = {
  ...pick(walls, 'slants'),
  signOf: () => null,
  lyingIn: () => null,
  penIn: () => null,
  pinIn: () => null,
  settingOf: () => null,
};

export type RoomsInView = { rooms: Rooms };

/** Whether what stands at a place of a room is too far from the eye for its smallest parts to be made out. */
type Afar = { isAfar: (at: StoodIn) => boolean };

/** The rooms an eye sees, and how far off things are in them. */
export type Viewed = RoomsInView & Afar;

/**
 * One room's view: its faces, the pill taken left off its shelf and what lies
 * in the rooms not `emptied` of it, packed a little at a time, its boards, `stood`, a frame's moving quads
 * where the view has their rooms, the `badges` among them near enough to read,
 * what is `inked` in the air, `leaf`, the leaf of the door it was built open as
 * a frame's `door` swings it, `plaques` and `pinned`, those and the drawings
 * hanging at an instant, what hangs where the rooms end for who outran them,
 * `unlaid`, the settings of the rooms whose happenings it shows, and the
 * cameras and the restrooms' clocks hung and the arcade machines standing in
 * them.
 */
export type Mesh = Viewed &
  Bulblit &
  WithMachines &
  KnownOfRooms &
  WithBoards & {
    faces: (taken: InRoomOf | null, emptied: Emptied) => Stepped<Scenery>;
    stood: (moving: readonly Quad[]) => Scenery;
    badges: (worn: readonly Badge[]) => Boards[];
    inked: (ink: readonly Inked[]) => Ink;
    leaf: (door: Ajar | null) => Quad[];
    plaques: (epochMs: number) => Plaques;
    pinned: ReturnType<typeof pinnedAt>;
    unlaid: ReturnType<typeof unlaidAt>;
    settings: readonly Setting[];
    cctvs: readonly Cctv[];
    clocks: readonly RestroomClock[];
  };

/** Drawn from a mesh. */
export type Meshed = { mesh: Mesh };

/** What the signs say, and which rooms they mark as the viewer's. */
export type Selling = WithLots & { copy: SignCopy };

/** What a mesh is built by, and where a failure to build it goes. */
export type Building = Selling & WithOnError;

/** The boards of `facets`' rooms, as paper. */
const asPaper = (facets: readonly Facet[], lookOf: LookOf) =>
  pack(
    facets.map((facet) => ({ ...facet, surface: 'paper' as const })),
    lookOf,
  );

/** What each room of `held` has by `thingOf`, by `roomKey`, those that have none left out. */
const byRoom = <T>(
  held: readonly RoomHeld[],
  thingOf: (room: RoomHeld) => T | null,
): Map<string, T> =>
  new Map(
    held.flatMap((room) => {
      const thing = thingOf(room);
      return thing === null ? [] : [[roomKey(room.setting.room), thing]];
    }),
  );

/** What a mesh shows, past the view from where it is built for. */
type Showing = Partial<{
  /** The door the eye sees open, as its opener alone does. */
  opened: Ajar | null;
  /** Whether that leads to another floor, and not into the room behind it. */
  leadsAway: boolean;
  /** A portal's far side, past whose wall alone anything is shown: the mesh must be built for the room there. */
  through: Facing | null;
  /** The rooms the eye goes on to with this mesh, no door open. */
  past: readonly Room[];
}>;

/**
 * The mesh for an eye at `pose`, as `Showing` has it. Its floor's holes are resolved first,
 * since they decide which rooms of the floor below it sees, and only then those
 * rooms' own; which rooms sell is read off the same answers. What it awaits is
 * resolved once per room, so a pill taken re-packs the faces without resolving
 * the holes again.
 */
export async function build(
  pose: Pose,
  { copy, lots: lotsNow }: Selling,
  { opened = null, leadsAway = false, through = null, past = [] }: Showing = {},
): Promise<Mesh> {
  const lots = lotsNow();
  const whole =
    opened === null || leadsAway
      ? viewAlong(pose, past)
      : sight(pose, FAR, withOpen(walls, opened));
  const seen = through === null ? whole : sightBeyond(through, whole);
  const kept = (quads: readonly Quad[]): readonly Quad[] =>
    through === null ? quads : pastWall(through, quads);
  const { view: full, holeOf } = await throughHoles(seen, pose.n);
  const signed = signsSeen(walls, lots, full, holeOf);
  const onFloor = new Map(
    signed
      .filter(({ room }) => room.n === pose.n)
      .map(({ room, sign }) => [roomKey(room), sign]),
  );
  const isBought = (room: Room) => lots.sold.has(roomKey(room));
  const posts = signed.flatMap(({ room, sign }) =>
    signPost(sign, room, placed(pose, room)),
  );
  const slants = boughtFirst(walls.slants, turnsIn(lots));
  const isPastTelling = pastTelling(pose, [pose, ...past]);
  const lookOf = roomLooks(pose, { ...walls, slants }, plantedTraits, lots);
  const paper = (facets: readonly Facet[]) => asPaper(facets, lookOf);
  const welcome = await plantedWelcome();
  const held = furnishedRooms(full).map((room) =>
    roomHeldIn(room, holeOf, welcome),
  );
  const { bulbs, quads: lit } = bulbsNear(
    pose,
    full.near,
    walls,
    plantedTraits,
  );
  const settings = held.map(({ setting }) => setting);
  const things = held.flatMap(({ setting, stood }) =>
    inPlace(stood.quads, placed(pose, setting.room)),
  );
  const finds = byRoom(held, ({ find }) => find);
  const pens = byRoom(held, ({ pen }) => pen);
  const known = byRoom(held, ({ setting }) => setting);
  const pins = byRoom(held, ({ pin }) => pin);
  const clocks = held.flatMap(({ clock }) => clock ?? []);
  const rooms: Rooms = new Map(
    [...full.near, ...full.below, ...full.above].map((room) => [
      roomKey(room),
      room,
    ]),
  );
  return {
    *faces(taken, emptied) {
      const quads = [
        ...lit,
        ...posts,
        ...things,
        ...leftLying(pose, finds, emptied.taken),
        ...leftLying(pose, pens, emptied.pens),
      ];
      const built: Array<readonly Quad[]> = [];
      for (const some of faces(
        rolled,
        slants,
        pose,
        full,
        holeOf,
        taken,
        isBought,
        orderOf(walls),
        opened,
        walls.footingOf,
      )) {
        built.push(some);
        yield;
      }
      return yield* packing(kept([...built.flat(), ...quads]), lookOf);
    },
    stood: (moving) =>
      pack(
        [...Map.groupBy(moving, ({ room }) => roomKey(room)).values()].flatMap(
          (inRoom) =>
            inRoom[0] === undefined
              ? []
              : inPlace(inRoom, placed(pose, inRoom[0].room)),
        ),
        lookOf,
      ),
    isAfar: ({ room, feet }) => {
      const { origin, roomSide } = placed(pose, room);
      return isPastTelling(plus(origin, times(feet, roomSide)));
    },
    badges: (worn) =>
      badgeBoards(
        worn.flatMap(({ says, face }): Badge[] =>
          inPlace([face], placed(pose, face.room)).flatMap((near) =>
            isPastTelling(near.corners[0]) ? [] : [{ says, face: near }],
          ),
        ),
        paper,
      ),
    inked: (ink) => packInk(ink, (room) => placed(pose, room)),
    boards: [
      ...signBoards(
        pose,
        signed,
        (room) => roomHeldIn(room, holeOf, welcome).name,
        lots,
        copy,
        paper,
      ),
      ...posterBoards(pose, landingsSeen(walls, full, holeOf), paper),
      ...hintBoards(rolled, pose, full, paper),
      ...stationBoards(
        pose,
        stationBoardsSeen(walls, full, holeOf, signed),
        paper,
      ),
    ],
    plaques: plaquesAt(rolled, pose, plaquesSeen(rolled, full), paper),
    pinned: pinnedAt(pose, clocks, pins, paper),
    // A frame whose door is another, or none, sees this one's leaf shut.
    leaf: (door) =>
      opened === null
        ? []
        : doorLeaf(
            opened,
            door !== null && isSameWall(door, opened)
              ? door
              : { ...opened, angle: 0 },
          ),
    signOf: (room) => onFloor.get(roomKey(room)) ?? null,
    slants,
    lyingIn: (room) => finds.get(roomKey(room)) ?? null,
    penIn: (room) => pens.get(roomKey(room)) ?? null,
    pinIn: (room) => pins.get(roomKey(room)) ?? null,
    settingOf: (room) => known.get(roomKey(room)) ?? null,
    settings,
    bulbs,
    machines: held.flatMap(({ setting, stood }) =>
      standingIn(setting, stood.cabinets, pose, lookOf),
    ),
    cctvs: [
      ...cctvsIn(walls, lots, full.near),
      ...cctvsOverPlatforms(rolled, full.near),
    ],
    clocks,
    rooms,
    unlaid: unlaidAt(walls, pose, [pose, ...past], full.near, rooms, lookOf),
  };
}
