"""H.264 encoding, bitrate control and packet pacing for one flight."""

import asyncio
import json
import time
from fractions import Fraction

import av
from aiortc import MediaStreamTrack
from aiortc.rtp import is_rtcp

CLOCK = Fraction(1, 90000)
WIDTH, HEIGHT = 1280, 720
FRAME_SIZE = WIDTH * HEIGHT * 4


class VideoRate:
    """Per-flight rate in bits/s. Consume each RTCP receiver report at most once."""

    def __init__(self, ceiling):
        if ceiling <= 0:
            raise ValueError("The bitrate ceiling must be positive")
        self.ceiling = ceiling
        self.floor = min(750_000, ceiling)
        self.target = min(3_000_000, ceiling)
        self.last_report = None
        self.base_rtt = None
        self.previous_rtt = None
        self.clean = self.queued = 0
        self.playback_gap = False
        self.reason = "starting"

    def update(self, report):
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
        while True:
            await self.pace(await self.repairs.get())

    async def pace(self, data):
        # Serialize normal packets and retransmissions. Data channel traffic
        # uses SCTP, so neither inputs nor their echoes wait on this lock.
        async with self.lock:
            delay = self.next_send - time.monotonic()
            if delay > 0:
                await asyncio.sleep(delay)
            now = time.monotonic()
            # Leave room for RTP/SRTP overhead and keyframes. Carry at most
            # 1 ms of scheduler lateness, never a burst of unused idle credit.
            spacing = (len(data) + 40) * 8 / (1.4 * self.rate.target)
            credit = min(0.001, spacing / 2) if delay > 0 else 0
            self.next_send = max(self.next_send, now - credit) + spacing
            await self.send(data)


def encoder(name, bitrate):
    codec = av.CodecContext.create(name, "w")
    codec.width, codec.height = WIDTH, HEIGHT
    codec.pix_fmt = "yuv420p"
    codec.bit_rate = bitrate
    codec.time_base = CLOCK
    codec.framerate = Fraction(30)
    codec.gop_size = 30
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
    kind = "video"

    def __init__(self, name, rate):
        super().__init__()
        self.name = name
        self.rate = rate
        self.applied = rate.target
        self.codec = encoder(name, self.applied)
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
        # aiortc's built-in PLI/FIR handler only forces keyframes for raw
        # VideoFrames. We supply pre-encoded packets, so handle it upstream.
        self.refresh_requested = True

    async def read_canvas(self, browser):
        async for message in browser:
            if isinstance(message, bytes):
                if len(message) != FRAME_SIZE or not self.format:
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
        # Reopen at a frame boundary so both backends apply the new VBV
        # settings and emit an independently decodable frame at the switch.
        if self.applied != target:
            self.codec = encoder(self.name, target)
            self.applied = target
        frame = av.VideoFrame(WIDTH, HEIGHT, self.format)
        frame.planes[0].update(data)
        frame = frame.reformat(format="yuv420p")
        frame.pts = timestamp
        frame.time_base = CLOCK
        if refresh:
            frame.pict_type = av.video.frame.PictureType.I
        return self.codec.encode(frame)

    async def recv(self):
        while True:
            await asyncio.sleep(max(0, self.next_time - time.monotonic()))
            data = await self.frames.get()
            now = time.monotonic()
            self.next_time = max(now, self.next_time + 1 / 30)
            # Coalesce repeated PLIs while a recovery frame is in flight.
            refresh = self.refresh_requested and (
                self.last_keyframe is None or now - self.last_keyframe >= 0.25
            )
            if refresh:
                self.refresh_requested = False
            packets = await asyncio.to_thread(
                self.compress,
                data,
                int((now - self.start_time) * 90000),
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
    """One bounded packet queue per viewer. A gap requires an independent frame."""

    kind = "video"

    def __init__(self, source):
        super().__init__()
        self.source = source
        self.rate = VideoRate(source.rate.ceiling)
        self.packets = asyncio.Queue(maxsize=3)
        self.waiting = True

    def offer(self, packet):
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
    # aiortc 1.17.2 has no public packet scheduling hook. This
    # transport belongs to this one video-only peer, never global.
    transport = sender.transport
    sender._send_keyframe = flight.request_keyframe
    pacer = VideoPacer(flight.rate, transport._send_rtp, sender._rtx_ssrc)
    transport._send_rtp = pacer
    return pacer
