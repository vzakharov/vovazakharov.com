import type * as CF from '@cloudflare/workers-types';
import { z } from 'zod';

import { bearerOf, opens } from '@/backend/shared/auth';
import { answering, RefusedError } from '@/backend/shared/http';
import { errorFields, logger } from '@/backend/shared/log';

import { FLIGHT_SIGNAL } from '@/island/shared/flight-protocol';

import { iceServers, type TurnEnv } from './ice';
import { release, rentalSchema } from './rental';
import {
  FLIGHT_MS,
  type leaseStatusSchema,
  reservationSchema,
  type reservedSchema,
  sessionOf,
} from './session';

declare const WebSocketPair: typeof CF.WebSocketPair;
declare const Response: typeof CF.Response;

export type RoomEnv = TurnEnv & {
  HOST_KEY?: string;
  LAUNCH_TOKEN?: string;
  VAST_CLEANUP_KEY?: string;
  FLIGHT_LABEL?: string;
  LOCAL_DEMO?: string;
  LEASE_END_MS?: string;
};

const CLEANUP_RETRY_MS = 30_000;
const { protocol, leave, lost } = FLIGHT_SIGNAL;

const LOG = logger(console, { object: 'room' });

const isOpen = (socket: CF.WebSocket | undefined): socket is CF.WebSocket =>
  socket?.readyState === 1;

/** What the host sends about one guest, whom only the host can address. */
const directedSchema = z.union([
  z.object({ peer: z.uuid(), signal: z.string() }),
  z.object({ peer: z.uuid(), left: z.literal(true) }),
]);

/**
 * A flight's room: where its one host, the browser drawing the island, and its
 * guests find each other. It holds the invite, passes WebRTC offers and answers
 * between the host and each guest, and ends the flight on time. Video and
 * controls go from peer to peer and never through it. For a rented GPU it also
 * holds the lease: its alarm destroys the machine even if the launcher is gone.
 *
 * A Worker serves one flight at a time, so there is one room, the Durable
 * Object named `island`. It hibernates between messages, so all it knows is in
 * its storage and its sockets' attachments.
 */
export class IslandRoom {
  private readonly state: CF.DurableObjectState;
  private readonly env: RoomEnv;

  constructor(state: CF.DurableObjectState, env: RoomEnv) {
    this.state = state;
    this.env = env;
  }

  /**
   * Answers the launcher's `/lease`, a host's `/reserve`, and a WebSocket from
   * whoever joins. Nothing awaits between reading who is in the room and
   * accepting a socket: another request could take the host's place meanwhile.
   */
  @answering
  async fetch(request: CF.Request): Promise<unknown> {
    const { pathname, origin } = new URL(request.url);
    if (pathname === '/lease') return this.lease(request.method);
    const cutoff = this.cutoff();
    return pathname === '/reserve'
      ? this.reserve(this.isHostKey(bearerOf(request), origin), cutoff)
      : this.join(request, origin, cutoff);
  }

  private rental() {
    return rentalSchema.optional().parse(this.state.storage.kv.get('rental'));
  }

  private host(): CF.WebSocket | undefined {
    return this.state.getWebSockets('host')[0];
  }

  /**
   * The launcher's view of the rental. POST arms the alarm that will destroy
   * it, before anything is ordered; DELETE brings that alarm forward to now.
   */
  private async lease(
    method: string,
  ): Promise<z.infer<typeof leaseStatusSchema>> {
    const { FLIGHT_LABEL: label, VAST_CLEANUP_KEY: token } = this.env;
    const { storage } = this.state;
    if (
      label === undefined ||
      !/^island-\d+-[\da-f]{24}$/.test(label) ||
      (token ?? '') === ''
    )
      throw new RefusedError(503, 'Missing configuration');
    let rental = this.rental();
    const arm = async (deadline: number) => {
      rental = { label, deadline };
      storage.kv.put('rental', rental);
      await storage.setAlarm(deadline);
    };
    if (
      method === 'POST' &&
      !rental &&
      this.state.getWebSockets().length === 0
    ) {
      storage.kv.delete('reservation');
      await arm(Date.now() + FLIGHT_MS);
    } else if (method === 'DELETE' && rental?.label === label) {
      await arm(Date.now());
    } else if (method !== 'GET' || (rental && rental.label !== label)) {
      throw new RefusedError(409, 'Busy');
    }
    const deadline = rental?.deadline;
    const host = this.host();
    const flying =
      deadline !== undefined && deadline > Date.now() && isOpen(host);
    return { deadline, invite: flying ? sessionOf(host).invite : null };
  }

  /** When the flight must end, if the rental or the deploy fixed it; refuses once it has. */
  private cutoff(): number | undefined {
    const { LAUNCH_TOKEN, FLIGHT_LABEL, LEASE_END_MS } = this.env;
    const rental = this.rental();
    if (LAUNCH_TOKEN !== undefined && (rental?.label ?? '') !== FLIGHT_LABEL)
      throw new RefusedError(410, 'No active rental');
    const cutoff =
      rental?.deadline ??
      (LEASE_END_MS === undefined ? undefined : Number(LEASE_END_MS));
    if (
      cutoff !== undefined &&
      (!Number.isSafeInteger(cutoff) || cutoff <= Date.now())
    )
      throw new RefusedError(410, 'Lease ended');
    return cutoff;
  }

  /** Whether `key` may host: the deploy's secret, or `local` on the loopback demo. */
  private isHostKey(key: string, origin: string): boolean {
    const local =
      this.env.LOCAL_DEMO === 'yes' && origin === 'http://127.0.0.1:8787';
    return (local && key === 'local') || opens(key, this.env.HOST_KEY);
  }

  /** The invite in force, which outlives the host's reconnects and the room's sleep. */
  private reservation() {
    const held = reservationSchema
      .optional()
      .parse(this.state.storage.kv.get('reservation'));
    return held && held.deadline > Date.now() ? held : undefined;
  }

  /** The invite in force, or a new one. */
  private reserved(cutoff: number | undefined) {
    const reservation = this.reservation() ?? {
      id: crypto.randomUUID(),
      invite: crypto.randomUUID(),
      deadline: cutoff ?? Date.now() + FLIGHT_MS,
    };
    this.state.storage.kv.put('reservation', reservation);
    return reservation;
  }

  /** Issues the invite ahead of the host, so guests can wait for the GPU to start. */
  private reserve(
    trusted: boolean,
    cutoff: number | undefined,
  ): z.infer<typeof reservedSchema> {
    if (!trusted) throw new RefusedError(403, 'Unavailable');
    if (this.state.getWebSockets().length > 0)
      throw new RefusedError(409, 'Flight in progress');
    const { invite, deadline } = this.reserved(cutoff);
    return { invite, deadline };
  }

  /** Seats the host or a guest, by the ticket its WebSocket protocol header carries. */
  private async join(
    request: CF.Request,
    origin: string,
    cutoff: number | undefined,
  ): Promise<CF.Response> {
    const host = this.host();
    const [version, ticket = ''] = (
      request.headers.get('Sec-WebSocket-Protocol') ?? ''
    ).split(/,\s*/);
    const [, role, key = ''] = /^(host|guest)-(.*)$/.exec(ticket) ?? [];
    const admitted =
      role === 'host'
        ? !host && this.isHostKey(key, origin)
        : role === 'guest' &&
          opens(key, this.reservation()?.invite) &&
          (!host || isOpen(host));
    if (version !== protocol || !admitted)
      throw new RefusedError(403, 'Unavailable');

    const reservation = this.reserved(cutoff);
    const { invite, deadline } = reservation;
    const { 0: client, 1: server } = new WebSocketPair();
    if (role === 'host') {
      const guests = this.state.getWebSockets('guest');
      this.state.acceptWebSocket(server, ['host']);
      server.serializeAttachment(reservation);
      server.send(JSON.stringify({ invite, deadline }));
      for (const guest of guests)
        this.state.waitUntil(this.pair(server, guest, cutoff));
    } else {
      const id = crypto.randomUUID();
      this.state.acceptWebSocket(server, ['guest', id]);
      server.serializeAttachment({ id, deadline, invite: null });
      if (host) this.state.waitUntil(this.pair(host, server, cutoff));
      else
        server.send(JSON.stringify({ waiting: true, deadline, lease: cutoff }));
    }
    await this.state.storage.setAlarm(deadline);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': protocol },
    });
  }

  /** Tells a guest and the host about each other, which starts their WebRTC negotiation. */
  private async pair(host: CF.WebSocket, guest: CF.WebSocket, lease?: number) {
    const { id: peer, deadline } = sessionOf(guest);
    try {
      const ice = await iceServers(this.env);
      if (!isOpen(host) || !isOpen(guest) || deadline <= Date.now()) return;
      guest.send(JSON.stringify({ ice, deadline, lease }));
      host.send(JSON.stringify({ peer, ice, deadline, lease }));
    } catch (error) {
      LOG.error('introduction failed', errorFields(error));
      guest.close(1011, 'TURN unavailable');
    }
  }

  private sendToHost(
    peer: string,
    data: { signal: string } | { left: true } | { offline: true },
  ) {
    const host = this.host();
    if (isOpen(host)) host.send(JSON.stringify({ peer, ...data }));
  }

  webSocketMessage(socket: CF.WebSocket, message: string | ArrayBuffer) {
    const { id, invite, deadline } = sessionOf(socket);
    if (
      Date.now() >= deadline ||
      typeof message !== 'string' ||
      message.length > 32_768
    ) {
      socket.close(1000, 'Invalid or expired session');
      return;
    }
    if (message === 'ping') {
      socket.send('pong');
      return;
    }
    if (invite === null) {
      // Guest payloads are opaque. Never let a guest address a sibling.
      this.sendToHost(id, { signal: message });
      return;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(message);
    } catch {
      return;
    }
    const parsed = directedSchema.safeParse(raw);
    if (!parsed.success) return;
    const route = parsed.data;
    const [guest] = this.state.getWebSockets(route.peer);
    if (!isOpen(guest)) return;
    if ('left' in route) guest.close(1000, lost);
    else {
      const { signal } = route;
      guest.send(JSON.stringify({ signal }));
    }
  }

  /**
   * Tells the others a socket is gone. Unless its owner meant to leave, they
   * hear only that signaling is lost, and keep flying: WebRTC needs the room
   * to connect, not to stay connected.
   */
  private departed(socket: CF.WebSocket, intentional: boolean) {
    const { id, invite } = sessionOf(socket);
    if (invite !== null) {
      if (!this.rental() && this.env.LEASE_END_MS === undefined)
        this.state.storage.kv.delete('reservation');
      for (const guest of this.state.getWebSockets('guest'))
        guest.close(1000, intentional ? 'Host disconnected' : lost);
      return;
    }
    this.sendToHost(id, intentional ? { left: true } : { offline: true });
  }

  webSocketClose(socket: CF.WebSocket, code: number) {
    socket.close(1000);
    this.departed(socket, code === leave);
  }

  webSocketError(socket: CF.WebSocket) {
    this.departed(socket, false);
  }

  private hangUp() {
    for (const socket of this.state.getWebSockets())
      socket.close(1000, 'Time is up');
  }

  /** Ends the flight at its cutoff, and asks for a rental's removal until Vast confirms it. */
  async alarm() {
    const { storage } = this.state;
    const rental = this.rental();
    if (rental) {
      if (rental.deadline > Date.now()) {
        await storage.setAlarm(rental.deadline);
        return;
      }
      await storage.setAlarm(Date.now() + CLEANUP_RETRY_MS);
      this.hangUp();
      if (!(await this.released(rental.label))) return;
      storage.kv.delete('rental');
      storage.kv.delete('reservation');
      await storage.deleteAlarm();
      return;
    }
    const [peer] = this.state.getWebSockets();
    if (!peer) return;
    const { deadline } = sessionOf(peer);
    if (deadline <= Date.now()) {
      storage.kv.delete('reservation');
      this.hangUp();
    } else await storage.setAlarm(deadline);
  }

  /**
   * Whether Vast confirms the rental is gone. A failure is logged and answers
   * no rather than propagating: the runtime gives up on an alarm that keeps
   * throwing, and this one has to outlast any outage, since the GPU bills
   * until it is gone.
   */
  private async released(label: string): Promise<boolean> {
    const token = this.env.VAST_CLEANUP_KEY;
    if (token === undefined) return false;
    try {
      return await release(label, token);
    } catch (error) {
      LOG.error('release unconfirmed', errorFields(error));
      return false;
    }
  }
}
