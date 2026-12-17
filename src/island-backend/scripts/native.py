# /// script
# requires-python = ">=3.11"
# dependencies = ["aiortc==1.17.2", "av==19.1.0", "websockets==16.1.1"]
# ///
"""Optional loopback renderer and native H.264 sender. One guest per invite."""

import argparse
import asyncio
import json
import os
import secrets
import time
from fractions import Fraction
from pathlib import Path
from urllib.parse import urlsplit

import av
from aiortc import (
    MediaStreamTrack,
    RTCConfiguration,
    RTCIceServer,
    RTCPeerConnection,
    RTCRtpSender,
    RTCSessionDescription,
)
from aiortc.codecs import h264
from aiortc.rtp import is_rtcp
from aiortc.sdp import candidate_from_sdp
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

LOCAL = "http://127.0.0.1:9710"
DEMO = "http://127.0.0.1:8787"
OUT = Path(__file__).parent / "out"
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

    async def report(self, channel, sender):
        last = time.monotonic()
        sent = 0
        while True:
            await asyncio.sleep(1)
            reports = await sender.getStats()
            remote = next(
                (s for s in reports.values() if s.type == "remote-inbound-rtp"), None
            )
            self.rate.update(remote)
            outbound = next(s for s in reports.values() if s.type == "outbound-rtp")
            now = time.monotonic()
            dt = now - last
            stats = {
                "fps": self.fps,
                "capture": round(self.captured / dt),
                "encoded": round(self.encoded / dt),
                "encoder": self.name,
                "sent": round((outbound.framesSent - sent) / dt),
                "refreshes": self.refreshes,
                "targetMbps": round(self.rate.target / 1e6, 2),
                "limit": self.rate.reason,
                "mbps": round(self.size * 8 / dt / 1e6, 2),
            }
            sent = outbound.framesSent
            self.captured = self.encoded = self.size = 0
            last = now
            if channel.readyState == "open":
                channel.send(json.dumps(stats))
                print(stats, flush=True)


def configure_sender(sender, flight):
    # aiortc 1.17.2 has no public packet scheduling hook. This
    # transport belongs to this one video-only peer, never global.
    transport = sender.transport
    sender._send_keyframe = flight.request_keyframe
    pacer = VideoPacer(flight.rate, transport._send_rtp, sender._rtx_ssrc)
    transport._send_rtp = pacer
    return pacer


async def open_flight(peer, room, browser, args, tasks):
    flight = Flight(args.codec, VideoRate(args.bitrate))
    video = peer.addTransceiver(flight, direction="sendonly")
    pacer = configure_sender(video.sender, flight)
    tasks.append(asyncio.create_task(pacer.send_repairs()))
    video.setCodecPreferences(
        [
            c
            for c in RTCRtpSender.getCapabilities("video").codecs
            if c.mimeType in ("video/H264", "video/rtx")
        ]
    )
    channel = peer.createDataChannel("flight", ordered=True, maxRetransmits=0)
    inputs = asyncio.Queue(maxsize=8)

    @channel.on("message")
    def handle(message):
        if not isinstance(message, str) or len(message) > 512:
            return
        try:
            packet = json.loads(message)
        except ValueError:
            return
        if type(packet) in (float, int):
            channel.send(message)
        elif packet == {"playback": "slow"}:
            flight.rate.playback_gap = True
        elif isinstance(packet, dict) and not inputs.full():
            inputs.put_nowait(message)

    @peer.on("connectionstatechange")
    async def changed():
        if peer.connectionState == "failed":
            await browser.close()

    async def steer():
        while True:
            await browser.send("input " + await inputs.get())

    await browser.send("start")
    tasks.extend(
        asyncio.create_task(coro)
        for coro in (
            steer(),
            flight.read_canvas(browser),
            flight.report(channel, video.sender),
        )
    )
    await peer.setLocalDescription(await peer.createOffer())
    await room.send(json.dumps({"type": "offer", "sdp": peer.localDescription.sdp}))
    return channel


async def keep_connected(channel, deadline):
    """Only an already authenticated WebRTC flight can outlive signaling."""
    if not channel or channel.readyState != "open":
        return
    remaining = deadline / 1000 - time.time()
    if remaining <= 0:
        return
    closed = asyncio.Event()
    channel.once("close", closed.set)
    try:
        await asyncio.wait_for(closed.wait(), remaining)
    except TimeoutError:
        pass
    finally:
        channel.remove_listener("close", closed.set)


async def signaling(room, browser, args):
    peer = None
    channel = None
    deadline = 0
    tasks = []
    try:
        messages = aiter(room)
        while True:
            try:
                text = await anext(messages)
            except (StopAsyncIteration, ConnectionClosed):
                await keep_connected(channel, deadline)
                break
            if text == "pong":
                continue
            data = json.loads(text)
            if "invite" in data:
                await browser.send(f"invite {args.origin}/#{data['invite']}")
            elif "ice" in data and peer is None:
                ice = (
                    []
                    if args.origin == DEMO
                    else [RTCIceServer(**entry) for entry in data["ice"]]
                )
                peer = RTCPeerConnection(RTCConfiguration(iceServers=ice))
                deadline = data["deadline"]
                channel = await open_flight(peer, room, browser, args, tasks)
            elif "signal" in data and peer:
                signal = json.loads(data["signal"])
                if signal.get("type") == "answer":
                    await peer.setRemoteDescription(RTCSessionDescription(**signal))
                elif signal.get("candidate"):
                    candidate = candidate_from_sdp(
                        signal["candidate"].removeprefix("candidate:")
                    )
                    candidate.sdpMid = signal["sdpMid"]
                    candidate.sdpMLineIndex = signal["sdpMLineIndex"]
                    await peer.addIceCandidate(candidate)
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        if peer:
            await peer.close()


async def run(args):
    origin = urlsplit(args.origin)
    if args.origin != DEMO and (
        origin.scheme != "https"
        or not origin.hostname
        or args.origin != "https://" + origin.netloc
    ):
        raise ValueError("Expected the HTTPS Worker origin")
    key = "local" if args.origin == DEMO else os.environ["HOST_KEY"]
    token = secrets.token_hex(32)
    assets = {
        "/host": "host.html",
        "/host.js": "host.js",
        "/island.css": "island.css",
        "/tile-worker.js": "tile-worker.js",
        "/climate-worker.js": "climate-worker.js",
    }

    def request(ws, req):
        if req.headers.get("Host") != "127.0.0.1:9710":
            return ws.respond(403, "Forbidden")
        if req.path == "/frames":
            offered = req.headers.get("Sec-WebSocket-Protocol", "").split(",")
            if len(offered) == 2 and secrets.compare_digest(offered[1].strip(), token):
                return None
            return ws.respond(403, "Forbidden")
        if req.path not in assets:
            return ws.respond(404, "Missing")
        file = OUT / assets[req.path]
        response = ws.respond(200, file.read_text())
        del response.headers["Content-Type"]
        response.headers["Content-Type"] = {
            ".js": "text/javascript",
            ".css": "text/css",
            ".html": "text/html; charset=utf-8",
        }[file.suffix]
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    async def host(browser):
        try:
            async with connect(
                args.origin.replace("http", "ws", 1) + "/signal",
                origin=args.origin,
                subprotocols=["island-v1", "host-" + key],
                proxy=None,
            ) as room:
                session = asyncio.create_task(signaling(room, browser, args))
                closed = asyncio.create_task(browser.wait_closed())
                try:
                    done, _ = await asyncio.wait(
                        [session, closed], return_when=asyncio.FIRST_COMPLETED
                    )
                    if session in done:
                        await session
                finally:
                    closed.cancel()
                    session.cancel()
                    await asyncio.gather(session, closed, return_exceptions=True)
        except ConnectionClosed:
            pass

    # Fail before an invite is issued if the requested hardware isn't present.
    encoder(args.codec, VideoRate(args.bitrate).target)
    async with serve(
        host,
        "127.0.0.1",
        9710,
        origins=[LOCAL],
        compression=None,
        process_request=request,
        subprotocols=["island-frames"],
        max_size=FRAME_SIZE,
        max_queue=2,
    ) as server:
        print(f"Open privately on the renderer {LOCAL}/host#{token}", flush=True)
        await server.serve_forever()


if __name__ == "__main__":
    # This dedicated process sends only H.264. Leave room below a 1280-byte
    # path MTU for IPv6, UDP, SRTP, RTP extensions and retransmission headers.
    h264.PACKET_MAX = 1100
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin", help="Worker origin with no trailing slash")
    parser.add_argument(
        "--codec", choices=["h264_nvenc", "libx264"], default="h264_nvenc"
    )
    parser.add_argument(
        "--bitrate", type=int, default=5_000_000, help="Video bitrate ceiling in bits/s"
    )
    asyncio.run(run(parser.parse_args()))
