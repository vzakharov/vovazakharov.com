import { pick } from '@/kernel/shared/lib/collections';

import { smoothstep } from '@/scene/shared/lib/ease';

import type { WithEye } from '@/gpu/shared/view';

import { blankGlass } from '@/arcade/shared/glass';
import { shelf, shelved } from '@/arcade/features/shelf';
import {
  createMachines,
  type Machine,
  type Machines,
  type Play,
  type Turn,
  turnOf,
} from '@/arcade/widgets/machine';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  eyeInFrame,
  type InRoom,
  type Pose,
  type Quad,
  type Room,
} from '@/cube/entities/world';
import type { World } from '@/cube/features/link';
import { handsPlaying } from '@/cube/features/player';
import type { Ears } from '@/cube/features/sound';
import { recordsOf, wireTo } from '@/cube/widgets/arcade-link';

import { absorbedNow, absorbedOn, UNABSORBED } from '../lib/absorption';
import { type Awake, awakeFor, dueAt, soughtFrom } from '../lib/awake';
import { forward } from '../lib/camera';
import { floorGlyphs } from '../lib/floor-glyphs';
import { controlsOf, touchedOn, UPRIGHT } from '../lib/panel-controls';
import type { StandingMachine, WithMachines } from '../lib/standing-machines';
import { stillAsked } from '../lib/still-asked';
import { seatFor, type Sitter } from './arcade-seat';
import { callersOf } from './arcade-sound';
import { watchingOf } from './arcade-watching';
import { type Glasses, MARQUEE, type WithGlasses } from './glasses';

/** The machines of the rooms drawn from room `frame`, for an eye `at` one instant. */
type Sight = AtEpoch &
  WithGlasses &
  WithMachines & {
    frame: Room;
    seenFrom: Pose;
  };

/** How long a frame may spend on painting glasses, in milliseconds, past the first. */
const PAINTING = 3;

/** The most seconds one frame moves the player's absorption by. */
const LONGEST = 0.1;

/** How far off a stick and a button are still drawn, in room sides. */
const TOLD_WITHIN = 1.6;

/** How much of the eye's way to the glass is gone when the hands start up to the panel. */
const RISES_FROM = 0.4;

/** Seconds a game over is left on the glass before the machine asks about its score, or is anybody's again. */
const OVER_LINGERS = 3;

/** Milliseconds a machine still starting up is left before it is looked at again. */
const STARTING = 120;

export type Arcade = Sitter & {
  /**
   * Keeps the glasses of the nearest machines alive; answers with their sticks
   * and buttons, and the hands of the player at theirs, each in its room's frame.
   */
  frame: (sight: Sight) => Quad[];
  /**
   * What the machine is to a body at `pose` that could sit down to it and looks
   * at it `rather` than there: one to `play`, or `taken`. Null for no machine.
   */
  offers: (pose: Pose, rather?: InRoom | null) => 'play' | 'taken' | null;
  /** Sits a body at `pose` down to the machine it could, if one is there and free. */
  take: (pose: Pose) => boolean;
  /** How absorbed the player is by what they play, 0 to 1. */
  absorbed: () => number;
  /** Takes the player for `absorbed` whatever they do, until called with null. */
  absorb: (absorbed: number | null) => void;
  /** Ends whatever is being played, the eye let go where it is. */
  quit: () => void;
};

/** `awake` with those yet to find their game looked at again soon, however far off. */
const eager = (awake: readonly Awake[], glasses: Glasses): readonly Awake[] =>
  awake.map(({ id, stays }) => ({
    id,
    stays: glasses.isTitled(id) ? stays : Math.min(stays, STARTING),
  }));

/**
 * The arcade machines in the rooms drawn, and the player's place before the one
 * they play, heard through `ears`, null for a page in silence, and shared with
 * other players by `world`, null for a page that knows of none. Nothing is made
 * until the first of them is in sight.
 */
export function openArcade(ears: Ears | null, world: World | null): Arcade {
  let made: Machines | null = null;
  const machinesMade = (): Machines => (made ??= createMachines());
  /** What each floor writes its machines' letters as. */
  const glyphs = new Map<number, ReturnType<typeof floorGlyphs>>();
  const machineAt = ({ slot, built: { room } }: StandingMachine): Machine => {
    if (!glyphs.has(room.n)) glyphs.set(room.n, floorGlyphs(room.n));
    return machinesMade().at(slot, glyphs.get(room.n));
  };
  /** Shelves a play for its player alone, by the game and the cabinet it was played at. */
  const keep = (at: StandingMachine, play: Play): void => {
    const held = machineAt(at).held();
    if (held === null) return;
    const games = shelved(shelf.games(), {
      ...pick(held, 'text'),
      ...pick(held.words, 'title'),
      nth: null,
      best: play.standing().score,
      isFeat: play.isFeat(),
      places: [at.id],
    });
    shelf.keepGames(games);
  };
  const records = world && recordsOf(world);
  const wire = world && wireTo(world);
  const watching =
    world && watchingOf(world, (at: StandingMachine) => machineAt(at).held());
  const begin = (at: StandingMachine): Turn | null => {
    const machine = machineAt(at);
    const held = machine.held();
    const play = machine.play(ears?.speaker() ?? null);
    if (held === null || play === null) return null;
    return turnOf(
      { play, ...pick(held, 'picture'), lingers: OVER_LINGERS },
      {
        hear: () => {
          keep(at, play);
        },
        offer: () => records?.offer(at.id, play) ?? null,
      },
    );
  };
  const seat = seatFor(begin, wire);
  const callers =
    ears && callersOf(ears, machineAt, (id) => watching?.playAt(id) ?? null);
  let absorption = UNABSORBED;
  const still = stillAsked();
  let staged: number | null = null;
  /** When the player's absorption was last brought up to date. */
  let attended = performance.now();
  const attend = (): void => {
    const at = performance.now();
    const seconds = Math.min((at - attended) / 1000, LONGEST);
    attended = at;
    absorption = absorbedOn(absorption, seat.heed(), seconds, still.matches);
  };
  const picture = blankGlass();
  const name = blankGlass(MARQUEE.wide, MARQUEE.tall);
  /** When each machine awake was last painted, on this page's own clock. */
  const painted = new Map<string, number>();
  /** The machines of the rooms drawn last. */
  let standing: readonly StandingMachine[] = [];
  /** The machines uploaded, and the rooms they were read off. */
  let uploaded: { key: string; from: readonly StandingMachine[] } | null = null;

  const upload = (
    awake: readonly Awake[],
    machines: readonly StandingMachine[],
    { glasses }: Sight,
    looking: WithEye,
  ): void => {
    const key = awake
      .map(({ id }) => id)
      .toSorted((a, b) => a.localeCompare(b))
      .join(' ');
    if (uploaded?.key === key && uploaded.from === standing) return;
    uploaded = standing.length === 0 ? null : { key, from: standing };
    glasses.upload(
      machines.map((machine) => ({
        ...pick(machine, 'id'),
        ...machine.glazing(),
      })),
    );
    for (const id of painted.keys()) {
      if (!machines.some((machine) => machine.id === id)) painted.delete(id);
    }
    const sought = soughtFrom(standing, looking, awake);
    if (sought.length > 0 || made !== null) {
      machinesMade().seek(sought.map(({ slot }) => slot));
    }
  };

  const paint = (
    awake: readonly Awake[],
    machines: ReadonlyMap<string, StandingMachine>,
    { epochMs, glasses }: Sight,
  ): void => {
    const begun = performance.now();
    const isSpent = (): boolean => performance.now() - begun > PAINTING;
    const played = seat.played();
    if (played !== null && machines.has(played.id) && played.paint(picture)) {
      glasses.paint(played.id, picture);
      painted.set(played.id, begun);
    }
    for (const id of dueAt(awake, painted, begun)) {
      const standingThere = machines.get(id);
      if (standingThere === undefined) continue;
      const machine = machineAt(standingThere);
      if (!glasses.isTitled(id) && machine.marquee(name)) {
        glasses.title(id, name);
      }
      const held = machine.held();
      const recorded = held === null ? [] : records?.at(id, held);
      // One whose picture has yet to come stays due.
      if (
        watching?.paint(id, picture) !== true &&
        !machine.show({ epochMs }, picture, recorded)
      )
        continue;
      glasses.paint(id, picture);
      painted.set(id, begun);
      if (isSpent()) return;
    }
  };

  const offers: Arcade['offers'] = (pose, rather) => {
    const at = seat.offered(pose, standing, rather);
    if (at === null) return null;
    return watching?.isTaken(at.id) === true ? 'taken' : 'play';
  };

  return {
    frame: (sight) => {
      const { frame, seenFrom: pose, glasses, epochMs } = sight;
      standing = sight.machines;
      attend();
      watching?.frame(standing);
      callers?.hear(standing, pose, epochMs, seat.played()?.id ?? null);
      if (standing.length === 0 && uploaded === null) return [];
      const { eye } = eyeInFrame(frame, pose);
      const looking = { eye, looks: forward(pose) };
      const awake = awakeFor(standing, looking, new Set(painted.keys()));
      const machines = awake.flatMap(({ id }) =>
        standing.filter((machine) => machine.id === id),
      );
      upload(awake, machines, sight, looking);
      if (glasses.isReady()) {
        paint(
          eager(awake, glasses),
          new Map(machines.map((machine) => [machine.id, machine])),
          sight,
        );
      }
      const played = seat.played();
      wire?.tell(played?.play ?? null);
      return machines.flatMap(
        ({ id, centredAt: [x, y, z], built: { panel } }) => {
          if (played?.id === id) {
            const { leant, glided } = played;
            const raised = still.matches
              ? Math.floor(glided)
              : smoothstep(RISES_FROM, 1, glided);
            return [
              ...controlsOf(panel, leant),
              ...handsPlaying(pose, panel, touchedOn(panel, leant), raised),
            ];
          }
          return Math.hypot(x - eye[0], y - eye[1], z - eye[2]) > TOLD_WITHIN
            ? []
            : controlsOf(panel, UPRIGHT);
        },
      );
    },
    offers,
    take: (pose) => offers(pose) === 'play' && seat.take(pose, standing),
    ...pick(seat, 'eye', 'getUp', 'hold'),
    absorbed: () => staged ?? absorbedNow(absorption),
    absorb: (absorbed) => {
      staged = absorbed;
    },
    quit: seat.dispose,
    dispose: () => {
      seat.dispose();
      wire?.dispose();
      callers?.dispose();
      watching?.dispose();
      made?.dispose();
      made = null;
    },
  };
}
