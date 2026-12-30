import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InRoomOf, InSetting, Settings } from '@/cube/entities/world';
import type { Outing, Stay } from '@/cube/features/creatures';
import { type Fitted, type PinSpot, pinSpotIn } from '@/cube/features/decor';
import {
  type Happening,
  type Lasting,
  NOTHING,
} from '@/cube/features/happenings';

/** Told of the spot a creature's sheet hangs at. */
export type OnSheet = { spot: PinSpot };

/** The same, and of the pan under it. */
export type OverPan = OnSheet & { pan: Fitted['pan'] };

/** A restroom as it stands, and the spot in it a sheet hangs at. */
export type SheetThere = InSetting & OnSheet;

/** An instant of a creature's night, and how far into that it is. */
type OutAt = Outing & AtEpoch;

/** The same, and where it is all night. */
export type NightScene = OutAt & Settings & { stays: readonly Stay[] };

/**
 * What a creature shows and sounds like at an instant of its night, each quad in
 * the frame of its own room, in room sides, and each sound in that of the room
 * the creature is in: a pure function of the scene, `NOTHING` where no room of
 * it is there to be drawn, or it is all still on the paper.
 */
export type CreatureAct = (scene: NightScene) => Happening;

/** What a creature is long at, or about to be, that is heard: told of some seconds ahead, seen or not. */
export type LastingAct = (
  scene: NightScene,
) => ReadonlyArray<Lasting<'water'> & InRoomOf>;

/** The restroom a creature's sheet hangs in, null where that is too far off to be drawn. */
export function atHome({ stays, settingOf }: NightScene): SheetThere | null {
  const [first] = stays;
  const setting = first === undefined ? null : settingOf(first.room);
  const spot = setting === null ? null : pinSpotIn(setting);
  return setting === null || spot === null ? null : { setting, spot };
}

/** An instant of the night of one that never leaves its restroom. */
export type HomeScene = OutAt & SheetThere;
export type HomeAct = (scene: HomeScene) => Happening;

export const stayingHome =
  (act: HomeAct): CreatureAct =>
  (scene) => {
    const home = atHome(scene);
    return home === null ? NOTHING : act({ ...scene, ...home });
  };
