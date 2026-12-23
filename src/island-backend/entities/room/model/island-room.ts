import type * as CF from '@cloudflare/workers-types';
import { z } from 'zod';

import type { WithId } from '@/kernel/shared/typings';

import { FLIGHT_SIGNAL } from '@/island/shared/flight-protocol';

import { release, type Rental, type WithDeadline } from './rental';

declare const WebSocketPair: typeof CF.WebSocketPair;
declare const Response: typeof CF.Response;

export type RoomEnv = {
  HOST_KEY?: string;
  LAUNCH_TOKEN?: string;
  VAST_CLEANUP_KEY?: string;
  FLIGHT_LABEL?: string;
  LOCAL_DEMO?: string;
  LEASE_END_MS?: string;
  TURN_KEY_ID?: string;
  TURN_API_TOKEN?: string;
};

const duration = 30 * 60_000;
const { protocol, leave, lost } = FLIGHT_SIGNAL;

// The room assigns peer IDs. Only the host can address a peer by ID.
type Session = WithId & WithDeadline & { invite: string | null };
const directed = z.union([
  z.object({ peer: z.uuid(), signal: z.string() }),
  z.object({ peer: z.uuid(), left: z.literal(true) }),
]);

function session(socket: CF.WebSocket): Session {
  const value: unknown = socket.deserializeAttachment();
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    !('invite' in value) ||
    !(value.invite === null || typeof value.invite === 'string') ||
    !('deadline' in value) ||
    typeof value.deadline !== 'number'
  )
    throw new Error('Invalid session');
  const { id, invite, deadline } = value;
  return { id, invite, deadline };
}

async function iceServers(env: RoomEnv): Promise<unknown> {
  if (env.TURN_KEY_ID === undefined && env.TURN_API_TOKEN === undefined)
    return [{ urls: 'stun:stun.cloudflare.com:3478' }];
  if (env.TURN_KEY_ID === undefined || env.TURN_API_TOKEN === undefined)
    throw new Error('Incomplete TURN configuration');
  const response = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${
      env.TURN_KEY_ID
    }/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.TURN_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: 2100 }),
    },
  );
  if (!response.ok) throw new Error('TURN credentials unavailable');
  const data: unknown = await response.json();
  if (typeof data !== 'object' || data === null || !('iceServers' in data))
    throw new Error('Invalid TURN configuration');
  return Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
}

/** One renderer, independent guest connections. Only signaling goes through the Worker. */
export class IslandRoom {
  private readonly state: CF.DurableObjectState;
  private readonly env: RoomEnv;
  constructor(state: CF.DurableObjectState, env: RoomEnv) {
    this.state = state;
    this.env = env;
  }

  private async manage(method: string, rental?: Rental) {
    const { FLIGHT_LABEL: label, VAST_CLEANUP_KEY: token } = this.env;
    const { storage } = this.state;
    if (
      label === undefined ||
      !/^island-\d+-[\da-f]{24}$/.test(label) ||
      (token ?? '') === ''
    )
      return new Response('Missing configuration', { status: 503 });
    if (
      method === 'POST' &&
      !rental &&
      this.state.getWebSockets().length === 0
    ) {
      rental = { label, deadline: Date.now() + duration };
      storage.kv.delete('reservation');
      storage.kv.put('rental', rental);
      await storage.setAlarm(rental.deadline);
    } else if (method === 'DELETE' && rental?.label === label) {
      // Shorten the lease after an early shutdown. The alarm still verifies removal.
      rental = { label, deadline: Date.now() };
      storage.kv.put('rental', rental);
      await storage.setAlarm(rental.deadline);
    } else if (method !== 'GET' || (rental && rental.label !== label)) {
      return new Response('Busy', { status: 409 });
    }
    const [host] = this.state.getWebSockets('host');
    const invite =
      rental && rental.deadline > Date.now() && host?.readyState === 1
        ? session(host).invite
        : null;
    return Response.json(
      { deadline: rental?.deadline, invite },
      {
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }

  async fetch(request: CF.Request) {
    const url = new URL(request.url);
    const rental = this.state.storage.kv.get<Rental>('rental');
    if (url.pathname === '/lease') return this.manage(request.method, rental);
    if (
      this.env.LAUNCH_TOKEN !== undefined &&
      (!rental || rental.label !== this.env.FLIGHT_LABEL)
    )
      return new Response('No active rental', { status: 410 });
    const local =
      this.env.LOCAL_DEMO === 'yes' && url.origin === 'http://127.0.0.1:8787';
    const lease =
      rental?.deadline ??
      (this.env.LEASE_END_MS === undefined
        ? undefined
        : Number(this.env.LEASE_END_MS));
    if (
      lease !== undefined &&
      (!Number.isSafeInteger(lease) || lease <= Date.now())
    )
      return new Response('Lease ended', { status: 410 });
    const secret = this.env.HOST_KEY;
    const authorized = (key: string) =>
      (local && key === 'local') ||
      (secret !== undefined && secret.length >= 32 && key === secret);
    const deny = () => new Response('Unavailable', { status: 403 });
    const [host] = this.state.getWebSockets('host');
    const guests = this.state.getWebSockets('guest');
    // A fixed lease keeps its invite across host reconnects and room hibernation.
    const { kv } = this.state.storage;
    const pending = kv.get<Session>('reservation');
    const reserved =
      pending && pending.deadline > Date.now() ? pending : undefined;
    const reserve = () => {
      const room = reserved ?? {
        id: crypto.randomUUID(),
        invite: crypto.randomUUID(),
        deadline: lease ?? Date.now() + duration,
      };
      kv.put('reservation', room);
      return room;
    };
    if (url.pathname === '/reserve') {
      const auth = request.headers.get('Authorization') ?? '';
      if (!auth.startsWith('Bearer ') || !authorized(auth.slice(7)))
        return deny();
      if (host || guests.length > 0)
        return new Response('Flight in progress', { status: 409 });
      const { invite, deadline } = reserve();
      return Response.json(
        { invite, deadline },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    const [version, ticket] = (
      request.headers.get('Sec-WebSocket-Protocol') ?? ''
    ).split(/,\s*/);
    if (version !== protocol || ticket === undefined) return deny();
    const isHost = ticket.startsWith('host-');
    if (isHost) {
      if (host || !authorized(ticket.slice(5))) return deny();
    } else if (
      !reserved ||
      ticket !== `guest-${reserved.invite}` ||
      (host && host.readyState !== 1)
    )
      return deny();

    const room = reserved ?? reserve();
    const { invite, deadline } = room;
    const { 0: client, 1: server } = new WebSocketPair();
    if (isHost) {
      this.state.acceptWebSocket(server, ['host']);
      server.serializeAttachment(room);
      server.send(JSON.stringify({ invite, deadline }));
      for (const guest of guests)
        this.state.waitUntil(this.pair(server, guest, lease));
    } else {
      const id = crypto.randomUUID();
      this.state.acceptWebSocket(server, ['guest', id]);
      server.serializeAttachment({ id, deadline, invite: null });
      if (host) this.state.waitUntil(this.pair(host, server, lease));
      else server.send(JSON.stringify({ waiting: true, deadline, lease }));
    }
    await this.state.storage.setAlarm(deadline);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': protocol },
    });
  }

  private async pair(host: CF.WebSocket, guest: CF.WebSocket, lease?: number) {
    const { id: peer, deadline } = session(guest);
    try {
      const ice = await iceServers(this.env);
      if (
        host.readyState !== 1 ||
        guest.readyState !== 1 ||
        deadline <= Date.now()
      )
        return;
      guest.send(JSON.stringify({ ice, deadline, lease }));
      host.send(JSON.stringify({ peer, ice, deadline, lease }));
    } catch {
      guest.close(1011, 'TURN unavailable');
    }
  }

  private sendToHost(
    peer: string,
    data: { signal: string } | { left: true } | { offline: true },
  ) {
    const [host] = this.state.getWebSockets('host');
    if (host?.readyState === 1) host.send(JSON.stringify({ peer, ...data }));
  }

  webSocketMessage(socket: CF.WebSocket, message: string | ArrayBuffer) {
    const { id, invite, deadline } = session(socket);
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
    const parsed = directed.safeParse(raw);
    if (!parsed.success) return;
    const route = parsed.data;
    const [guest] = this.state.getWebSockets(route.peer);
    if (guest?.readyState !== 1) return;
    if ('left' in route) guest.close(1000, lost);
    else {
      const { signal } = route;
      guest.send(JSON.stringify({ signal }));
    }
  }

  private departed(socket: CF.WebSocket, intentional: boolean) {
    const { id, invite } = session(socket);
    if (invite !== null) {
      if (
        !this.state.storage.kv.get<Rental>('rental') &&
        this.env.LEASE_END_MS === undefined
      )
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
  async alarm() {
    const { storage } = this.state;
    const rental = storage.kv.get<Rental>('rental');
    if (rental) {
      if (rental.deadline > Date.now()) {
        await storage.setAlarm(rental.deadline);
        return;
      }
      // Schedule the retry first so a failed Vast request leaves the alarm armed.
      await storage.setAlarm(Date.now() + 30_000);
      for (const socket of this.state.getWebSockets())
        socket.close(1000, 'Time is up');
      const token = this.env.VAST_CLEANUP_KEY;
      if (token !== undefined && (await release(rental, token))) {
        storage.kv.delete('rental');
        storage.kv.delete('reservation');
        await storage.deleteAlarm();
      }
      return;
    }
    const [peer] = this.state.getWebSockets();
    if (!peer) return;
    const { deadline } = session(peer);
    if (deadline <= Date.now()) {
      storage.kv.delete('reservation');
      for (const socket of this.state.getWebSockets())
        socket.close(1000, 'Time is up');
    } else await storage.setAlarm(deadline);
  }
}
