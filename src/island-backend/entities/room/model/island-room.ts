import type * as CF from '@cloudflare/workers-types';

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

const minute = 60_000;
const { protocol } = FLIGHT_SIGNAL;

type Session = WithId & WithDeadline & { invite: string | null };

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

/** One host, one guest. Only signaling goes through the Worker. */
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
      rental = { label, deadline: Date.now() + 30 * minute };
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
    const [guest] = this.state.getWebSockets('guest');
    // The SQLite-backed store keeps the reservation across hibernation.
    // Consume it synchronously on the first arrival, in either order.
    const { kv } = this.state.storage;
    const pending = kv.get<Session>('reservation');
    const reserved =
      pending && pending.deadline > Date.now() ? pending : undefined;
    if (url.pathname === '/reserve') {
      const auth = request.headers.get('Authorization') ?? '';
      if (!auth.startsWith('Bearer ') || !authorized(auth.slice(7)))
        return deny();
      if (host || guest)
        return new Response('Flight in progress', { status: 409 });
      const seat = reserved ?? {
        id: crypto.randomUUID(),
        invite: crypto.randomUUID(),
        deadline: lease ?? Date.now() + 30 * minute,
      };
      kv.put('reservation', seat);
      const { invite, deadline } = seat;
      return Response.json(
        { invite, deadline },
        {
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }
    const [version, ticket] = (
      request.headers.get('Sec-WebSocket-Protocol') ?? ''
    ).split(/,\s*/);
    if (version !== protocol || ticket === undefined) return deny();
    const { 0: client, 1: server } = new WebSocketPair();
    let room: Session;
    if (ticket.startsWith('host-')) {
      if (host || !authorized(ticket.slice(5))) return deny();
      room = guest
        ? session(guest)
        : (reserved ?? {
            id: crypto.randomUUID(),
            invite: crypto.randomUUID(),
            deadline: lease ?? Date.now() + 10 * minute,
          });
      if (
        guest &&
        (guest.readyState !== 1 ||
          room.invite === null ||
          room.deadline <= Date.now())
      )
        return deny();
      kv.delete('reservation');
      this.state.acceptWebSocket(server, ['host', room.id]);
      if (guest) this.join(room, server, guest, lease);
      else {
        if (lease !== undefined) room.deadline = lease;
        server.serializeAttachment(room);
        const { invite, deadline } = room;
        server.send(JSON.stringify({ invite, deadline }));
      }
    } else {
      if (guest || (host && host.readyState !== 1)) return deny();
      const available = host ? session(host) : reserved;
      if (!available) return deny();
      room = available;
      if (
        room.invite === null ||
        ticket !== `guest-${room.invite}` ||
        room.deadline <= Date.now()
      )
        return deny();
      this.state.acceptWebSocket(server, ['guest', room.id]);
      if (host) this.join(room, host, server, lease);
      else {
        kv.delete('reservation');
        room.deadline = lease ?? Date.now() + 30 * minute;
        server.serializeAttachment(room);
        const { deadline } = room;
        server.send(JSON.stringify({ waiting: true, deadline, lease }));
      }
    }
    await this.state.storage.setAlarm(room.deadline);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': protocol },
    });
  }

  private join(
    room: Session,
    host: CF.WebSocket,
    guest: CF.WebSocket,
    lease?: number,
  ) {
    room.invite = null;
    room.deadline = lease ?? Date.now() + 30 * minute;
    host.serializeAttachment(room);
    guest.serializeAttachment(room);
    this.state.waitUntil(this.pair(room.id, room.deadline, lease));
  }

  private async pair(id: string, deadline: number, lease?: number) {
    try {
      const ice = await iceServers(this.env);
      for (const peer of this.state.getWebSockets(id))
        peer.send(JSON.stringify({ ice, deadline, lease }));
    } catch {
      this.end(id, 'TURN unavailable');
    }
  }

  webSocketMessage(socket: CF.WebSocket, message: string | ArrayBuffer) {
    const { id, invite, deadline } = session(socket);
    if (message === 'ping' && Date.now() < deadline) {
      socket.send('pong');
      return;
    }
    if (
      invite !== null ||
      Date.now() >= deadline ||
      typeof message !== 'string' ||
      message.length > 32_768
    ) {
      this.end(id, 'Invalid or expired session');
      return;
    }
    // A peer can never forge a control message from the room.
    for (const peer of this.state.getWebSockets(id)) {
      if (peer !== socket && peer.readyState === 1)
        peer.send(JSON.stringify({ signal: message }));
    }
  }

  private end(id: string, reason: string) {
    for (const socket of this.state.getWebSockets(id))
      socket.close(1000, reason);
  }
  webSocketClose(socket: CF.WebSocket) {
    this.end(session(socket).id, 'Session ended');
  }
  webSocketError(socket: CF.WebSocket) {
    this.end(session(socket).id, 'Connection lost');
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
    const { id, deadline } = session(peer);
    if (deadline <= Date.now()) this.end(id, 'Time is up');
    else await storage.setAlarm(deadline);
  }
}
