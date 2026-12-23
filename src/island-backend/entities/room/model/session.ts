import type * as CF from '@cloudflare/workers-types';
import { z } from 'zod';

import { WITH_DEADLINE } from './rental';

/**
 * Who holds a socket, as the socket itself remembers it while the room
 * hibernates. The host's carries the flight's invite; a guest's carries null.
 */
export const SESSION = WITH_DEADLINE.extend({
  id: z.uuid(),
  invite: z.uuid().nullable(),
});

/** A flight's invite, held for whoever joins first and kept until the cutoff. */
export const RESERVATION = SESSION.extend({ invite: z.uuid() });

/** The session a socket was accepted with. */
export const sessionOf = (socket: CF.WebSocket): z.infer<typeof SESSION> =>
  SESSION.parse(socket.deserializeAttachment());

/** What `/lease` answers the launcher: the armed cutoff, and the invite once the host is in. */
export const LEASE_STATUS = z.object({
  deadline: z.number().optional(),
  invite: z.uuid().nullable(),
});

/** What `/reserve` answers: an invite that works before the host joins. */
export const RESERVED = RESERVATION.pick({ invite: true, deadline: true });
