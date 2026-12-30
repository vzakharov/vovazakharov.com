import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InSetting, Room, Setting } from '@/cube/entities/world';
import type { Outing, Stay } from '@/cube/features/creatures';
import { type PinSpot, pinSpotIn } from '@/cube/features/decor';
import { type Happening, NOTHING } from '@/cube/features/happenings';

/** A restroom as it stands, and the spot in it a sheet hangs at. */
export type SheetThere = InSetting & { spot: PinSpot };

/** The setting of each room there is to be drawn, null for one too far off, or not resolved yet. */
export type Settings = { settingOf: (room: Room) => Setting | null };

/** An instant of a creature's night: how far into it, and where it is all night. */
export type NightScene = Outing &
  AtEpoch &
  Settings & { stays: readonly Stay[] };

/**
 * What a creature shows and sounds like at an instant of its night, each quad in
 * the frame of its own room, in room sides, and each sound in that of the room
 * the creature is in: a pure function of the scene, `NOTHING` where no room of
 * it is there to be drawn, or it is all still on the paper.
 */
export type CreatureAct = (scene: NightScene) => Happening;

/** The restroom a creature's sheet hangs in, null where that is too far off to be drawn. */
export function atHome({ stays, settingOf }: NightScene): SheetThere | null {
  const [first] = stays;
  const setting = first === undefined ? null : settingOf(first.room);
  const spot = setting === null ? null : pinSpotIn(setting);
  return setting === null || spot === null ? null : { setting, spot };
}

/** An instant of the night of one that never leaves its restroom. */
export type HomeScene = Outing & AtEpoch & SheetThere;
export type HomeAct = (scene: HomeScene) => Happening;

export const stayingHome =
  (act: HomeAct): CreatureAct =>
  (scene) => {
    const home = atHome(scene);
    return home === null ? NOTHING : act({ ...scene, ...home });
  };
