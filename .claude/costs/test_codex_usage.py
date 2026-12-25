"""Synthetic exports only. No account access or ledger writes."""

import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from codex_usage import measured, server_summary
from estimate_codex import PRICES
from lib.prices import parse_prices

TABLE = parse_prices(PRICES.read_text())


def rollout(folder, thread, parent=None, counters=True):
    path = folder / f"rollout-2026-01-02T03-04-05-{thread}.jsonl"
    source = {"subagent": {"thread_spawn": {"parent_thread_id": parent}}} if parent else "cli"
    usage = {
        "input_tokens": 100,
        "cached_input_tokens": 30,
        "cache_write_input_tokens": 40,
        "output_tokens": 20,
    }
    rows = [
        {"type": "session_meta", "payload": {"id": thread, "source": source}},
        {"type": "turn_context", "payload": {"model": "gpt-6.3-astra"}},
    ]
    if counters:
        rows.extend(
            [
                {
                    "type": "event_msg",
                    "timestamp": "2026-01-02T03:04:05Z",
                    "payload": {"type": "token_count", "info": {"total_token_usage": usage}},
                }
            ]
            * 2
        )
    path.write_text("\n".join(map(json.dumps, rows)))
    return path


class LocalCost(unittest.TestCase):
    def test_only_linked_rollouts_count(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            rollout(d, "parent")
            rollout(d, "child", "parent")
            rollout(d, "grandchild", "child")
            rollout(d, "other", counters=False)
            result = measured(d, "parent", True, TABLE, "30m")
            self.assertEqual((result["threads"], result["responses"], result["tokens"]), (3, 3, 360))
            self.assertAlmostEqual(result["total_usd"], 3 * (30 * 8 + 30 * 0.4 + 40 * 10 + 20 * 40) / 1e6)
            self.assertNotIn("grandchild", json.dumps(result))
            single = measured(d, "parent", False, TABLE, "12h")
            self.assertEqual(single["threads"], 1)
            self.assertGreater(single["total_usd"], result["main_usd"])

    def test_unavailable_or_ambiguous_usage_is_not_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            with self.assertRaisesRegex(ValueError, "No matching"):
                measured(d, "parent", True, TABLE, "30m")
            path = rollout(d, "parent")
            rollout(d, "child", "parent", False)
            with self.assertRaisesRegex(ValueError, "No usage counters"):
                measured(d, "parent", True, TABLE, "30m")
            (d / "rollout-another-parent.jsonl").write_text(path.read_text())
            with self.assertRaisesRegex(ValueError, "Ambiguous"):
                measured(d, "parent", True, TABLE, "30m")

    def test_server_values_and_missing_fields(self):
        result = server_summary(
            {
                "threadId": "id",
                "estimatedUsageCreditsMicros": 1250000,
                "estimatedUsageUsdMicros": 250000,
                "groups": [{"totalTokens": 60}],
            },
            "id",
        )
        self.assertEqual(result["estimated_credits"], 1.25)
        self.assertEqual(result["estimated_usd"], 0.25)
        self.assertIsNone(result["native_usd"])
        self.assertEqual(result["groups"][0]["totalTokens"], 60)
        with self.assertRaisesRegex(ValueError, "No matching"):
            server_summary({"threadId": "other"}, "id")
        with self.assertRaisesRegex(ValueError, "No matching"):
            server_summary(None, "id")

    def test_collector(self):
        subprocess.run(["node", "--test", str(PRICES.parent / "replay" / "test.cjs")], check=True)


if __name__ == "__main__":
    unittest.main()
