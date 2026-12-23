"""H.264 encoding, bitrate control and packet pacing for one flight."""

import asyncio
import json
import time
from dataclasses import dataclass
from fractions import Fraction

import av
from aiortc import MediaStreamTrack
from aiortc.rtp import is_rtcp

# Ticks of the RTP video clock in a second.
CLOCK_RATE = 90_000
CLOCK = Fraction(1, CLOCK_RATE)
# As often as the host page draws: `FLIGHT_FPS` in `src/island/shared/flight-protocol`.
FPS = 60
# The bitrate each height of picture may climb to, in bits/s.
CEILINGS = {720: 7_500_000, 1440: 24_000_000}
# asyncio wakes up to a millisecond late, and later while a frame is coming in.
LATENESS = 0.002


@dataclass(frozen=True)
class Picture:
    """A flight's 16:9 picture, as the page sends it: four bytes a pixel, no padding."""

    height: int

    @property
    def width(self):
        return self.height * 16 // 9

    @property
    def size(self):
        return self.width * self.height * 4


class VideoRate:
    """
    The bitrate one receiver can take, in bits/s: `target`, found by climbing
    towards `ceiling` while its reports are clean and backing off when they show
    loss, a growing queue or a guest's own complaint of gaps in playback.
    """

    def __init__(self, ceiling):
        if ceiling <= 0:
            raise ValueError("The bitrate ceiling must be positive")
        self.ceiling = ceiling
        self.floor = min(750_000, ceiling)
        self.target = max(min(3_000_000, ceiling), round(ceiling * 0.4))
        self.last_report = None
        self.base_rtt = None
        self.previous_rtt = None
        self.clean = self.queued = 0
        self.playback_gap = False
        self.reason = "starting"

    def update(self, report):
        """Moves `target` on a receiver report, each consumed at most once."""
        if report is None or report.timestamp == self.last_report:
            return
        self.last_report = report.timestamp
        # aiortc 1.17 reports fractional loss in [0, 1] and RTT in seconds.
        loss = report.fractionLost
        rtt = report.roundTripTime
        high_delay = False
        if rtt is not None and rtt > 0:
            if self.base_rtt is None:
                self.base_rtt = rtt
            # Slowly forget an old route, and tolerate a distant but stable host.
            self.base_rtt = min(rtt, self.base_rtt + 0.002)
            # RTT is smoothed. Once a queue is draining, avoid responding to
            # the same congestion repeatedly while the average catches up.
            high_delay = (
                rtt > self.base_rtt + max(0.06, self.base_rtt * 0.5)
                and self.previous_rtt is not None
                and rtt >= self.previous_rtt - 0.002
            )
            self.previous_rtt = rtt
        self.queued = self.queued + 1 if high_delay else 0
        gap, self.playback_gap = self.playback_gap, False
        if loss >= 0.025 or self.queued >= 2 or gap:
            self.reason = "loss" if loss >= 0.025 else "delay"
            if gap and loss < 0.025:
                self.reason = "playback"
            factor = 0.6 if loss >= 0.08 else 0.8
            self.target = max(self.floor, round(self.target * factor))
            self.clean = self.queued = 0
        elif loss >= 0.01 or high_delay:
            self.reason = "holding"
            self.clean = 0
        else:
            self.clean += 1
            if self.clean >= 3:
                step = max(250_000, round(self.target * 0.2))
                self.target = min(self.ceiling, self.target + step)
                self.clean = 0
            self.reason = "ceiling" if self.target == self.ceiling else "probing"


class VideoPacer:
    """Space RTP packets, keeping at most one frame in aiortc's send loop."""

    def __init__(self, rate, send, rtx_ssrc):
        self.rate = rate
        self.send = send
        self.next_send = 0.0
        self.lock = asyncio.Lock()
        self.repair_id = rtx_ssrc.to_bytes(4, "big")
        self.repairs = asyncio.Queue(maxsize=3)

    async def __call__(self, data):
        if is_rtcp(data):
            return await self.send(data)
        if data[8:12] == self.repair_id:
            # aiortc processes NACKs on the receive loop. Do not block new
            # input and feedback while pacing a burst of old retransmissions.
            if not self.repairs.full():
                self.repairs.put_nowait(data)
            return
        await self.pace(data)

    async def send_repairs(self):
        """Sends the retransmissions `__call__` set aside, for as long as the peer lives."""
        while True:
            await self.pace(await self.repairs.get())

    async def pace(self, data):
        """Sends one packet once the ones before it have had their time on the wire."""
        # Serialize normal packets and retransmissions. Data channel traffic
        # uses SCTP, so neither inputs nor their echoes wait on this lock.
        async with self.lock:
            delay = self.next_send - time.monotonic()
            if delay > 0:
                await asyncio.sleep(delay)
            now = time.monotonic()
            # Waking late is made up for by the next packets, or a high bitrate,
            # whose packets are due several a millisecond, would never be
            # reached. An idle spell is not: it would come out as a burst.
            if now - self.next_send > LATENESS:
                self.next_send = now - LATENESS if delay > 0 else now
            # Leave room for RTP/SRTP overhead and keyframes.
            self.next_send += (len(data) + 40) * 8 / (1.4 * self.rate.target)
            await self.send(data)


def encoder(name, bitrate, picture):
    """
    An H.264 encoder that answers every frame at once: no B-frames, no lookahead,
    a tenth of a second of rate buffer, and a keyframe a second.
    """
    codec = av.CodecContext.create(name, "w")
    codec.width, codec.height = picture.width, picture.height
    codec.pix_fmt = "yuv420p"
    codec.bit_rate = bitrate
    codec.time_base = CLOCK
    codec.framerate = Fraction(FPS)
    codec.gop_size = FPS
    codec.max_b_frames = 0
    if name == "h264_nvenc":
        codec.options = {
            "preset": "p2",
            "tune": "ull",
            "rc": "cbr",
            "profile": "baseline",
            "zerolatency": "1",
            "forced-idr": "1",
            "delay": "0",
            "bufsize": str(bitrate // 10),
        }
    else:
        codec.options = {
            "preset": "ultrafast",
            "tune": "zerolatency",
            "profile": "baseline",
            "maxrate": str(bitrate),
            "bufsize": str(bitrate // 10),
        }
    codec.open()
    return codec


class Flight(MediaStreamTrack):
    """
    The game's canvas as one H.264 track: takes raw frames from the host page,
    keeps the newest, and encodes it with codec `name` at whatever `rate` says.
    """

    kind = "video"

    def __init__(self, name, rate, picture):
        super().__init__()
        self.name = name
        self.rate = rate
        self.picture = picture
        self.applied = rate.target
        self.codec = encoder(name, self.applied, picture)
        self.frames = asyncio.Queue(maxsize=1)
        self.format = None
        self.fps = self.captured = self.encoded = self.size = 0
        self.start_time = time.monotonic()
        self.next_time = self.start_time
        self.refresh_requested = False
        self.last_keyframe = None
        self.refreshes = 0
        self.state = None

    def request_keyframe(self):
        """Makes a coming frame independent of the ones before it."""
        # aiortc's built-in PLI/FIR handler only forces keyframes for raw
        # VideoFrames. We supply pre-encoded packets, so handle it upstream.
        self.refresh_requested = True

    async def read_canvas(self, browser):
        """
        Takes what the page sends once started: frames, each acknowledged so the
        page never has more than two on the way, their pixel layout, the frame
        rate it draws at and the state its guests show.
        """
        async for message in browser:
            if isinstance(message, bytes):
                if len(message) != self.picture.size or not self.format:
                    raise ValueError("Invalid game frame")
                if self.frames.full():
                    self.frames.get_nowait()
                self.frames.put_nowait(message)
                self.captured += 1
                await browser.send("ack")
            elif message in ("rgba", "bgra"):
                self.format = message
            elif message.startswith("state "):
                self.state = message[6:]
            elif message.isdecimal():
                self.fps = int(message)

    def compress(self, data, timestamp, target, refresh=False):
        """The packets for one raw frame. Slow enough to belong in a thread."""
        # Reopen at a frame boundary so both backends apply the new VBV
        # settings and emit an independently decodable frame at the switch.
        if self.applied != target:
            self.codec = encoder(self.name, target, self.picture)
            self.applied = target
        frame = av.VideoFrame(self.picture.width, self.picture.height, self.format)
        frame.planes[0].update(data)
        frame = frame.reformat(format="yuv420p")
        frame.pts = timestamp
        frame.time_base = CLOCK
        if refresh:
            frame.pict_type = av.video.frame.PictureType.I
        return self.codec.encode(frame)

    async def recv(self):
        """The next encoded frame, `FPS` of them a second at most."""
        while True:
            await asyncio.sleep(max(0, self.next_time - time.monotonic()))
            data = await self.frames.get()
            now = time.monotonic()
            self.next_time = max(now, self.next_time + 1 / FPS)
            # Coalesce repeated PLIs while a recovery frame is in flight.
            refresh = self.refresh_requested and (
                self.last_keyframe is None or now - self.last_keyframe >= 0.25
            )
            if refresh:
                self.refresh_requested = False
            packets = await asyncio.to_thread(
                self.compress,
                data,
                int((now - self.start_time) * CLOCK_RATE),
                self.rate.target,
                refresh,
            )
            if packets:
                (packet,) = packets
                if packet.is_keyframe:
                    self.last_keyframe = now
                    if refresh:
                        self.refreshes += 1
                self.size += packet.size
                self.encoded += 1
                return packet

    async def report(self, channel, sender, rate):
        """
        Once a second, feeds a guest's receiver report to its `rate`, and tells
        the guest how the host is doing and what its page last showed.
        """
        last = time.monotonic()
        sent = 0
        captured, encoded, size = self.captured, self.encoded, self.size
        while True:
            await asyncio.sleep(1)
            reports = await sender.getStats()
            remote = next(
                (s for s in reports.values() if s.type == "remote-inbound-rtp"), None
            )
            rate.update(remote)
            outbound = next(s for s in reports.values() if s.type == "outbound-rtp")
            now = time.monotonic()
            dt = now - last
            stats = {
                "fps": self.fps,
                "capture": round((self.captured - captured) / dt),
                "encoded": round((self.encoded - encoded) / dt),
                "encoder": self.name,
                "sent": round((outbound.framesSent - sent) / dt),
                "refreshes": self.refreshes,
                "targetMbps": round(self.rate.target / 1e6, 2),
                "limit": rate.reason,
                "mbps": round((self.size - size) * 8 / dt / 1e6, 2),
            }
            sent = outbound.framesSent
            captured, encoded, size = self.captured, self.encoded, self.size
            last = now
            if channel.readyState == "open":
                channel.send(json.dumps(stats))
                if self.state:
                    channel.send(self.state)


class Viewer(MediaStreamTrack):
    """
    One guest's share of a `Flight`, and the bitrate that guest can take. A guest
    who falls behind loses what was queued and picks up at the next keyframe.
    """

    kind = "video"

    def __init__(self, source):
        super().__init__()
        self.source = source
        self.rate = VideoRate(source.rate.ceiling)
        # A tenth of a second, which the pacer needs to get a keyframe out.
        self.packets = asyncio.Queue(maxsize=FPS // 10)
        self.waiting = True

    def offer(self, packet):
        """Queues a frame, unless it needs one this guest never got."""
        if self.packets.full():
            while not self.packets.empty():
                self.packets.get_nowait()
            self.waiting = True
        if self.waiting and not packet.is_keyframe:
            self.source.request_keyframe()
            return
        self.waiting = False
        self.packets.put_nowait(packet)

    async def recv(self):
        return await self.packets.get()


class Broadcast:
    """One encoder, with independent RTP pacing and repair history per receiver."""

    def __init__(self, source):
        self.source = source
        self.viewers = set()
        self.active = asyncio.Event()

    def add(self, viewer):
        self.viewers.add(viewer)
        self.source.request_keyframe()
        self.active.set()

    def remove(self, viewer):
        self.viewers.discard(viewer)
        if not self.viewers:
            self.active.clear()

    async def run(self):
        """Encodes for as long as anyone is watching, and rests otherwise."""
        while True:
            await self.active.wait()
            if not self.viewers:
                continue
            # Encode at a rate every connected receiver can sustain.
            self.source.rate.target = min(v.rate.target for v in self.viewers)
            packet = await self.source.recv()
            for viewer in self.viewers:
                viewer.offer(packet)


def configure_sender(sender, flight):
    """
    Puts a `VideoPacer` between one peer's sender and its transport, and answers
    the pacer. aiortc 1.17.2 has no public hook for that, nor for a keyframe
    request reaching a track that is already encoded, so both are swapped in.
    """
    transport = sender.transport
    sender._send_keyframe = flight.request_keyframe
    pacer = VideoPacer(flight.rate, transport._send_rtp, sender._rtx_ssrc)
    transport._send_rtp = pacer
    return pacer
