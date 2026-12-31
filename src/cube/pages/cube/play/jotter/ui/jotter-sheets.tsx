import { sheetKey } from '@/cube/entities/world';

import { JotterRow, type WithJotterCopy } from '../../pens';
import { SheetPile } from '../../sheets';
import type {
  OwnSheet,
  Pile,
  Swapping,
  WithPiles,
} from '../../sheets/index.node-safe';
import classes from './jotter.module.scss';

type JotterSheetsProps = WithPiles & Swapping & WithJotterCopy & OwnSheet;

/**
 * The player's `piles` of sheets, to have another out than `sheet`; nothing
 * where there is only the one. A single pile of several is shown too, for the
 * first line drawn on its top one to move nothing about.
 */
export function JotterSheets({
  piles,
  sheet,
  copy,
  onSwap,
}: JotterSheetsProps) {
  if (piles.length < 2 && piles.every(({ sheets }) => sheets < 2)) return null;
  const drawn = piles.filter(({ drawing }) => drawing.length > 0);
  const called = (pile: Pile): string => {
    if (pile.drawing.length > 0)
      return copy.drawn
        .replace('{nth}', String(drawn.indexOf(pile) + 1))
        .replace('{all}', String(drawn.length));
    return pile.top.cubon === undefined
      ? copy.blank.replace('{count}', String(pile.sheets))
      : copy.gift;
  };
  return (
    <JotterRow
      className={classes['sheets'] ?? ''}
      label={copy.sheets}
      choices={piles.map((pile) => ({
        key: sheetKey(pile.top),
        called: called(pile),
        look: <SheetPile {...pile} />,
      }))}
      inUse={sheetKey(sheet)}
      onChoose={(key) => {
        const chosen = piles.find(({ top }) => sheetKey(top) === key);
        if (chosen !== undefined) onSwap(chosen.top);
      }}
    />
  );
}
