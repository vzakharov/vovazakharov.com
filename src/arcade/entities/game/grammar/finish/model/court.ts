import {
  type Control,
  type KindId,
  type Plan,
  stockOf,
  YOU,
} from '../../../design';
import { amendBody, amendTile, bodyIn, type Draft, tileIn } from '../../draft';
import { COURTS_FOR } from '../config/pairs';

/** Whether the ball is thrown up and comes down again, there being a net. */
const isLobbed = (control: Control): boolean =>
  control === 'run' || control === 'flap';

/** What a game against a rival is laid out as for `control`: nothing goes over a net but a ball. */
export function courtsFor(draft: Draft, control: Control): readonly Plan[] {
  const isBall = draft.quarry.every(
    (kind) => bodyIn(draft, kind)?.drive.do === 'drift',
  );
  if (isLobbed(control) && !isBall) return [];
  const courts: Partial<Record<Control, readonly Plan[]>> = COURTS_FOR;
  return courts[control] ?? [];
}

/** How large the board is between the two. */
export function courtOf(control: Control): { wide: number; tall: number } {
  if (isLobbed(control)) return { wide: 25, tall: 15 };
  return control === 'rail' ? { wide: 16, tall: 18 } : { wide: 24, tall: 15 };
}

/** Has the player, the rival and the ball be what the way of steering makes of them. */
export function setCourt(draft: Draft, rival: KindId): void {
  const { control, quarry, kinds } = draft;
  const isNetted = isLobbed(control);
  amendBody(draft, YOU, {
    stock: stockOf(1, { place: 'ours' }),
    ...(isNetted ? { halfWidth: 0.8 } : {}),
  });
  if (isNetted) amendBody(draft, rival, { halfWidth: 0.8, heavy: true });
  if (control === 'rail') amendBody(draft, rival, { halfWidth: 0.9 });
  if (isNetted) {
    for (const kind of quarry) {
      const stock = stockOf(1, { place: 'toss', again: 45 });
      amendBody(draft, kind, { heavy: true, heft: 0.3, speed: 14, stock });
    }
  }
  // Only a floor has to be stood on.
  for (const kind of kinds.keys()) {
    const place = tileIn(draft, kind)?.stock.place;
    if (place !== 'ours' && place !== 'theirs') continue;
    amendTile(draft, kind, { solid: isNetted });
  }
}
