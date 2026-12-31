import { useCallback } from 'react';

import type { Sized, WithOptionalClassName } from '@/kernel/shared/typings';

import type { Sheet } from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';
import { drawInk, drawSheet, type WithDrawing } from '@/cube/features/paper';

import { PaintedCanvas } from './painted-canvas';

type SheetPictureProps = WithOptionalClassName & WithDrawing & { sheet: Sheet };

/** `sheet` with `drawing` on it, at whatever size its style gives it. */
export function SheetPicture({ sheet, drawing, className }: SheetPictureProps) {
  const name = sheetKey(sheet);
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawSheet(context, sized, name);
      drawInk(context, drawing, sized);
    },
    [name, drawing],
  );
  return <PaintedCanvas {...{ paint, className }} />;
}
