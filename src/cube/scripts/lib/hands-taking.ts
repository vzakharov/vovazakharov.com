import { PEN_KINDS } from '@/cube/shared/backend-protocol';
import { roomKey, type Takeable } from '@/cube/entities/world';
import type { Player } from '@/cube/features/player';

import type { CubePage, SheetFrame } from './cube-page';
import {
  HANDS_SHEETS,
  handsFrame,
  SHEET_ACROSS,
  SHEET_EVERY,
} from './hands-frames';
import { stagedHands, takenFind } from './hands-played';
import { eyeOn, findOn, penOn } from './hands-stage';

import { inTurn } from '@/scene/scripts/lib/in-turn';

/** The frames of a find taken shot whole: seconds from when it left where it lay. */
const HELD: Record<
  Takeable['as'],
  ReadonlyArray<{ what: string; from: number }>
> = {
  matches: [{ what: 'in-hand', from: 0.5 }],
  matchbox: [
    { what: 'in-hand', from: 0.5 },
    { what: 'opening', from: 1.15 },
    { what: 'open', from: 1.8 },
  ],
  pen: [
    { what: 'in-hand', from: 0.5 },
    { what: 'open', from: 1.6 },
  ],
  'haunted-sheet': [
    { what: '1-coming', from: 0.22 },
    { what: '2-face', from: 0.7 },
    { what: '3-turning', from: 1.1 },
    { what: '4-back', from: 2.4 },
    { what: '5-going', from: 4.6 },
  ],
};

/** Takes `find`, as frames named after `name`. */
export async function takingShot(
  { shoot, sheet }: CubePage,
  name: string,
  find: Takeable,
): Promise<void> {
  const start = eyeOn(find.room, find.at, 0.16, 0.2);
  const played = takenFind(start, find);
  const key = roomKey(find.room);
  const goneFrom = (player: Player): string[] =>
    player.found?.told === 'done' || player.found === null ? [key] : [];
  if (HANDS_SHEETS) {
    const frames = played
      .filter((_, index) => index % SHEET_EVERY === 0)
      .map(
        (player): SheetFrame => ({
          staged: stagedHands(player, goneFrom(player)),
          prompt: null,
        }),
      );
    await sheet(handsFrame(`${name}.webp`), frames, SHEET_ACROSS);
  }
  await inTurn(HELD[find.as], async ({ what, from }) => {
    const looked = played.find(
      ({ found }) => found?.stage === 'raising' && found.foundFor >= from,
    );
    if (looked === undefined) throw new Error(`Never ${what}`);
    await shoot(
      handsFrame(`${name}-${what}.jpg`),
      ...stagedHands(looked, [key]),
    );
  });
}

/** A matchbox and a match lying loose, taken off a crate. */
export async function take(page: CubePage): Promise<void> {
  await takingShot(page, 'take', findOn('matchbox', 6, 0.8));
  await takingShot(page, 'take-loose', findOn('matches', 6, 0.8));
}

/** A pen of each kind, and a sheet of paper off the floor. */
export async function paper(page: CubePage): Promise<void> {
  const pen = await penOn(11);
  await inTurn(PEN_KINDS, async (kind) => {
    await takingShot(page, `take-${kind}`, { ...pen, kind });
  });
  const { room, at, yaw } = findOn('matches', 5, 0);
  await takingShot(page, 'take-sheet', {
    room,
    at,
    yaw,
    as: 'haunted-sheet',
    beat: 0,
  });
}
