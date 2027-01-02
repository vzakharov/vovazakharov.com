import { useMemo } from 'react';

import type { WithOptionalClassName } from '@/kernel/shared/typings';

import type { CarriedCubon } from '@/cube/shared/backend-protocol';
import { PaintedCanvas } from '@/cube/shared/ui';

import { ticketPicture } from '../lib/ticket';

export type WithCubon = { cubon: CarriedCubon };

/** The face of a cubon, at whatever width its style gives it. */
export function TicketPicture({
  cubon: { id },
  className,
}: WithCubon & WithOptionalClassName) {
  const paint = useMemo(() => ticketPicture(id), [id]);
  return <PaintedCanvas {...{ paint, className }} />;
}
