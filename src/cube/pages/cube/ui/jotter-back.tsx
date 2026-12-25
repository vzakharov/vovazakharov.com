import { useEffect, useRef } from 'react';

import type { WithOptionalClassName } from '@/kernel/shared/typings';

import { drawSheetBack } from '../lib/sheet-back';
import { contextOf, fitCanvas } from './fit-canvas';

/** Which sheet is before the player: each is creased, and written on, its own way. */
export type OfSheet = { sheet: string };

type JotterBackProps = Required<WithOptionalClassName> & OfSheet;

/** The back of the sheet `sheet` names, over its face. */
export function JotterBack({ sheet, className }: JotterBackProps) {
  const backRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = backRef.current;
    if (canvas === null) return;
    const observer = new ResizeObserver(() => {
      fitCanvas(canvas);
      drawSheetBack(contextOf(canvas), canvas, sheet);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  }, [sheet]);

  return <canvas ref={backRef} {...{ className }} />;
}
