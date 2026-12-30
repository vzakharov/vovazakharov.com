import type * as CF from '@cloudflare/workers-types';
import { z } from 'zod';

import { withDeadlineSchema } from './rental';

/** How long a flight lasts, which is also how long its GPU is rented for. */
export const FLIGHT_MS = 30 * 60_000;

/**
 * Who holds a socket, as the socket itself remembers it while the room
 * hibernates. The host's carries the flight's invite; a guest's carries null.
 */
export const sessionSchema = withDeadlineSchema.extend({
  id: z.uuid(),
  invite: z.uuid().nullable(),
});

/** A flight's invite, held for whoever joins first and kept until the cutoff. */
export const reservationSchema = sessionSchema.extend({ invite: z.uuid() });

/** The session a socket was accepted with. */
export const sessionOf = (
  socket: CF.WebSocket,
): z.infer<typeof sessionSchema> =>
  sessionSchema.parse(socket.deserializeAttachment());

/** What `/lease` answers the launcher: the armed cutoff, and the invite once the host is in. */
export const leaseStatusSchema = sessionSchema
  .pick({
    deadline: true,
    invite: true,
  })
  .partial({ deadline: true });

/** What `/reserve` answers: an invite that works before the host joins. */
export const reservedSchema = reservationSchema.pick({
  invite: true,
  deadline: true,
});
