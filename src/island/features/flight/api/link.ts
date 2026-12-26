import { z } from 'zod';

import {
  FLIGHT_SIGNAL,
  iceServersSchema,
} from '@/island/shared/flight-protocol';

const welcomeSchema = z.union([
  z.object({
    waiting: z.literal(true),
    deadline: z.number(),
    lease: z.number().optional(),
  }),
  z.object({ invite: z.string().uuid(), deadline: z.number() }),
  z.object({
    peer: z.uuid().optional(),
    ice: iceServersSchema,
    deadline: z.number(),
    lease: z.number().optional(),
  }),
  z.object({ peer: z.uuid().optional(), signal: z.string() }),
  z.object({ peer: z.uuid(), left: z.literal(true) }),
  z.object({ peer: z.uuid(), offline: z.literal(true) }),
]);
const descriptionSchema = z.object({
  type: z.enum(['offer', 'answer']),
  sdp: z.string(),
});
const candidateSchema = z.object({
  candidate: z.string(),
  sdpMid: z.string().nullable(),
  sdpMLineIndex: z.number().nullable(),
});

type Events = {
  waiting?: () => void;
  lease?: (until: number) => void;
  invite?: (code: string) => void;
  capture?: () => MediaStream;
  joined: () => void;
  controls: (
    channel: RTCDataChannel,
    peer: RTCPeerConnection,
    id: string,
  ) => void;
  departed?: (id: string) => void;
  video?: (video: MediaStream) => void;
  ended: (reason: string) => void;
};

/**
 * Joins the room `key` opens, as its host where `events` can `capture` and as a
 * guest otherwise, and keeps the WebRTC connections that follow. A host
 * negotiates with every guest over the one socket, a guest has one peer. Answers
 * a function that leaves; `ended` is told once, whoever ended it.
 */
export function connect(key: string, events: Events) {
  const url = new URL(FLIGHT_SIGNAL.path, location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url, [
    FLIGHT_SIGNAL.protocol,
    (events.capture ? 'host-' : 'guest-') + key,
  ]);
  const peers = new Map<string, RTCPeerConnection>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  function hide() {
    end();
  }
  function clearNegotiationTimer(id: string) {
    clearTimeout(timers.get(id));
    timers.delete(id);
  }
  /** Drops one peer, telling the page they have gone. */
  function remove(id: string) {
    const pc = peers.get(id);
    if (!pc) return;
    peers.delete(id);
    clearNegotiationTimer(id);
    pc.close();
    events.departed?.(id);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Signaling otherwise sits idle while an invite is waiting, and again
  // after ICE completes. An idle proxy timeout would end either session.
  const heartbeat = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send('ping');
  }, 25_000);
  let done = false;
  function end(message = 'Session ended') {
    if (done) return;
    done = true;
    clearInterval(heartbeat);
    clearTimeout(timer);
    globalThis.removeEventListener('pagehide', hide);
    for (const id of peers.keys()) remove(id);
    socket.close(FLIGHT_SIGNAL.leave);
    events.ended(message);
  }
  const send = (data: unknown, id?: string) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    const signal = JSON.stringify(data);
    socket.send(
      events.capture && id !== undefined
        ? JSON.stringify({ peer: id, signal })
        : signal,
    );
  };
  /** A host loses the one guest `id`; for a guest it is the end. */
  const failed = (id: string, cause?: unknown) => {
    if (done) return;
    if (events.capture && id) {
      remove(id);
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ peer: id, left: true }));
      return;
    }
    const reason =
      cause instanceof Error
        ? cause.name
        : (peers.get(id)?.iceConnectionState ?? 'signaling');
    end(`Could not connect (${reason}).`);
  };
  timer = setTimeout(() => {
    failed('');
  }, 15_000);
  let deadline = 0;
  /** Ends the whole session at `until`, in place of any cutoff set before. */
  function setDeadline(until: number, reason = 'Time is up') {
    clearTimeout(timer);
    deadline = until;
    timer = setTimeout(
      () => {
        end(reason);
      },
      Math.max(0, until - Date.now()),
    );
  }
  let connected = false;
  const watch = (
    id: string,
    pc: RTCPeerConnection,
    channel: RTCDataChannel,
  ) => {
    channel.addEventListener('open', () => {
      if (done || peers.get(id) !== pc) return;
      connected = true;
      clearNegotiationTimer(id);
      events.controls(channel, pc, id);
    });
    channel.addEventListener('close', () => {
      if (peers.get(id) !== pc) return;
      if (events.capture) failed(id);
      else end('Connection closed');
    });
  };
  type Message = z.infer<typeof welcomeSchema>;
  const handle = async (id: string, msg: Message) => {
    if (done) return;
    if ('offline' in msg) {
      // An open WebRTC channel can keep flying without signaling.
      if (timers.has(id)) remove(id);
      return;
    }
    if ('left' in msg) {
      remove(id);
      return;
    }
    if ('lease' in msg && msg.lease !== undefined) events.lease?.(msg.lease);
    if ('waiting' in msg) {
      setDeadline(msg.deadline, 'The renderer did not join in time.');
      events.waiting?.();
      return;
    }
    if ('invite' in msg) {
      setDeadline(msg.deadline);
      events.invite?.(msg.invite);
      return;
    }
    if ('ice' in msg) {
      events.joined();
      if (!events.capture) setDeadline(msg.deadline);
      timers.set(
        id,
        setTimeout(() => {
          failed(id);
        }, 25_000),
      );
      const loopback = location.hostname === '127.0.0.1';
      const pc = new RTCPeerConnection({ iceServers: loopback ? [] : msg.ice });
      peers.set(id, pc);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') failed(id);
      };
      pc.onicecandidate = ({ candidate: ice }) => {
        if (!ice) return;
        // A loopback-only demo has both browsers on this machine. Some VPNs
        // advertise an interface that cannot route UDP back to itself.
        if (
          loopback &&
          ice.type === 'host' &&
          ice.address !== null &&
          ice.address !== '' &&
          ice.protocol === 'udp'
        ) {
          const local = ice.toJSON();
          local.candidate = ice.candidate.replace(ice.address, '127.0.0.1');
          send(local, id);
        }
        send(ice, id);
      };
      if (events.capture) {
        const stream = events.capture();
        const [track] = stream.getVideoTracks();
        if (!track) throw new Error('Missing canvas video track');
        const video = pc.addTransceiver(track, {
          direction: 'sendonly',
          streams: [stream],
        });
        // Prefer H.264 on hosts with hardware support, keeping fallbacks.
        const codecs = RTCRtpReceiver.getCapabilities('video')?.codecs;
        if (codecs && typeof video.setCodecPreferences === 'function') {
          const priority = (codec: RTCRtpCodec) =>
            Number(codec.mimeType === 'video/H264');
          video.setCodecPreferences(
            codecs.toSorted((a, b) => priority(b) - priority(a)),
          );
        }
        const params = video.sender.getParameters();
        params.degradationPreference = 'maintain-framerate';
        for (const encoding of params.encodings)
          encoding.maxBitrate = 12_000_000;
        await video.sender.setParameters(params).catch(() => {
          /* Some browsers only support their default adaptation policy. */
        });
        watch(
          id,
          pc,
          pc.createDataChannel('flight', { ordered: true, maxRetransmits: 0 }),
        );
        await pc.setLocalDescription(await pc.createOffer());
        send(pc.localDescription, id);
      } else {
        pc.ondatachannel = (event) => {
          watch(id, pc, event.channel);
        };
        pc.ontrack = (event) => {
          events.video?.(new MediaStream([event.track]));
        };
      }
      return;
    }
    const peer = peers.get(id);
    if (!peer) return;
    const signal: unknown = JSON.parse(msg.signal);
    const sdp = descriptionSchema.safeParse(signal);
    if (sdp.success) {
      if (sdp.data.type !== (events.capture ? 'answer' : 'offer'))
        throw new Error('Unexpected description');
      await peer.setRemoteDescription(sdp.data);
      if (!events.capture) {
        await peer.setLocalDescription(await peer.createAnswer());
        send(peer.localDescription, id);
      }
    } else {
      const incoming = candidateSchema.parse(signal);
      await peer.addIceCandidate(incoming);
    }
  };
  // Apply descriptions before candidates, independently for each guest.
  const pending = new Map<string, Promise<void>>();
  socket.addEventListener('message', (event: MessageEvent<string>) => {
    if (event.data === 'pong' || done) return;
    let msg: Message;
    try {
      msg = welcomeSchema.parse(JSON.parse(event.data));
    } catch {
      end('Invalid signaling message');
      return;
    }
    const id = 'peer' in msg ? (msg.peer ?? '') : '';
    const queue = (pending.get(id) ?? Promise.resolve())
      .then(async () => handle(id, msg))
      .catch((error: unknown) => {
        failed(id, error);
      })
      .finally(() => {
        if (pending.get(id) === queue) pending.delete(id);
      });
    pending.set(id, queue);
  });
  socket.addEventListener('close', (event) => {
    // A signaling proxy may disappear mid-flight. The authenticated data
    // channel, pagehide and the original deadline still end the session.
    clearInterval(heartbeat);
    if (
      connected &&
      !done &&
      Date.now() < deadline &&
      (event.reason === '' ||
        event.reason === 'Session ended' ||
        event.reason === FLIGHT_SIGNAL.lost)
    )
      return;
    end(
      event.reason ||
        (connected
          ? 'Connection closed'
          : events.capture
            ? 'Host unavailable. End any other flight and try again.'
            : 'Flight unavailable. Check the link or retry.'),
    );
  });
  globalThis.addEventListener('pagehide', hide, { once: true });
  return end;
}
