import { pick } from '@/kernel/shared/lib/collections';

import { blankGlass } from '@/arcade/shared/glass';
import { createMachines, type Machines } from '@/arcade/widgets/machine';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  eyeInFrame,
  type Pose,
  type Quad,
  type Room,
} from '@/cube/entities/world';

import { type Awake, awakeFor, dueAt } from '../lib/awake';
import { forward } from '../lib/camera';
import { controlsOf } from '../lib/panel-controls';
import type { StandingMachine } from '../lib/standing-machines';
import { seatFor, type Sitter, type Speaker } from './arcade-seat';
import { type Glasses, MARQUEE } from './glasses';

/** The machines of the rooms drawn from room `frame`, for an eye `at` one instant. */
type Sight = AtEpoch & {
  frame: Room;
  at: Pose;
  machines: readonly StandingMachine[];
  glasses: Glasses;
};

/** How long a frame may spend on painting glasses, in milliseconds, past the first. */
const PAINTING = 3;

/** How far off a stick and a button are still drawn, in room sides. */
const TOLD_WITHIN = 1.6;

/** Milliseconds a machine still starting up is left before it is looked at again. */
const STARTING = 120;

export type Arcade = Sitter & {
  /**
   * Keeps the glasses of the nearest machines alive; answers with their sticks
   * and buttons, each in its room's frame.
   */
  frame: (sight: Sight) => Quad[];
  /** Whether a body at `pose` could sit down to a machine. */
  isOffered: (pose: Pose) => boolean;
  /** Sits a body at `pose` down to the machine it could, if one is there. */
  take: (pose: Pose) => boolean;
  /** Ends whatever is being played, the eye let go where it is. */
  quit: () => void;
};

/** `awake` with those yet to find their game looked at again soon, however far off. */
const eager = (awake: readonly Awake[], glasses: Glasses): readonly Awake[] =>
  awake.map(({ id, every }) => ({
    id,
    every: glasses.isTitled(id) ? every : Math.min(every, STARTING),
  }));

/**
 * The arcade machines in the rooms drawn, and the player's place before the one
 * they play, heard at `speaker`. Nothing is made until the first of them is in
 * sight.
 */
export function openArcade(speaker: () => Speaker | null): Arcade {
  let made: Machines | null = null;
  const machinesMade = (): Machines => (made ??= createMachines());
  const seat = seatFor((slot) => machinesMade().at(slot), speaker);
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
    glasses: Glasses,
  ): void => {
    const key = awake
      .map(({ id }) => id)
      .toSorted((a, b) => a.localeCompare(b))
      .join(' ');
    if (uploaded?.key === key && uploaded.from === standing) return;
    uploaded = awake.length === 0 ? null : { key, from: standing };
    glasses.upload(
      machines.map((machine) => ({
        ...pick(machine, 'id'),
        ...machine.glazing(),
      })),
    );
    for (const id of painted.keys()) {
      if (!machines.some((machine) => machine.id === id)) painted.delete(id);
    }
    if (machines.length > 0) {
      machinesMade().prefer(machines.map(({ slot }) => slot));
    }
  };

  const paint = (
    awake: readonly Awake[],
    machines: ReadonlyMap<string, StandingMachine>,
    { epochMs, glasses }: Sight,
  ): void => {
    const begun = performance.now();
    const played = seat.played();
    if (played !== null && machines.has(played.id) && played.paint(picture)) {
      glasses.paint(played.id, picture);
      painted.set(played.id, begun);
    }
    for (const id of dueAt(awake, painted, begun)) {
      const standingThere = machines.get(id);
      if (standingThere === undefined) continue;
      const machine = machinesMade().at(standingThere.slot);
      machine.show(epochMs, picture);
      glasses.paint(id, picture);
      const isReady = machine.isReady();
      if (isReady && !glasses.isTitled(id)) {
        machine.marquee(name);
        glasses.title(id, name);
      }
      painted.set(id, begun);
      if (performance.now() - begun > PAINTING) return;
    }
  };

  return {
    frame: (sight) => {
      const { frame, at: pose, glasses } = sight;
      standing = sight.machines;
      if (standing.length === 0 && uploaded === null) return [];
      const { eye } = eyeInFrame(frame, pose);
      const looking = { eye, looks: forward(pose) };
      const awake = awakeFor(standing, looking, new Set(painted.keys()));
      const machines = awake.flatMap(({ id }) =>
        standing.filter((machine) => machine.id === id),
      );
      upload(awake, machines, glasses);
      if (glasses.isReady()) {
        paint(
          eager(awake, glasses),
          new Map(machines.map((machine) => [machine.id, machine])),
          sight,
        );
      }
      const played = seat.played();
      return machines.flatMap(({ id, middle: [x, y, z], cabinet }) =>
        Math.hypot(x - eye[0], y - eye[1], z - eye[2]) > TOLD_WITHIN
          ? []
          : controlsOf(cabinet.panel, played?.id === id ? played.held : 0),
      );
    },
    isOffered: (pose) => seat.isOffered(pose, standing),
    take: (pose) => seat.take(pose, standing),
    ...pick(seat, 'eye', 'leave', 'hold'),
    quit: seat.dispose,
    dispose: () => {
      seat.dispose();
      made?.dispose();
      made = null;
    },
  };
}
