"""Run with the native sender's pinned dependencies. No GPU or network needed."""

import asyncio
import math
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import av
from aiortc import RTCConfiguration, RTCPeerConnection
from aiortc.rtp import RTCP_PSFB_FIR, RTCP_PSFB_PLI, RtcpPsfbPacket
from peers import keep_connected
from sender import (
    CEILINGS,
    Flight,
    Picture,
    VideoPacer,
    VideoRate,
    configure_sender,
)

PICTURE = Picture(720)


def report(number, loss=0, rtt=0.1):
    return SimpleNamespace(timestamp=number, fractionLost=loss, roundTripTime=rtt)


class RateTests(unittest.TestCase):
    def test_playback_feedback_is_consumed_once_and_not_stacked_with_loss(self):
        rate = VideoRate(5_000_000)
        rate.playback_gap = True
        rate.update(report(1))
        self.assertEqual((rate.reason, rate.target), ("playback", 2_400_000))
        rate.update(report(2))
        self.assertEqual(rate.target, 2_400_000)
        rate.playback_gap = True
        rate.update(report(3, loss=0.1))
        self.assertEqual((rate.reason, rate.target), ("loss", 1_440_000))

    def test_loss_and_recovery(self):
        rate = VideoRate(5_000_000)
        rate.update(report(1, loss=0.1))
        self.assertEqual(rate.target, 1_800_000)
        rate.update(report(1, loss=0.1))
        rate.update(None)
        self.assertEqual(rate.target, 1_800_000)
        for i in range(2, 4):
            rate.update(report(i))
        self.assertEqual(rate.target, 1_800_000)
        rate.update(report(4))
        self.assertEqual(rate.target, 2_160_000)
        for i in range(5, 65):
            rate.update(report(i))
        self.assertEqual(rate.target, 5_000_000)

    def test_rtt_relative_to_baseline(self):
        rate = VideoRate(3_000_000)
        for i in range(5):
            rate.update(report(i, rtt=0.27))
        rate.update(report(5, rtt=0.45))
        self.assertEqual(rate.target, 3_000_000)
        rate.update(report(6, rtt=0.45))
        self.assertEqual(rate.target, 2_400_000)
        self.assertEqual(rate.reason, "delay")
        for i, rtt in enumerate([0.44, 0.43, 0.42], start=7):
            rate.update(report(i, rtt=rtt))
        self.assertGreater(rate.target, 2_400_000)

    def test_bounds_and_independent_peers(self):
        for cap in (500_000, 5_000_000):
            rate = VideoRate(cap)
            for i in range(30):
                rate.update(report(i, loss=0.5))
            self.assertEqual(rate.target, min(750_000, cap))
        self.assertEqual(VideoRate(5_000_000).target, 3_000_000)
        self.assertEqual(VideoRate(24_000_000).target, 9_600_000)
        with self.assertRaises(ValueError):
            VideoRate(0)

    def test_rate_switch_starts_decodable_frame_with_continuous_timestamps(self):
        track = Flight("libx264", VideoRate(5_000_000), PICTURE)
        track.format = "bgra"
        pixels = bytes(PICTURE.size)
        for i, target in enumerate((3_000_000, 1_800_000, 2_160_000)):
            (packet,) = track.compress(pixels, i * 1500, target)
            self.assertTrue(packet.is_keyframe)
            self.assertEqual(packet.pts, i * 1500)
            self.assertEqual(track.codec.bit_rate, target)


class PacerTests(unittest.IsolatedAsyncioTestCase):
    async def test_signaling_loss_only_keeps_an_open_channel_to_its_deadline(self):
        peer = RTCPeerConnection(RTCConfiguration(iceServers=[]))
        self.addAsyncCleanup(peer.close)
        channel = peer.createDataChannel("flight")
        future = time.time() * 1000 + 30000
        await asyncio.wait_for(keep_connected(channel, future), 1)
        channel._setReadyState("open")
        task = asyncio.create_task(keep_connected(channel, future))
        await asyncio.sleep(0)
        self.assertFalse(task.done())
        channel.emit("close")
        await asyncio.wait_for(task, 1)
        await asyncio.wait_for(keep_connected(channel, time.time() * 1000 + 20), 1)
        self.assertFalse(channel.listeners("close"))

    async def test_refresh_after_loss_is_independently_decodable(self):
        track = Flight("libx264", VideoRate(3_000_000), PICTURE)
        track.format = "bgra"
        pixels = bytes(PICTURE.size)

        async def frame():
            track.frames.put_nowait(pixels)
            return await track.recv()

        self.assertTrue((await frame()).is_keyframe)
        peer = RTCPeerConnection(RTCConfiguration(iceServers=[]))
        self.addAsyncCleanup(peer.close)
        sender = peer.addTrack(track)
        configure_sender(sender, track)
        for fmt in (RTCP_PSFB_PLI, RTCP_PSFB_FIR):
            await sender._handle_rtcp_packet(
                RtcpPsfbPacket(fmt=fmt, ssrc=1, media_ssrc=sender._ssrc)
            )
        self.assertFalse((await frame()).is_keyframe)
        track.last_keyframe -= 0.3
        recovered = await frame()
        self.assertTrue(recovered.is_keyframe)
        decoder = av.CodecContext.create("h264", "r")
        self.assertEqual(len(decoder.decode(recovered)), 1)
        self.assertFalse((await frame()).is_keyframe)
        self.assertEqual(track.refreshes, 1)

    async def test_repairs_are_bounded_and_do_not_block_feedback(self):
        sent = []
        delivered = asyncio.Event()

        async def send(data):
            sent.append(data)
            if len(sent) == 4:
                delivered.set()

        pace = VideoPacer(VideoRate(1_000_000), send, 1)
        repair = bytes([128, 97]) + bytes(9) + bytes([1])
        feedback = bytes([128, 200, 0, 1, 0, 0, 0, 0])
        for _ in range(10):
            await pace(repair)
        await pace(feedback)
        self.assertEqual(sent, [feedback])
        self.assertEqual(pace.repairs.qsize(), 3)
        worker = asyncio.create_task(pace.send_repairs())
        try:
            await asyncio.wait_for(delivered.wait(), 1)
            self.assertEqual(sent[1:], [repair] * 3)
        finally:
            worker.cancel()
            await asyncio.gather(worker, return_exceptions=True)

    async def test_paces_at_the_highest_bitrate_despite_millisecond_sleeps(self):
        now = 0.0
        sent = 0

        async def send(data):
            nonlocal sent
            sent += (len(data) + 40) * 8

        async def sleep(dt):
            nonlocal now
            now += math.ceil(dt * 1000) / 1000 + 0.0001

        for ceiling in CEILINGS.values():
            rate = VideoRate(ceiling)
            rate.target = ceiling
            pace = VideoPacer(rate, send, 1)
            start, sent = now, 0
            with patch("sender.time") as clock, patch("sender.asyncio.sleep", sleep):
                clock.monotonic.side_effect = lambda: now
                for _ in range(2000):
                    await pace(bytes([128, 96]) + bytes(1138))
            self.assertAlmostEqual(sent / (now - start) / ceiling, 1.4, delta=0.03)

    async def test_pacing_rtcp_and_idle(self):
        now = 0.0
        sent = []

        async def send(data):
            sent.append(now)

        async def sleep(dt):
            nonlocal now
            now += dt

        rate = VideoRate(1_000_000)
        pace = VideoPacer(rate, send, 1)
        rtp = bytes([128, 96]) + bytes(1183)
        rtcp = bytes([128, 200, 0, 1, 0, 0, 0, 0])
        with patch("sender.time") as clock, patch("sender.asyncio.sleep", sleep):
            clock.monotonic.side_effect = lambda: now
            await pace(rtp)
            await pace(rtcp)
            await pace(rtp)
            now = 10
            await pace(rtp)
            await pace(rtp)
            rate.update(report(1, loss=0.15))
            await pace(rtp)
            await pace(rtp)
        self.assertEqual(sent[:2], [0, 0])
        self.assertAlmostEqual(sent[2], 0.007)
        self.assertAlmostEqual(sent[3], 10)
        self.assertAlmostEqual(sent[4] - sent[3], 0.007)
        self.assertGreater(sent[-1] - sent[-2], 0.009)


class PreflightTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.pixels = bytes([20, 200, 80, 255]) * (PICTURE.size // 8) + bytes(
            PICTURE.size // 2
        )

    def test_auto_decodes_software_video_when_hardware_rejects_the_session(self):
        from native import check_frame, select_codec

        def probe(name, *args):
            if name == "h264_nvenc":
                raise av.error.ExternalError(1, "unsupported device")
            check_frame(name, *args)

        with patch("native.check_frame", side_effect=probe):
            args = (3_000_000, PICTURE, "bgra", self.pixels)
            self.assertEqual(select_codec("auto", *args), "libx264")
            with self.assertRaises(av.error.ExternalError):
                select_codec("h264_nvenc", *args)

    def test_every_height_offered_encodes_to_its_own_size(self):
        from native import check_frame

        for height, ceiling in CEILINGS.items():
            picture = Picture(height)
            pixels = bytes([20, 200, 80, 255]) * (picture.size // 8)
            pixels += bytes(picture.size // 2)
            check_frame("libx264", ceiling, picture, "bgra", pixels)

    def test_hardware_first_and_both_codecs_failing(self):
        from native import select_codec

        with patch("native.check_frame") as probe:
            args = ("auto", 3_000_000, PICTURE, "rgba", self.pixels)
            self.assertEqual(select_codec(*args), "h264_nvenc")
            self.assertEqual(probe.call_count, 1)
            probe.side_effect = ValueError("bad frame")
            with self.assertRaises(ValueError):
                select_codec(*args)

    async def test_browser_must_confirm_adapter_then_scene_before_video(self):
        from unittest.mock import AsyncMock, call

        from native import wait_for_scene

        browser = AsyncMock()
        browser.recv.side_effect = ["scene", "ready"]
        with patch("builtins.print") as log:
            await wait_for_scene(browser)
        self.assertEqual(
            log.call_args_list,
            [
                call("Checking WebGPU adapter", flush=True),
                call("Starting Real scene", flush=True),
            ],
        )

    async def test_rejects_bad_startup_messages_without_logging_contents(self):
        from unittest.mock import AsyncMock

        from native import wait_for_scene

        for messages, reason in [
            (["private"], "adapter"),
            (["scene", "private"], "scene"),
        ]:
            browser = AsyncMock()
            browser.recv.side_effect = messages
            with (
                patch("builtins.print") as log,
                self.assertRaisesRegex(ValueError, reason),
            ):
                await wait_for_scene(browser)
            self.assertNotIn("private", str(log.call_args_list))

    async def test_empty_canvas_cannot_issue_an_invite(self):
        from unittest.mock import AsyncMock

        from native import preflight

        browser = AsyncMock()
        black = bytes([0, 0, 0, 255]) * (PICTURE.size // 4)
        solid = bytes([20, 200, 80, 255]) * (PICTURE.size // 4)
        browser.recv.side_effect = ["rgba"] + [black, solid] * 45
        with self.assertRaisesRegex(ValueError, "blank"):
            await preflight(browser, SimpleNamespace(height=720))

    async def test_reads_real_frame_and_drains_inflight_readback(self):
        from unittest.mock import AsyncMock, call

        from native import preflight

        browser = AsyncMock()
        browser.recv.side_effect = [
            "rgba",
            bytes(PICTURE.size),
            self.pixels,
            self.pixels,
            "paused",
        ]
        args = SimpleNamespace(codec="libx264", bitrate=3_000_000, height=720)
        self.assertEqual(await preflight(browser, args), "libx264")
        self.assertEqual(
            browser.send.await_args_list, [call("probe"), call("ack"), call("pause")]
        )
