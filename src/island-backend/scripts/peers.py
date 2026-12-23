"""One signaling socket and canvas, with independent WebRTC guest lifetimes."""

import asyncio
import json
import time
from contextlib import suppress

from aiortc import (
    RTCConfiguration,
    RTCIceServer,
    RTCPeerConnection,
    RTCRtpSender,
    RTCSessionDescription,
)
from aiortc.sdp import candidate_from_sdp
from sender import Broadcast, Flight, Picture, VideoRate, Viewer, configure_sender
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus


DEMO = "http://127.0.0.1:8787"
OFFLINE = object()


async def keep_connected(channel, deadline):
    """
    Waits for a guest already flying to leave, until `deadline` at the latest.
    With the room gone, an open data channel is all that says they were let in.
    """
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


async def answer(peer, text):
    """Applies one signal from the guest: their session answer or a route to them."""
    signal = json.loads(text)
    if signal.get("type") == "answer":
        await peer.setRemoteDescription(RTCSessionDescription(**signal))
    elif signal.get("candidate"):
        candidate = candidate_from_sdp(signal["candidate"].removeprefix("candidate:"))
        candidate.sdpMid = signal["sdpMid"]
        candidate.sdpMLineIndex = signal["sdpMLineIndex"]
        await peer.addIceCandidate(candidate)


async def serve_guest(room, browser, stream, welcome, messages):
    """
    One guest's connection, from our offer to their leaving: video and stats out,
    controls in. `messages` brings their signals, `OFFLINE` when the room is lost
    and `None` when the connection is.
    """
    key = welcome["peer"]
    deadline = welcome["deadline"]
    ice = [RTCIceServer(**entry) for entry in welcome["ice"]]
    peer = RTCPeerConnection(RTCConfiguration(iceServers=ice))
    track = Viewer(stream.source)
    video = peer.addTransceiver(track, direction="sendonly")
    pacer = configure_sender(video.sender, stream.source)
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
        except (ValueError, RecursionError):
            return
        if type(packet) in (float, int):
            channel.send(message)
        elif packet == {"playback": "slow"}:
            track.rate.playback_gap = True
        elif isinstance(packet, dict) and not inputs.full():
            inputs.put_nowait(message)

    @channel.on("open")
    def opened():
        stream.add(track)

    @peer.on("connectionstatechange")
    def changed():
        if peer.connectionState == "failed":
            channel.close()
            if not messages.full():
                messages.put_nowait(None)

    @channel.on("close")
    def closed():
        if not messages.full():
            messages.put_nowait(None)

    async def steer():
        while True:
            await browser.send(f"input {key} " + await inputs.get())

    tasks = [
        asyncio.create_task(pacer.send_repairs()),
        asyncio.create_task(steer()),
        asyncio.create_task(stream.source.report(channel, video.sender, track.rate)),
    ]
    try:
        await peer.setLocalDescription(await peer.createOffer())
        offer = json.dumps({"type": "offer", "sdp": peer.localDescription.sdp})
        await room.send(json.dumps({"peer": key, "signal": offer}))
        while True:
            text = await messages.get()
            if text is None:
                break
            if text is OFFLINE:
                await keep_connected(channel, deadline)
                break
            await answer(peer, text)
    finally:
        stream.remove(track)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await peer.close()
        with suppress(ConnectionClosed):
            await browser.send(f"remove {key}")


def notify(member, data):
    """Passes a guest's task what the room says of them, or ends it."""
    queue, task = member
    if "left" in data or queue.full():
        task.cancel()
    elif "offline" in data:
        queue.put_nowait(OFFLINE)
    elif "signal" in data:
        queue.put_nowait(data["signal"])


class Guests:
    """Everyone in the flight, a task for each, which one's failure leaves to the rest."""

    def __init__(self, browser, stream):
        self.browser = browser
        self.stream = stream
        self.members = {}

    def route(self, room, data):
        """Hands a room message to the guest it names, starting one who is new."""
        key = data["peer"]
        if "ice" in data and key not in self.members:
            queue = asyncio.Queue(maxsize=64)
            task = asyncio.create_task(self.run(room, data, queue))
            self.members[key] = (queue, task)
            # A guest can leave before the coroutine even starts.
            task.add_done_callback(lambda _: self.members.pop(key, None))
        elif key in self.members:
            notify(self.members[key], data)

    async def run(self, room, data, queue):
        """One guest from start to finish, whose failure is theirs alone."""
        key = data["peer"]
        try:
            async with asyncio.timeout(max(0, data["deadline"] / 1000 - time.time())):
                await serve_guest(room, self.browser, self.stream, data, queue)
        except Exception as error:
            # One bad offer or failed transport must never stop the shared scene.
            print("Guest disconnected:", type(error).__name__, flush=True)
        finally:
            with suppress(ConnectionClosed):
                await room.send(json.dumps({"peer": key, "left": True}))

    def offline(self):
        """Tells every guest's task that the room is out of reach."""
        for member in self.members.values():
            notify(member, {"offline": True})

    async def close(self):
        pending = [task for _, task in self.members.values()]
        for task in pending:
            task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)


async def signaling(browser, args, key, guests):
    """
    Holds the host's place in the room, taking it again whenever it is lost, until
    the lease runs out. Guests already flying carry on in between.
    """
    local = args.origin == DEMO
    deadline = None
    while not deadline or time.time() * 1000 < deadline:
        try:
            async with connect(
                args.origin.replace("http", "ws", 1) + "/signal",
                origin=args.origin,
                subprotocols=["island-v1", "host-" + key],
                proxy=None,
            ) as room:
                async for text in room:
                    if text == "pong":
                        continue
                    data = json.loads(text)
                    if "invite" in data:
                        deadline = data["deadline"]
                        await browser.send(f"invite {args.origin}/#{data['invite']}")
                    elif "peer" in data:
                        if local and "ice" in data:
                            data["ice"] = []
                        guests.route(room, data)
        except (ConnectionClosed, InvalidStatus, OSError, TimeoutError):
            pass
        guests.offline()
        await asyncio.sleep(2)


async def run_room(browser, args, key):
    """Flies the page's canvas for the room's guests until any part of that ends."""
    flight = Flight(args.codec, VideoRate(args.bitrate), Picture(args.height))
    stream = Broadcast(flight)
    guests = Guests(browser, stream)
    await browser.send("start")
    tasks = [
        asyncio.create_task(stream.source.read_canvas(browser)),
        asyncio.create_task(stream.run()),
        asyncio.create_task(signaling(browser, args, key, guests)),
    ]
    try:
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            await task
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await guests.close()
