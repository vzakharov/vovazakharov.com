import { pick } from '@/kernel/shared/lib/collections';
import type { WithOnError } from '@/kernel/shared/typings';

import type { Emptied } from '@/cube/entities/ledger';
import { themeOf } from '@/cube/entities/theme';
import {
  type Ajar,
  boardFacets,
  boughtFirst,
  doorLeaf,
  DOORWAY_DEEP,
  faces,
  type Facet,
  type Facing,
  type Find,
  furnishedRooms,
  type Hung,
  inPlace,
  type InRoomOf,
  isBeyond,
  isSameWall,
  landingsSeen,
  type Lots,
  lyingAt,
  type LyingPen,
  matchAt,
  matchboxQuads,
  matchQuads,
  maze,
  mazeDoored,
  parent,
  pastDoorway,
  penQuads,
  placed,
  planted,
  plaquesSeen,
  plus,
  type Pose,
  type Quad,
  type Room,
  roomKey,
  type Setting,
  type Sight,
  sight,
  type Sign,
  signPost,
  signsSeen,
  type Slanted,
  times,
  turnsIn,
  type Vec3,
  type WithLots,
  withOpen,
} from '@/cube/entities/world';
import {
  type Cctv,
  cctvsIn,
  type PinSpot,
  type RestroomClock,
} from '@/cube/features/decor';
import type { Badge, NearPortals, StoodIn } from '@/cube/features/happenings';
import { labelOf } from '@/cube/features/player';

import {
  badgeBoards,
  drawPoster,
  hintBoards,
  pinnedAt,
  type Plaques,
  plaquesAt,
  POSTER,
  signBoards,
  type SignCopy,
} from '../../boards';
import { FAR } from '../../lens';
import { standingIn, type WithMachines } from '../../machines';
import {
  heldIn,
  plantedWelcome,
  rolledTraits,
  type RoomHeld,
  throughHoles,
} from '../../maze';
import {
  type Boards,
  pack,
  type RoomLook,
  type Scenery,
  type WithBoards,
} from '../../mesh';
import type { Rooms } from '../../others';
import { roomLooks } from '../lib/room-look';

type LookOf = (room: Room) => RoomLook;

const rolled = maze(planted);
const walls = mazeDoored(rolled);

/**
 * The sign of each room on the eye's floor, null where it has none or the scene
 * has not resolved it yet, and the slanted walls that say which room one is in.
 */
export type WithSigns = Slanted & { signOf: (room: Room) => Sign | null };

/** The setting of each room drawn, null where the scene has not resolved it yet. */
export type Settings = { settingOf: (room: Room) => Setting | null };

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
 * in the rooms not `emptied` of it, its boards, `stood`, a frame's moving quads
 * where the view has their rooms, the `badges` among them near enough to read,
 * `leaf`, the leaf of the door it was built open as a frame's `door` swings it,
 * `plaques` and `pinned`, those and the drawings hanging at an instant, the
 * settings of the rooms whose happenings it shows, and the cameras and the
 * restrooms' clocks hung and the arcade machines standing in them.
 */
export type Mesh = Viewed &
  WithMachines &
  KnownOfRooms &
  WithBoards & {
    faces: (taken: InRoomOf | null, emptied: Emptied) => Scenery;
    stood: (moving: readonly Quad[]) => Scenery;
    badges: (worn: readonly Badge[]) => Boards[];
    leaf: (door: Ajar | null) => Quad[];
    plaques: (epochMs: number) => Plaques;
    pinned: ReturnType<typeof pinnedAt>;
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

const pillarOf = (n: number): number => themeOf(n).pillar;

/** The boards of `facets`' rooms, as paper. */
const asPaper = (facets: readonly Facet[], lookOf: LookOf) =>
  pack(
    facets.map((facet) => ({ ...facet, surface: 'paper' as const })),
    lookOf,
  );

/** The posters of `landings` in the eye's frame at `pose`, one per floor. */
const posterBoards = (
  pose: Pose,
  landings: readonly Hung[],
  lookOf: LookOf,
): Boards[] =>
  [...Map.groupBy(landings, ({ room }) => room.n)].map(([n, rooms]) => ({
    id: `poster/${String(n)}`,
    image: () => drawPoster(n),
    scenery: asPaper(
      rooms.flatMap(({ room, mount }) =>
        boardFacets(mount, POSTER, room, placed(pose, room)),
      ),
      lookOf,
    ),
  }));

/**
 * How many room sides from the middle of the eye's room a player's badge is
 * lettered and their hands are drawn: past it nobody could tell.
 */
const TOLD_WITHIN = 1.5;

/** Whether a point of `pose`'s frame is too far off to tell a letter or a finger. */
const isPastTelling = ([east, up, south]: Vec3): boolean =>
  Math.hypot(east - 0.5, up, south - 0.5) >= TOLD_WITHIN;

/** The badges of `worn` that an eye at `pose` may read, each in its frame. */
const readable = (pose: Pose, worn: readonly Badge[]): Badge[] =>
  worn.flatMap(({ says, face }) => {
    const { room } = face;
    const [near] = inPlace([face], placed(pose, room));
    if (near === undefined) return [];
    return isPastTelling(near.corners[0]) ? [] : [{ says, face: near }];
  });

/** How far past a wall's face a quad still counts as the wall's own, in room sides. */
const WALL_SLACK = 1e-4;

/** `seen` as an eye looking through `far` sees it: the rooms past its wall alone. */
function sightBeyond(far: Facing, { near, above, ...rest }: Sight): Sight {
  const kept = near.filter((room) => isBeyond(far, room));
  const over = new Set(kept.map((room) => roomKey(parent(room))));
  return {
    ...rest,
    near: kept,
    above: above.filter((room) => over.has(roomKey(room))),
  };
}

/** `quads` of `far`'s frame without its own wall and door, which the eye looks through. */
const pastWall = (far: Facing, quads: readonly Quad[]): Quad[] =>
  quads.filter(({ corners }) =>
    corners.some(
      ([east, , south]) =>
        pastDoorway(far, east, south) > DOORWAY_DEEP + WALL_SLACK,
    ),
  );

/** What lies for the taking, where it lies. */
const lyingQuads = (thing: Find | LyingPen): Quad[] => {
  const [at, { room }] = [lyingAt(thing), thing];
  if (thing.as === 'pen') return penQuads(at, 1, room, thing);
  return thing.as === 'matchbox'
    ? matchboxQuads(at, 1, room, labelOf(roomKey(room)))
    : matchQuads(matchAt(at, 1), 1, room);
};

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

/**
 * The mesh for an eye at `pose`, seeing through the door `opened` as its
 * opener alone does, into the room behind it unless it leads `elsewhere`;
 * given `through`, a portal's far side, only what lies past that wall, and
 * `pose` must be in the room past it. Its floor's holes are resolved first,
 * since they decide which rooms of the floor below it sees, and only then those
 * rooms' own; which rooms sell is read off the same answers. What it awaits is
 * resolved once per room, so a pill taken re-packs the faces without resolving
 * the holes again.
 */
export async function build(
  pose: Pose,
  copy: SignCopy,
  lots: Lots,
  opened: Ajar | null,
  through: Facing | null = null,
  elsewhere = false,
): Promise<Mesh> {
  const whole = sight(pose, FAR, withOpen(walls, elsewhere ? null : opened));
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
  const lookOf = roomLooks(pose, { ...walls, slants }, rolledTraits, lots);
  const paper = (facets: readonly Facet[]) => asPaper(facets, lookOf);
  const welcome = await plantedWelcome();
  const held = furnishedRooms(full).map((room) =>
    heldIn(room, holeOf, welcome),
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
  /** The quads of what is `lying` in each room, but in those it is `gone` from. */
  const left = (
    lying: ReadonlyMap<string, Find | LyingPen>,
    gone: ReadonlySet<string>,
  ): Quad[] =>
    [...lying].flatMap(([key, thing]) =>
      gone.has(key) ? [] : inPlace(lyingQuads(thing), placed(pose, thing.room)),
    );
  return {
    faces: (taken, emptied) =>
      pack(
        kept([
          ...faces(
            rolled,
            slants,
            pose,
            full,
            holeOf,
            taken,
            isBought,
            pillarOf,
            opened,
          ),
          ...posts,
          ...things,
          ...left(finds, emptied.taken),
          ...left(pens, emptied.pens),
        ]),
        lookOf,
      ),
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
    badges: (worn) => badgeBoards(readable(pose, worn), paper),
    boards: [
      ...signBoards(
        pose,
        signed,
        (room) => heldIn(room, holeOf, welcome).name,
        lots,
        copy,
        paper,
      ),
      ...posterBoards(pose, landingsSeen(walls, full, holeOf), lookOf),
      ...hintBoards(rolled, pose, full, paper),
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
    machines: held.flatMap(({ setting, stood }) =>
      standingIn(setting, stood.cabinets, pose, lookOf),
    ),
    cctvs: cctvsIn(walls, lots, full.near),
    clocks,
    rooms: new Map(
      [...full.near, ...full.below, ...full.above].map((room) => [
        roomKey(room),
        room,
      ]),
    ),
  };
}
