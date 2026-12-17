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
from pathlib import Path
from urllib.parse import urlsplit

from aiortc import (
    RTCConfiguration,
    RTCIceServer,
    RTCPeerConnection,
    RTCRtpSender,
    RTCSessionDescription,
)
from aiortc.codecs import h264
from aiortc.sdp import candidate_from_sdp
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

from sender import FRAME_SIZE, Flight, VideoRate, configure_sender, encoder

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
