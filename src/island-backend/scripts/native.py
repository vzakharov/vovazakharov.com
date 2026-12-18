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
from copy import copy
from pathlib import Path
from urllib.parse import urlsplit

import av
from aiortc import (
    RTCConfiguration,
    RTCIceServer,
    RTCPeerConnection,
    RTCRtpSender,
    RTCSessionDescription,
)
from aiortc.codecs import h264
from aiortc.sdp import candidate_from_sdp
from sender import FRAME_SIZE, HEIGHT, WIDTH, Flight, VideoRate, configure_sender
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

LOCAL = "http://127.0.0.1:9710"
DEMO = "http://127.0.0.1:8787"
OUT = Path(__file__).parent / "out"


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


def check_frame(name, bitrate, layout, pixels):
    """Test the actual stream settings and a fresh decoder before inviting anyone."""
    flight = Flight(name, VideoRate(bitrate))
    flight.format = layout
    decoder = av.CodecContext.create("h264", "r")
    for step in range(8):
        for packet in flight.compress(pixels, step * 3000, flight.applied):
            for frame in decoder.decode(av.Packet(bytes(packet))):
                if (frame.width, frame.height) != (WIDTH, HEIGHT):
                    raise ValueError("Wrong video dimensions")
                luma = bytes(frame.planes[0])[::257]
                if max(luma) > 24 and max(luma) - min(luma) > 4:
                    return
    raise ValueError("No visible H.264 frame")


def select_codec(requested, bitrate, layout, pixels):
    if requested == "auto":
        try:
            check_frame("h264_nvenc", bitrate, layout, pixels)
            return "h264_nvenc"
        except (av.error.FFmpegError, OSError, ValueError):
            print("NVENC probe failed, checking libx264", flush=True)
        requested = "libx264"
    check_frame(requested, bitrate, layout, pixels)
    return requested


async def wait_for_scene(browser):
    """Report only fixed stages, never private browser errors or the host URL."""
    print("Checking WebGPU adapter", flush=True)
    if await browser.recv() != "scene":
        raise ValueError("Missing WebGPU adapter confirmation")
    print("Starting Real scene", flush=True)
    if await browser.recv() != "ready":
        raise ValueError("Missing Real scene confirmation")


async def preflight(browser, args):
    await browser.send("probe")
    layout = await browser.recv()
    if layout not in ("rgba", "bgra"):
        raise ValueError("Invalid pixel layout")
    for _ in range(90):
        pixels = await browser.recv()
        if not isinstance(pixels, bytes) or len(pixels) != FRAME_SIZE:
            raise ValueError("Invalid probe frame")
        # Sample RGB, never alpha. The first few frames can be blank.
        channels = (pixels[c::1028] for c in range(3))
        if any(max(c) > 12 and max(c) - min(c) > 4 for c in channels):
            break
        await browser.send("ack")
    else:
        raise ValueError("Only blank frames")
    await browser.send("pause")
    # At most one other readback could have been in flight.
    reply = await browser.recv()
    if isinstance(reply, bytes):
        reply = await browser.recv()
    if reply != "paused":
        raise ValueError("Renderer did not pause")
    return await asyncio.to_thread(
        select_codec, args.codec, args.bitrate, layout, pixels
    )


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
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; connect-src 'self' ws://127.0.0.1:9710/frames; "
            "worker-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"
        )
        return response

    async def host(browser):
        try:
            try:
                await asyncio.wait_for(wait_for_scene(browser), 85)
                print("Checking video frame", flush=True)
                active = copy(args)
                active.codec = await asyncio.wait_for(preflight(browser, args), 30)
            except (
                ConnectionClosed,
                TimeoutError,
                ValueError,
                av.error.FFmpegError,
                OSError,
            ):
                print("Startup failed", flush=True)
                return
            print(f"Video ready: {active.codec}", flush=True)
            async with connect(
                args.origin.replace("http", "ws", 1) + "/signal",
                origin=args.origin,
                subprotocols=["island-v1", "host-" + key],
                proxy=None,
            ) as room:
                session = asyncio.create_task(signaling(room, browser, active))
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
        "--codec", choices=["auto", "h264_nvenc", "libx264"], default="auto"
    )
    parser.add_argument(
        "--bitrate", type=int, default=5_000_000, help="Video bitrate ceiling in bits/s"
    )
    asyncio.run(run(parser.parse_args()))
