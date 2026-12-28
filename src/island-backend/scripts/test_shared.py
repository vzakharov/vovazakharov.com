"""Shared flights over real WebRTC on loopback with synthetic canvas frames."""

import asyncio
import json
import time
import unittest
from types import SimpleNamespace

from aiortc import RTCConfiguration, RTCPeerConnection, RTCSessionDescription
from peers import Guests
from sender import FPS, Broadcast, Flight, Picture, VideoRate, Viewer

PICTURE = Picture(720)


class Wire(asyncio.Queue):
    async def send(self, value):
        await self.put(value)


class SharedFlight(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.room = Wire()
        self.browser = Wire()
        self.source = Flight("libx264", VideoRate(3_000_000), PICTURE)
        self.source.format = "bgra"
        self.stream = Broadcast(self.source)
        self.guests = Guests(self.browser, self.stream)
        self.addAsyncCleanup(self.guests.close)

    def join(self, key):
        self.guests.route(self.room, {
            "peer": key, "ice": [], "deadline": time.time() * 1000 + 30000,
        })

    async def connect(self, key):
        self.join(key)
        message = json.loads(await self.room.get())
        self.assertEqual(message["peer"], key)
        pc = RTCPeerConnection(RTCConfiguration(iceServers=[]))
        self.addAsyncCleanup(pc.close)
        video, controls = Wire(), Wire()
        pc.on("track", video.put_nowait)
        pc.on("datachannel", controls.put_nowait)
        offer = RTCSessionDescription(**json.loads(message["signal"]))
        await pc.setRemoteDescription(offer)
        await pc.setLocalDescription(await pc.createAnswer())
        self.guests.route(self.room, {
            "peer": key,
            "signal": json.dumps({"type": "answer", "sdp": pc.localDescription.sdp}),
        })
        return await video.get(), await controls.get()

    async def feed(self):
        frame = bytes(PICTURE.size)
        while True:
            await self.source.frames.put(frame)
            await asyncio.sleep(1 / FPS)

    async def test_video_controls_and_rejoining(self):
        async with asyncio.timeout(15):
            tasks = [asyncio.create_task(self.feed()), asyncio.create_task(self.stream.run())]
            try:
                first, a = await self.connect("a")
                self.assertEqual((await first.recv()).height, 720)
                second, b = await self.connect("b")
                self.assertEqual((await second.recv()).height, 720)
                self.assertEqual(len(self.stream.viewers), 2)
                for key, channel in [("a", a), ("b", b)]:
                    channel.send('{"forward":1}')
                    self.assertEqual(await self.browser.get(), 'input ' + key + ' {"forward":1}')
                self.guests.route(self.room, {"peer": "a", "left": True})
                self.assertEqual(await self.browser.get(), "remove a")
                self.assertEqual(json.loads(await self.room.get()), {"peer": "a", "left": True})
                self.assertEqual(len(self.stream.viewers), 1)
                third, _ = await self.connect("c")
                self.assertEqual((await third.recv()).height, 720)
                self.guests.route(self.room, {"peer": "b", "offline": True})
                await asyncio.sleep(0.1)
                b.send("{}")
                self.assertEqual(await self.browser.get(), "input b {}")
                self.guests.offline()
                await asyncio.sleep(0.1)
                self.assertEqual(len(self.stream.viewers), 2)
                self.assertEqual((await second.recv()).height, 720)
            finally:
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)

    async def test_immediate_leave(self):
        self.join("a")
        self.guests.route(self.room, {"peer": "a", "left": True})
        await self.guests.close()
        self.assertFalse(self.guests.members)

    async def test_slow_viewer_recovers_on_a_keyframe(self):
        slow, fast = Viewer(self.source), Viewer(self.source)
        for index in range(FPS // 10 + 1):
            packet = SimpleNamespace(is_keyframe=index == 0)
            slow.offer(packet)
            fast.offer(packet)
            self.assertIs(fast.packets.get_nowait(), packet)
        self.assertTrue(slow.packets.empty())
        self.assertTrue(self.source.refresh_requested)
        key = SimpleNamespace(is_keyframe=True)
        slow.offer(key)
        self.assertIs(slow.packets.get_nowait(), key)
