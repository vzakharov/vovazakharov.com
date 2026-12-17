import { z } from 'zod';

const welcome = z.union([
  z.object({
    waiting: z.literal(true),
    deadline: z.number(),
    lease: z.number().optional(),
  }),
  z.object({ invite: z.string().uuid(), deadline: z.number() }),
  z.object({
    ice: z.array(
      z.object({
        urls: z.union([z.string(), z.array(z.string())]),
        username: z.string().optional(),
        credential: z.string().optional(),
      }),
    ),
    deadline: z.number(),
    lease: z.number().optional(),
  }),
  z.object({ signal: z.string() }),
]);
const description = z.object({
  type: z.enum(['offer', 'answer']),
  sdp: z.string(),
});
const candidate = z.object({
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
  controls: (channel: RTCDataChannel, peer: RTCPeerConnection) => void;
  video?: (video: MediaStream) => void;
  ended: (reason: string) => void;
};

export function element(id: string) {
  const found = document.querySelector<HTMLElement>(`#${id}`);
  if (!found) throw new Error(`Missing element ${id}`);
  return found;
}

export function takeKey() {
  const code = location.hash.slice(1);
  history.replaceState(null, '', location.pathname);
  return code;
}

/** One camera stream and one channel carrying camera intents and telemetry. */
export function connect(key: string, events: Events) {
  const url = new URL('/signal', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url, [
    'island-v1',
    (events.capture ? 'host-' : 'guest-') + key,
  ]);
  let peer: RTCPeerConnection | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Signaling otherwise sits idle while an invite is waiting, and again
  // after ICE completes. An idle proxy timeout would end either session.
  const heartbeat = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send('ping');
  }, 25_000);
  let done = false;
  const end = (message = 'Session ended') => {
    if (done) return;
    done = true;
    clearInterval(heartbeat);
    clearTimeout(timer);
    peer?.close();
    socket.close();
    events.ended(message);
  };
  const failed = (cause?: unknown) => {
    const reason =
      cause instanceof Error
        ? cause.name
        : (peer?.iceConnectionState ?? 'signaling');
    end(`Could not connect (${reason}). Ask the host for a new link.`);
  };
  const send = (data: unknown) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
  };
  timer = setTimeout(failed, 15_000);
  let deadline = 0;
  let connected = false;
  const watch = (channel: RTCDataChannel) => {
    channel.addEventListener('open', () => {
      connected = true;
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          end('Time is up');
        },
        Math.max(0, deadline - Date.now()),
      );
      if (peer && !done) events.controls(channel, peer);
    });
    channel.addEventListener('close', () => {
      end();
    });
  };
  const handle = async (data: string) => {
    if (done) return;
    const msg = welcome.parse(JSON.parse(data));
    if ('lease' in msg && msg.lease !== undefined) events.lease?.(msg.lease);
    if ('waiting' in msg) {
      clearTimeout(timer);
      events.waiting?.();
      timer = setTimeout(
        () => {
          end('The renderer did not join in time. Ask for a new invite.');
        },
        Math.max(0, msg.deadline - Date.now()),
      );
      return;
    }
    if ('invite' in msg) {
      clearTimeout(timer);
      events.invite?.(msg.invite);
      return;
    }
    if ('ice' in msg) {
      deadline = msg.deadline;
      events.joined();
      clearTimeout(timer);
      timer = setTimeout(failed, 25_000);
      const loopback = location.hostname === '127.0.0.1';
      const pc = new RTCPeerConnection({ iceServers: loopback ? [] : msg.ice });
      peer = pc;
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') failed();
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
          send(local);
        }
        send(ice);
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
          pc.createDataChannel('flight', { ordered: true, maxRetransmits: 0 }),
        );
        await pc.setLocalDescription(await pc.createOffer());
        send(pc.localDescription);
      } else {
        pc.ondatachannel = (event) => {
          watch(event.channel);
        };
        pc.ontrack = (event) => {
          events.video?.(new MediaStream([event.track]));
        };
      }
      return;
    }
    if (!peer) throw new Error('Missing peer');
    const signal: unknown = JSON.parse(msg.signal);
    const sdp = description.safeParse(signal);
    if (sdp.success) {
      if (sdp.data.type !== (events.capture ? 'answer' : 'offer'))
        throw new Error('Unexpected description');
      await peer.setRemoteDescription(sdp.data);
      if (!events.capture) {
        await peer.setLocalDescription(await peer.createAnswer());
        send(peer.localDescription);
      }
    } else {
      const incoming = candidate.parse(signal);
      await peer.addIceCandidate(incoming);
    }
  };
  // Process ICE candidates only after the preceding offer or answer was applied.
  let pending = Promise.resolve();
  socket.addEventListener('message', (event: MessageEvent<string>) => {
    if (event.data === 'pong') return;
    pending = pending.then(async () => handle(event.data)).catch(failed);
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
        event.reason === 'Connection lost')
    )
      return;
    end(
      event.reason ||
        (connected
          ? 'Connection closed'
          : events.capture
            ? 'Host unavailable. End any other flight and try again.'
            : 'Invite unavailable or already used'),
    );
  });
  globalThis.addEventListener(
    'pagehide',
    () => {
      end();
    },
    { once: true },
  );
  return end;
}
