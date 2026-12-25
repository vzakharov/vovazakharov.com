import type { Rolls } from '@/arcade/shared/rolls';
import type { Design, Words } from '@/arcade/entities/game';

import type { WithGlyphs } from '../../type';

/** What there is of a machine before its game is known: its letters and its dice. */
export type Dealt = WithGlyphs & { rolls: Rolls };

/** What a picture of a machine is made for: its game, and what is said of it. */
export type Machine = Dealt & { design: Design; words: Words };
