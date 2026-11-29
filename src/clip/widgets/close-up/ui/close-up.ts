import type { Ranged } from '@/kernel/shared/typings';

import {
  at,
  clamp,
  mix,
  type Pen,
  type Place,
  type Point,
  smoothstep,
  STAGE,
} from '@/clip/shared/ink';
import { jaw, pulse } from '@/clip/shared/score';
import { reality } from '@/clip/shared/tape';
import type { Drawing } from '@/clip/shared/timeline';
import { head, type Look } from '@/clip/entities/puppet';
import { tallies } from '@/clip/entities/tally';

import { type Corner, CORNER_AT, type Emblem, emblemIn } from './emblems';
import { CLOSE_UP_PALETTE } from './palette-close-up';

/**
 * When the face startles, on the line's first shout, and the span over which
 * the camera falls into the mouth.
 */
export type CloseUpCues = {
  shout: number;
  fall: Ranged;
};

type Landing = readonly [Emblem, Corner];

// What lands on each bar's hit, answering the line sung over that bar. In the
// first half one emblem comes and goes; from the madhouse wall on, the black
// is that wall and what lands stays.
const STANZA: ReadonlyArray<readonly Landing[]> = [
  [['sun', 'topLeft']], // Не сдохнуть бы от счастья
  [['pills', 'topRight']], // В серотонинопаде
  [['bunny', 'bottomLeft']], // Здесь есть одно ненастье
  [['abc', 'bottomRight']], // И то лишь рифмы ради
  [], // И на стене дурдома: the wall itself arrives
  [['nearBunny', 'bottomRight']], // Кто б не подумал шо
  [['hor', 'bottomLeft']], // Я выскребу три слова
  [['handful', 'topRight']], // Ногтём-карандашом
  [['grin', 'topLeft']], // Как, сука, хорошо
];
/** The bar the madhouse wall replaces the black on. */
const WALL_BAR = 4;

// Where the point between the eyes sits on the stage, and how big the head
// is there: small on the first bar, and nearer on each, until on the last it
// runs past the frame at the crown and the chin.
const FIRST_EYES_AT: Point = [640, 330];
const EYES_AT: Point = [655, 300];
const FIRST_SCALE = 1.05;
const LAST_SCALE = 3.2;
const JOLT = 0.07;
const JOLT_DECAY = 0.1;
const LANDING_DECAY = 0.09;
// Where the camera jerks back to when the jaw drops, so the whole hanging jaw
// is in frame.
const DROPPED_EYES_AT: Point = [640, 212];
const DROPPED_SCALE = 2.8;
// The open mouth's middle in the head's units, and how much bigger the head
// is when the camera has fallen into it.
const MOUTH: Point = [0, 92];
const SWALLOWED = 16;
const HEAD_SEED = 500;
// How far short of `fall.to` the last hit is looked for: at `fall.to` itself
// the next section's pulse has begun.
const BEFORE = 1e-6;

function black(pen: Pen): void {
  pen.ctx.fillStyle = CLOSE_UP_PALETTE.black;
  pen.ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}

// The tally wall as the second half scratches it: a mark's height, and the
// share scratched by the end of the stanza.
const WALL_MARK = 52;
const WALL_SCRATCHED = 0.85;

/** The ward's wall in shadow behind the face, `scratched` of its tallies in. */
function madhouseWall(pen: Pen, scratched: number): void {
  pen.ctx.fillStyle = CLOSE_UP_PALETTE.wall;
  pen.ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  tallies(pen, {
    x: -40,
    y: -30,
    width: STAGE.width + 80,
    height: STAGE.height + 60,
    markHeight: WALL_MARK,
    progress: scratched,
    seed: 640,
  });
}

/** The head on `ground`, the point `focus` of it (in its own units) put at `place`. */
function face(
  pen: Pen,
  look: Partial<Look>,
  place: Place,
  [fx, fy]: Point,
  ground: (pen: Pen) => void = black,
): void {
  ground(pen);
  at(pen, place, () => {
    at(pen, { x: -fx, y: -fy }, () => {
      head(pen, look, HEAD_SEED);
    });
  });
}

/** Where the eyes snap to look at what landed: the corner, or the camera for a crowd. */
function gazeFor(landings: readonly Landing[]): Point {
  const [only, ...rest] = landings;
  if (!only || rest.length > 0) return [0, 0];
  const [cx, cy] = CORNER_AT[only[1]];
  return [Math.sign(cx - EYES_AT[0]), 0.85 * Math.sign(cy - EYES_AT[1])];
}

/** What is in the corners on `bar`, and which of it landed on that bar's hit. */
function landedBy(bar: number): {
  landed: readonly Landing[];
  fresh: readonly Landing[];
} {
  const fresh = STANZA[bar] ?? [];
  if (bar < WALL_BAR) return { landed: fresh, fresh };
  return { landed: STANZA.slice(WALL_BAR, bar + 1).flat(), fresh };
}

/**
 * The intro: the singer's masked head on black, small on the first bar. On
 * each bar's hit the camera steps in, the eyes snap to a corner, and one of
 * the clip's emblems lands there; between hits only the jaw moves, with the
 * voice. From the madhouse wall's bar the black is that wall, its tallies
 * scratched in as the stanza goes on, and each emblem stays where it landed;
 * past the stanza the eyes turn to the camera. On `shout` the face startles
 * and the camera jerks back, and through `fall` the jaw hangs open and the
 * camera falls into the mouth, to black on the last hit before its end.
 */
export function closeUp(cues: CloseUpCues): Drawing {
  const last = pulse(cues.fall.to - BEFORE);
  const blackout = cues.fall.to - BEFORE - last.fraction * last.seconds;
  const lastBar = STANZA.length - 1;
  return (pen) => {
    const t = pen.playhead;
    if (t >= blackout) {
      black(pen);
      return;
    }
    const { index, fraction, seconds } = pulse(t);
    const bar = Math.max(0, index);
    const since = fraction * seconds;
    const { landed, fresh } = landedBy(bar);
    const startled = t >= cues.shout;
    const falling =
      t >= cues.fall.from
        ? clamp((t - cues.fall.from) / (blackout - cues.fall.from), 0, 1)
        : 0;
    const into = smoothstep(0, 1, falling);
    const jolt = 1 + JOLT * Math.exp(-since / JOLT_DECAY);
    const grown = Math.min(bar, lastBar) / lastBar;
    const [x, y] = mix(
      startled ? DROPPED_EYES_AT : mix(FIRST_EYES_AT, EYES_AT, grown),
      [STAGE.width / 2, STAGE.height / 2],
      into,
    );
    const place: Place = {
      x,
      y,
      scale:
        (startled
          ? DROPPED_SCALE
          : FIRST_SCALE * (LAST_SCALE / FIRST_SCALE) ** grown) *
        jolt *
        (1 + (SWALLOWED - 1) * falling ** 3),
    };
    const look: Partial<Look> = {
      jaw: falling > 0 ? 1 : jaw(t),
      gaze: gazeFor(bar > lastBar ? landed : fresh),
      ...(startled ? { brow: -1, lid: 0 } : {}),
    };
    const ground =
      bar < WALL_BAR
        ? black
        : (on: Pen) => {
            madhouseWall(
              on,
              WALL_SCRATCHED *
                clamp(
                  (bar - WALL_BAR + fraction) / (STANZA.length - WALL_BAR),
                  0,
                  1,
                ),
            );
          };
    reality(pen, (inner) => {
      face(inner, look, place, mix([0, 0], MOUTH, into), ground);
      if (falling > 0) return;
      // The emblems hold the instant they landed; only their line boils.
      const held = { ...inner, playhead: t - since };
      const landing = Math.exp(-since / LANDING_DECAY);
      for (const [n, entry] of landed.entries()) {
        const [emblem, corner] = entry;
        const settling = fresh.includes(entry) ? landing : 0;
        emblemIn(held, emblem, corner, settling, 600 + n);
      }
    });
  };
}

/**
 * The same face on black with no emblems, for a line sung anywhere in the
 * song: the jaw follows the voice, and the camera creeps in across the shot.
 */
export const faceOnBlack: Drawing = (pen, { p }) => {
  reality(pen, (inner) => {
    const [x, y] = EYES_AT;
    face(
      inner,
      { jaw: jaw(pen.playhead), gaze: [0, 0] },
      { x, y, scale: LAST_SCALE * (1 + 0.12 * p) },
      [0, 0],
    );
  });
};
