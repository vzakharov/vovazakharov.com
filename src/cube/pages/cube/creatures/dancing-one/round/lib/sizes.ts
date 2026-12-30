import type { WithTall } from '@/kernel/shared/typings';

import type { Setting } from '@/cube/entities/world';
import { type Elbowed, type Floor, groundIn } from '@/cube/features/decor';

/** The two of them, one thing told of each. */
export type Both<Of> = { body: Of; feet: Of };

/** How much room each takes as it goes by, how much it wants about it to dance in and will do with, and how high it reaches, in room sides. */
export const SIZES = {
  body: { elbows: 0.1, tall: 0.38, dances: [0.14, 0.115] },
  feet: { elbows: 0.05, tall: 0.1, dances: [0.06, 0.045] },
} as const satisfies Both<
  Elbowed & WithTall & { dances: readonly [number, number] }
>;

/** What `of` makes of each. */
export const asBoth = <Of>(
  of: (which: keyof typeof SIZES) => Of,
): Both<Of> => ({
  body: of('body'),
  feet: of('feet'),
});

/** A room's floor as each of them finds it. */
export const groundsIn = (setting: Setting): Both<Floor> =>
  asBoth((which) => groundIn(setting, SIZES[which]));
