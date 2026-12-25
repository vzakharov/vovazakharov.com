import type { WithOnError } from '@/kernel/shared/typings';

import type { Altered } from '@/cube/entities/ledger';
import { themeOf } from '@/cube/entities/theme';
import {
  type Ajar,
  boardFacets,
  doorLeaf,
  DOORWAY_DEEP,
  faces,
  type Facet,
  type Facing,
  type Find,
  type HoleOf,
  holesOf,
  type Hung,
  inPlace,
  type InRoomOf,
  isBeyond,
  isSameWall,
  isViewers,
  landingsSeen,
  looseAt,
  type Lots,
  lyingAt,
  matchboxQuads,
  matchQuads,
  maze,
  mazeDoored,
  parent,
  pastDoorway,
  placed,
  planted,
  plaquesSeen,
  plus,
  type Pose,
  type Quad,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  type Sight,
  sight,
  type Sign,
  signPost,
  signsSeen,
  slabRooms,
  times,
  traits,
  type Vec3,
  withBelow,
  type WithLots,
  withOpen,
} from '@/cube/entities/world';
<<<<<<< HEAD
import { type Cctv, cctvsIn, equipped, lyingIn } from '@/cube/features/decor';
import type { NearPortals } from '@/cube/features/happenings';
=======
import { type Cctv, cctvsIn, furnish, lyingIn } from '@/cube/features/decor';
import type { Badge, NearPortals, StoodIn } from '@/cube/features/happenings';
>>>>>>> origin/main
import { labelOf } from '@/cube/features/player';

import { FAR } from '../lib/camera';
import { pack, type RoomLook, type Scenery } from '../lib/mesh';
import { roomLooks } from '../lib/room-look';
import { standingIn, type WithMachines } from '../lib/standing-machines';
import type { Rooms } from '../lib/watching';
import { plantedWelcome } from '../lib/welcome';
import { badgeBoards } from './badge-board';
import type { Boards } from './board-textures';
import { hintBoards } from './hint-board';
import { type Plaques, plaquesAt } from './plaque-board';
import { drawPoster, POSTER } from './poster-board';
import { signBoards, type SignCopy } from './sign-board';

type LookOf = (room: Room) => RoomLook;

/**
 * The sign of a room on the eye's floor, null where the room has none or the
 * scene has not resolved it yet.
 */
type SignOf = (room: Room) => Sign | null;

/** The setting of each room drawn, null where the scene has not resolved it yet. */
export type Settings = { settingOf: (room: Room) => Setting | null };

/**
 * What the rooms drawn hold for the hand, each null where a room has none or
 * the scene has not resolved it yet: its sign, the find lying in it, taken or
 * not, and its setting.
 */
type KnownOfRooms = Settings & {
  signOf: SignOf;
  lyingIn: (room: Room) => Find | null;
};

/** What a frame knows: of its rooms, and which portals are near them. */
export type Known = KnownOfRooms & NearPortals;

export const NOTHING_KNOWN: KnownOfRooms = {
  signOf: () => null,
  lyingIn: () => null,
  settingOf: () => null,
};

/** The rooms whose find is gone. A new set whenever one more is. */
export type Emptied = Altered['taken'];

export type RoomsInView = { rooms: Rooms };

/** Whether what stands at a place of a room is too far from the eye for its smallest parts to be made out. */
type Afar = { isAfar: (at: StoodIn) => boolean };

/** The rooms an eye sees, and how far off things are in them. */
export type Viewed = RoomsInView & Afar;

/**
 * One room's view: its faces, the pill taken left off its shelf and the finds
 * lying in the rooms not `emptied`, its boards, `stood`, a frame's moving quads
<<<<<<< HEAD
 * where the view has their rooms, `leaf`, the leaf of the door it was built
 * open as a frame's `door` swings it, `plaques`, those hanging at an instant,
 * the settings of the rooms whose happenings it shows, and the cameras hung and
 * the arcade machines standing in them.
 */
export type Mesh = RoomsInView &
  WithMachines &
=======
 * where the view has their rooms, the `badges` among them near enough to read,
 * `leaf`, the leaf of the door it was built open as a frame's `door` swings it,
 * `plaques`, those hanging at an instant, the settings of the rooms whose
 * happenings it shows, and the cameras hung in them.
 */
export type Mesh = Viewed &
>>>>>>> origin/main
  KnownOfRooms & {
    faces: (taken: InRoomOf | null, emptied: Emptied) => Scenery;
    stood: (moving: readonly Quad[]) => Scenery;
    badges: (worn: readonly Badge[]) => Boards[];
    leaf: (door: Ajar | null) => Quad[];
    boards: readonly Boards[];
    plaques: (epochMs: number) => Plaques;
    settings: readonly Setting[];
    cctvs: readonly Cctv[];
  };

/** Drawn from a mesh. */
export type Meshed = { mesh: Mesh };

/** What the signs say, and which rooms they mark as the viewer's. */
export type Selling = WithLots & { copy: SignCopy };

/** What a mesh is built by, and where a failure to build it goes. */
export type Building = Selling & WithOnError;

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);
export const rolledTraits = traits(planted.seed);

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

/** `find` where it lies. */
const lyingQuads = (find: Find): Quad[] =>
  find.as === 'matchbox'
    ? matchboxQuads(lyingAt(find), 1, find.room, labelOf(roomKey(find.room)))
    : matchQuads(looseAt(find), 1, find.room);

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
  const holeAbove = await holesOf(planted, slabRooms(seen));
  const full = withBelow(seen, holeAbove);
  const holeBelow = await holesOf(planted, full.below);
  const holeOf: HoleOf = (room) =>
    room.n > pose.n ? holeBelow(room) : holeAbove(room);
  const signed = signsSeen(walls, lots, full, holeOf);
  const onFloor = new Map(
    signed
      .filter(({ room }) => room.n === pose.n)
      .map(({ room, sign }) => [roomKey(room), sign]),
  );
  const isOwn = (key: string) => isViewers(lots, key);
  const owns = (room: Room) => isOwn(roomKey(room));
  const posts = signed.flatMap(({ room, sign }) =>
    signPost(sign, room, placed(pose, room)),
  );
  const lookOf = roomLooks(pose, walls, rolledTraits, isOwn);
  const paper = (facets: readonly Facet[]) => asPaper(facets, lookOf);
  const settings = [...full.near, ...full.below].map((room) =>
    settingOf(walls, rolledTraits, room, holeOf(room)),
  );
  const stands = settings.map((setting) => ({
    setting,
    ...equipped(setting, themeOf(setting.room.n).decor),
  }));
  const things = stands.flatMap(({ setting, quads }) =>
    inPlace(quads, placed(pose, setting.room)),
  );
  const welcome = await plantedWelcome();
  const finds = new Map(
    settings.flatMap((setting) => {
      const find = lyingIn(setting, welcome);
      return find === null ? [] : [[roomKey(setting.room), find]];
    }),
  );
  const known = new Map(
    settings.map((setting) => [roomKey(setting.room), setting]),
  );
  return {
    faces: (taken, emptied) =>
      pack(
        kept([
          ...faces(rolled, pose, full, holeOf, taken, owns, pillarOf, opened),
          ...posts,
          ...things,
          ...[...finds].flatMap(([key, find]) =>
            emptied.has(key)
              ? []
              : inPlace(lyingQuads(find), placed(pose, find.room)),
          ),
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
      ...signBoards(pose, signed, lots, copy, paper),
      ...posterBoards(pose, landingsSeen(walls, full, holeOf), lookOf),
      ...hintBoards(rolled, pose, full, paper),
    ],
    plaques: plaquesAt(rolled, pose, plaquesSeen(rolled, full), paper),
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
    lyingIn: (room) => finds.get(roomKey(room)) ?? null,
    settingOf: (room) => known.get(roomKey(room)) ?? null,
    settings,
    machines: stands.flatMap(({ setting, cabinets }) =>
      standingIn(setting, cabinets, pose, lookOf),
    ),
    cctvs: cctvsIn(walls, lots, full.near),
    rooms: new Map(
      [...full.near, ...full.below, ...full.above].map((room) => [
        roomKey(room),
        room,
      ]),
    ),
  };
}
