"""Offline flight checks. No cloud accounts, GPU or mail required."""

import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch, call
from uuid import uuid4

import launch

OFFER = dict(verification="verified", vms_enabled=True, rentable=True, rented=False,
             num_gpus=1, gpu_name="RTX 3080 Ti", geolocation="Germany, DE",
             direct_port_count=12, disk_space=80, reliability=.99, duration=3600,
             id=17, dph_total=.23)
LABEL = "island-88-" + "a" * 24
ORIGIN = "https://island.example"


class LauncherTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(redirect_stdout(io.StringIO()))
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, dict(
            GITHUB_RUN_ID="88", RUNNER_TEMP=tmp.name, FLIGHT_MODE="check",
            ISLAND_EMAIL_TO="guest@example.com", ISLAND_EMAIL_FROM="host@example.com",
            ISLAND_SSH_KEY="dummy", CLOUDFLARE_API_TOKEN="dummy",
            CLOUDFLARE_ACCOUNT_ID="dummy", VAST_API_KEY="dummy",
        ))
        env.start()
        self.addCleanup(env.stop)
        for name in ("api", "start_renderer", "time.sleep", "time.time", "subprocess.run"):
            mock = patch("launch." + name)
            setattr(self, name.split(".")[-1] + "_mock", mock.start())
            self.addCleanup(mock.stop)
        self.time_mock.return_value = 1000

    def test_deploy_uses_island_router(self):
        self.assertTrue(launch.WRANGLER_CONFIG.is_file())
        self.assertEqual(launch.WRANGLER_CONFIG.parent.name, "island")
        self.assertEqual(launch.WRANGLER_CONFIG.parent.parent.name, "backends")

    def test_strict_offer_filter(self):
        for bad in (dict(dph_total=.50), dict(geolocation="US"), dict(num_gpus=2),
                    dict(is_bid=True), dict(verification="unknown"), dict(vms_enabled=False),
                    dict(disk_space=74), dict(duration=1799), dict(rented=True)):
            with self.assertRaises(launch.Failure):
                launch.choose([{}, OFFER | bad])
        self.assertEqual(launch.choose([OFFER, OFFER | dict(dph_total=.2)])["dph_total"], .2)

    @patch("launch.order")
    @patch("launch.deploy")
    @patch("launch.search")
    @patch("launch.email")
    def test_check_is_free(self, email, search, deploy, order):
        self.api_mock.return_value = {"success": True, "instances": []}
        launch.main()
        email.assert_called_once()
        order.assert_not_called()
        self.assertFalse(launch.state_path().exists())

    @patch("launch.deploy")
    def test_existing_flight_blocks_deployment(self, deploy):
        self.api_mock.return_value = {"success": True, "instances": [{"label": LABEL}]}
        with self.assertRaises(launch.Failure):
            launch.main()
        deploy.assert_not_called()

    def fly(self):
        launch.flight(None, ORIGIN, "private", "host", LABEL, OFFER)

    def test_no_order_without_alarm(self):
        self.api_mock.return_value = {"deadline": 123}
        with self.assertRaises(launch.Failure):
            self.fly()
        self.assertEqual(self.api_mock.call_count, 1)

    def test_lost_order_response_no_second_order(self):
        self.api_mock.side_effect = [{"deadline": 2800000}, launch.Failure("lost")]
        with self.assertRaises(launch.Failure):
            self.fly()
        self.assertEqual(self.api_mock.call_count, 2)
        self.assertEqual(json.loads(launch.state_path().read_text())["label"], LABEL)

    def test_renderer_then_private_link_then_shutdown(self):
        invite = str(uuid4())
        self.api_mock.side_effect = [
            {"deadline": 2800000}, {"success": True, "new_contract": 21},
            {"invite": None}, {"invite": invite},
            {"success": True, "result": {"queued": ["guest@example.com"]}}, {},
        ]
        output = io.StringIO()
        with redirect_stdout(output):
            self.fly()
        self.start_renderer_mock.assert_called_once()
        self.assertNotIn(invite, output.getvalue())
        body = self.api_mock.call_args_list[4].args[3]
        self.assertIn(ORIGIN + "/#" + invite, body["text"])
        self.assertIn("Moscow", body["subject"])
        self.assertEqual(self.sleep_mock.call_args_list, [call(4), call(1797)])
        self.assertEqual(self.api_mock.call_args.args[2], "DELETE")

    def test_failed_email_ends_lease(self):
        self.api_mock.side_effect = [
            {"deadline": 2800000}, {"success": True, "new_contract": 21},
            {"invite": str(uuid4())}, {"success": True, "result": {"queued": []}}, {},
        ]
        with self.assertRaises(launch.Failure):
            self.fly()
        self.assertEqual(self.api_mock.call_args.args[2], "DELETE")
        self.sleep_mock.assert_not_called()

    @patch("launch.vast")
    def test_cleanup_exact_label_and_confirm_even_after_lost_reply(self, vast):
        launch.state_path().write_text(json.dumps({"label": LABEL}))
        other = {"id": 11, "label": LABEL + "a"}
        ours = {"id": 12, "label": LABEL}
        gone = {"success": True, "instances": [other]}
        vast.side_effect = [{"success": True, "instances": [other, ours]},
                            launch.Failure("lost"), gone, gone, gone]
        launch.cleanup()
        self.assertEqual([c for c in vast.call_args_list if "DELETE" in c.args],
                         [call("v0/instances/12", "DELETE")])

    def test_vm_ssh(self):
        item = {"public_ipaddr": "1.1.1.1", "ports": {"22/tcp": [{"HostPort": "2244"}]}}
        self.assertIn("2244", launch.ssh_target(item, launch.HERE))
        with self.assertRaises(launch.Failure):
            launch.ssh_target(item | dict(public_ipaddr="127.0.0.1"), launch.HERE)
