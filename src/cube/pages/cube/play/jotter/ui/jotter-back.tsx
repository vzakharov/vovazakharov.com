import { useCallback } from 'react';

import type {
  Named,
  Sized,
  WithOptionalClassName,
} from '@/kernel/shared/typings';

import { PaintedCanvas } from '@/cube/shared/ui';
import { drawSheetBack } from '@/cube/features/paper';

type JotterBackProps = Required<WithOptionalClassName> & Named;

/** The back of the sheet of key `name`, over its face: each is creased, and written on, its own way. */
export function JotterBack({ name, className }: JotterBackProps) {
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawSheetBack(context, sized, name);
    },
    [name],
  );
  return <PaintedCanvas {...{ paint, className }} />;
}
