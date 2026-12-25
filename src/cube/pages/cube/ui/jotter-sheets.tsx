import { sheetKey } from '@/cube/entities/world';

import type { OwnSheet, Swapping, WithPiles } from '../lib/piles';
import classes from './jotter.module.scss';
import type { WithJotterCopy } from './jotter-pens';
import { JotterRow } from './jotter-row';
import { SheetPile } from './sheet-pile';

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
  return (
    <JotterRow
      className={classes['sheets'] ?? ''}
      label={copy.sheets}
      choices={piles.map((pile, i) => ({
        key: sheetKey(pile.top),
        called:
          pile.drawing.length === 0
            ? copy.blank.replace('{count}', String(pile.sheets))
            : copy.drawn
                .replace('{nth}', String(i + 1))
                .replace('{all}', String(drawn.length)),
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
