import type { WithOnError } from '@/kernel/shared/typings';

import { themeOf } from '@/cube/entities/theme';
import {
  type Ajar,
  type Altered,
  boardFacets,
  doorLeaf,
  DOORWAY_DEEP,
  faces,
  type Facet,
  type Facing,
  type HoleOf,
  holesOf,
  type Hung,
  inPlace,
  type InRoomOf,
  isBeyond,
  isSameWall,
  isSold,
  isViewers,
  landingsSeen,
  type Lots,
  type Lying,
  lyingAt,
  matchAt,
  matchboxQuads,
  matchQuads,
  maze,
  mazeDoored,
  parent,
  pastDoorway,
  placed,
  planted,
  plaquesSeen,
  type Pose,
  priceOf,
  type Quad,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  type Sight,
  sight,
  type Sign,
  type Signed,
  signFacets,
  signPost,
  signsSeen,
  slabRooms,
  traits,
  withBelow,
  withOpen,
} from '@/cube/entities/world';
import { furnish, matchboxIn } from '@/cube/features/decor';
import type { NearPortals } from '@/cube/features/happenings';

import type COPY from '../config/messages/en.json';
import { FAR } from '../lib/camera';
import { CUBLES_MARK } from '../lib/cubles-mark';
import { formatCubles } from '../lib/figures';
import { pack, type RoomLook, type Scenery } from '../lib/mesh';
import { shownId } from '../lib/public-id';
import { roomLooks } from '../lib/room-look';
import type { Rooms } from '../lib/watching';
import type { Boards } from './board-textures';
import { hintBoards } from './hint-board';
import { type Plaques, plaquesAt } from './plaque-board';
import { drawPoster, POSTER } from './poster-board';
import { drawBoard } from './sign-board';

type LookOf = (room: Room) => RoomLook;

/**
 * The sign of a room on the eye's floor, null where the room has none or the
 * scene has not resolved it yet.
 */
type SignOf = (room: Room) => Sign | null;

/**
 * What the rooms drawn hold for the hand, each null where a room has none or
 * the scene has not resolved it yet: its sign, where a matchbox lies in
 * it, taken or not, and its setting.
 */
type KnownOfRooms = {
  signOf: SignOf;
  lyingIn: (room: Room) => Lying | null;
  settingOf: (room: Room) => Setting | null;
};

/** What a frame knows: of its rooms, and which portals are near them. */
export type Known = KnownOfRooms & NearPortals;

export const NOTHING_KNOWN: KnownOfRooms = {
  signOf: () => null,
  lyingIn: () => null,
  settingOf: () => null,
};

/**
 * How what lies about for the taking looks to one player: nothing in the rooms
 * `taken` from, and elsewhere a matchbox, or, to one who has a matchbox
 * already, a loose match in its place. A new object whenever it changes.
 */
export type Finds = { taken: Altered['taken']; asMatches: boolean };

export type RoomsInView = { rooms: Rooms };

/**
 * One room's view: its faces, the pill taken left off its shelf and its
 * `finds` lying about, its boards,
 * `stood`, a frame's moving quads where the view has their rooms, `leaf`, the
 * leaf of the door it was built open as a frame's `door` swings it,
 * `plaques`, those hanging at an instant, and the settings of the rooms whose
 * happenings it shows.
 */
export type Mesh = RoomsInView &
  KnownOfRooms & {
    faces: (taken: InRoomOf | null, finds: Finds) => Scenery;
    stood: (moving: readonly Quad[]) => Scenery;
    leaf: (door: Ajar | null) => Quad[];
    boards: readonly Boards[];
    plaques: (epochMs: number) => Plaques;
    settings: readonly Setting[];
  };

/** The offer's copy, which holds what each kind of sign says. */
type SignCopy = (typeof COPY)['offer'];

/** What the signs say, and which rooms they mark as the viewer's. */
export type Selling = {
  copy: SignCopy;
  /** The rooms bought, and by whom, read on every mesh build. */
  lots: () => Lots;
};

/** What a mesh is built by, and where a failure to build it goes. */
export type Building = Selling &
  WithOnError & {
    /** Read on every frame. */
    finds: () => Finds;
  };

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

/**
 * The boards of `signed` in the eye's frame at `pose`, one texture per floor
 * and kind of sign, since a floor's rooms share a price, and one per owner of
 * those `sold`.
 */
function signBoards(
  pose: Pose,
  signed: readonly Signed[],
  { sold }: Lots,
  { signs, owned }: SignCopy,
  lookOf: LookOf,
): Boards[] {
  const ownerOf = (room: Room) => sold.get(roomKey(room))?.owner;
  const byBoard = Map.groupBy(
    signed,
    ({ room, sign }) => `${ownerOf(room) ?? sign.kind}/${String(room.n)}`,
  );
  return [...byBoard].flatMap(([id, rooms]) => {
    const [first] = rooms;
    if (first === undefined) return [];
    const { n } = first.room;
    const { kind } = first.sign;
    const image = isSold(kind)
      ? () => drawBoard(n, true, owned, shownId(ownerOf(first.room) ?? ''))
      : () =>
          drawBoard(
            n,
            false,
            signs[kind],
            formatCubles(priceOf(n)),
            CUBLES_MARK,
          );
    return [
      {
        id,
        image,
        scenery: asPaper(
          rooms.flatMap(({ room, sign }) =>
            signFacets(sign, room, placed(pose, room)),
          ),
          lookOf,
        ),
      },
    ];
  });
}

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

/**
 * The mesh for an eye at `pose`, seeing through the door `opened` as its
 * opener alone does, into the room behind it unless it leads `elsewhere`;
 * given `through`, a portal's far side, only what lies past that wall, and
 * `pose` must be in the room past it. Its floor's holes
 * are resolved first, since they decide which rooms of the floor below it
 * sees, and only then those rooms' own; which rooms sell is read off the
 * same answers. What it awaits is resolved once per room, so a pill taken
 * re-packs the faces without resolving the holes again.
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
  const owns = (room: Room) => isViewers(lots, roomKey(room));
  const posts = signed.flatMap(({ room, sign }) =>
    signPost(sign, room, placed(pose, room)),
  );
  const lookOf = roomLooks(pose, walls, rolledTraits);
  const paper = (facets: readonly Facet[]) => asPaper(facets, lookOf);
  const settings = [...full.near, ...full.below].map((room) =>
    settingOf(walls, rolledTraits, room, holeOf(room)),
  );
  const things = settings.flatMap((setting) =>
    inPlace(
      furnish(setting, themeOf(setting.room.n).decor),
      placed(pose, setting.room),
    ),
  );
  const boxes = new Map(
    settings.flatMap((setting) => {
      const { room } = setting;
      const box = matchboxIn(setting, themeOf(room.n).decor);
      return box === null ? [] : [[roomKey(room), box]];
    }),
  );
  const known = new Map(
    settings.map((setting) => [roomKey(setting.room), setting]),
  );
  return {
    faces: (taken, finds) =>
      pack(
        kept([
          ...faces(rolled, pose, full, holeOf, taken, owns, pillarOf, opened),
          ...posts,
          ...things,
          ...[...boxes].flatMap(([key, box]) =>
            finds.taken.has(key)
              ? []
              : inPlace(
                  finds.asMatches
                    ? matchQuads(matchAt(box), 1, box.room)
                    : matchboxQuads(lyingAt(box), 1, box.room),
                  placed(pose, box.room),
                ),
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
    boards: [
      ...signBoards(pose, signed, lots, copy, lookOf),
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
    lyingIn: (room) => boxes.get(roomKey(room)) ?? null,
    settingOf: (room) => known.get(roomKey(room)) ?? null,
    settings,
    rooms: new Map(
      [...full.near, ...full.below, ...full.above].map((room) => [
        roomKey(room),
        room,
      ]),
    ),
  };
}
