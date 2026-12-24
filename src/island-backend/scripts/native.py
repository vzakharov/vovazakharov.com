# /// script
# requires-python = ">=3.11"
# dependencies = ["aiortc==1.17.2", "av==19.1.0", "websockets==16.1.1"]
# ///
"""Optional loopback renderer and native H.264 sender. One shared flight per lease."""

import argparse
import asyncio
import os
import secrets
from copy import copy
from pathlib import Path
from urllib.parse import urlsplit

import av
from aiortc import rtcrtpsender
from aiortc.codecs import h264
from peers import DEMO, run_room
from sender import CEILINGS, CLOCK_RATE, FPS, Flight, Picture, VideoRate
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

LOCAL = "http://127.0.0.1:9710"
OUT = Path(__file__).parent / "out"


def check_frame(name, bitrate, picture, layout, pixels):
    """Test the actual stream settings and a fresh decoder before inviting anyone."""
    flight = Flight(name, VideoRate(bitrate), picture)
    flight.format = layout
    decoder = av.CodecContext.create("h264", "r")
    for step in range(8):
        timestamp = step * CLOCK_RATE // FPS
        for packet in flight.compress(pixels, timestamp, flight.applied):
            for frame in decoder.decode(av.Packet(bytes(packet))):
                if (frame.width, frame.height) != (picture.width, picture.height):
                    raise ValueError("Wrong video dimensions")
                luma = bytes(frame.planes[0])[::257]
                if max(luma) > 24 and max(luma) - min(luma) > 4:
                    return
    raise ValueError("No visible H.264 frame")


def select_codec(requested, *stream):
    """The codec that proved itself on a real frame, hardware first under "auto"."""
    if requested == "auto":
        try:
            check_frame("h264_nvenc", *stream)
            return "h264_nvenc"
        except (av.error.FFmpegError, OSError, ValueError):
            print("NVENC probe failed, checking libx264", flush=True)
        requested = "libx264"
    check_frame(requested, *stream)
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
    """
    Has the page send frames until one shows something, and answers the codec that
    can carry it. The page has stopped sending by the time this returns.
    """
    picture = Picture(args.height)
    await browser.send("probe")
    layout = await browser.recv()
    if layout not in ("rgba", "bgra"):
        raise ValueError("Invalid pixel layout")
    for _ in range(90):
        pixels = await browser.recv()
        if not isinstance(pixels, bytes) or len(pixels) != picture.size:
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
        select_codec, args.codec, args.bitrate, picture, layout, pixels
    )


async def run(args):
    """
    Serves the host page on loopback, and flies for the browser that opens it.
    The page's address carries a token of this run, without which nothing else on
    the machine can send frames.
    """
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
        """Serves the page's files, and lets only the token's holder open `/frames`."""
        if req.headers.get("Host") != "127.0.0.1:9710":
            return ws.respond(403, "Forbidden")
        if req.path == "/frames":
            offered = req.headers.get("Sec-WebSocket-Protocol", "").split(",")
            if len(offered) == 2 and secrets.compare_digest(offered[1].strip(), token):
                return None
            return ws.respond(403, "Forbidden")
        path = urlsplit(req.path).path
        if path not in assets:
            return ws.respond(404, "Missing")
        file = OUT / assets[path]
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
        """Checks that the page renders and encodes here, then flies it."""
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
            await run_room(browser, active, key)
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
        max_size=Picture(args.height).size,
        max_queue=2,
    ) as server:
        page = f"{LOCAL}/host?height={args.height}#{token}"
        print(f"Open privately on the renderer {page}", flush=True)
        await server.serve_forever()


if __name__ == "__main__":
    # This dedicated process sends only H.264. Leave room below a 1280-byte
    # path MTU for IPv6, UDP, SRTP, RTP extensions and retransmission headers.
    h264.PACKET_MAX = 1100
    # What a guest can still ask to have resent. aiortc's 128 packets are 50 ms
    # of the highest bitrate, gone before a request from another country arrives.
    rtcrtpsender.RTP_HISTORY_SIZE = 1024
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin", help="Worker origin with no trailing slash")
    parser.add_argument(
        "--codec", choices=["auto", "h264_nvenc", "libx264"], default="auto"
    )
    parser.add_argument("--height", type=int, choices=[*CEILINGS], default=720)
    parser.add_argument(
        "--bitrate", type=int, help="Ceiling in bits/s, by default the height's own"
    )
    args = parser.parse_args()
    args.bitrate = args.bitrate or CEILINGS[args.height]
    asyncio.run(run(args))
