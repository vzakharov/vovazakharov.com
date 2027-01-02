import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from estimate_codex import PRICES, report, scenarios, simulate
from lib.prices import parse_prices

TABLE = parse_prices(PRICES.read_text())
MODEL = "gpt-6.3-astra"


def turn(start, events, who="main"):
    return {
        "agent": who,
        "started": start,
        "ended": start + 1,
        "events": events,
        "compactions": sum(e[0] == "reset" for e in events),
    }


def cost(*records, **options):
    return report(simulate({"model": MODEL, "records": records}, TABLE, **options))


U = ["user", 100, 0, 0, 0]
A = ["reply", 0, 20, 0, 0]
C = ["command", 50, 10, 0, 0]
D = ["command", 30, 5, 1, 0]
R = ["reset", 0, 0, 0, 0]


class TestScenario(unittest.TestCase):
    def test_prefix(self):
        r = cost(turn(0, [U, C, A]))
        self.assertEqual(
            (r["requests"], r["input"], r["reads"], r["writes"], r["output"]),
            (2, 260, 100, 160, 30),
        )
        self.assertAlmostEqual(r["total"], (160 * 10 + 100 * 0.4 + 30 * 40) / 1e6)

    def test_batch(self):
        r = cost(turn(0, [U, C, D, A]))
        self.assertEqual((r["requests"], r["input"], r["reads"]), (2, 295, 100))
        self.assertEqual(cost(turn(0, [U, C, D, A]), split=True)["requests"], 3)

    def test_gap(self):
        a, b = turn(0, [U, A]), turn(1801, [U, A])
        for options, read in [
            ({}, 0),
            ({"ignore_gaps": True}, 100),
            ({"ttl": 720}, 100),
        ]:
            r = cost(a, b, **options)
            self.assertEqual((r["input"], r["reads"]), (320, read))
        self.assertEqual(cost(a, turn(1800, [U, A]))["reads"], 100)

    def test_reset_and_threads(self):
        self.assertEqual(cost(turn(0, [U, A, R, U, A]))["input"], 200)
        self.assertEqual(cost(turn(0, [U, A]), turn(2, [U, A], "agent-01"))["input"], 200)
        self.assertEqual(cost(turn(0, [U, A, R, U, A]), summary=10)["input"], 210)

    def test_price(self):
        r = cost(turn(0, [U, C, A]), reuse=0.95, write_fraction=0)
        self.assertEqual((r["reads"], r["writes"]), (95, 0))
        self.assertAlmostEqual(r["total"], (165 * 8 + 95 * 0.4 + 30 * 40) / 1e6)

    def test_model_and_tier(self):
        a, b = turn(0, [U, A]), turn(2, [U, A])
        self.assertAlmostEqual(cost(a, tier="fast")["total"], 2 * cost(a)["total"])
        b["model"] = "gpt-6.2-sol"
        self.assertEqual(cost(a, b)["reads"], 0)
        self.assertGreater(cost(a, b, model=MODEL)["total"], cost(a, b)["total"])
        b["model"] = "gpt-unknown"
        with self.assertRaisesRegex(ValueError, "No OpenAI rate"):
            cost(a, b)

    def test_invalid_inputs(self):
        a = turn(0, [U, A])
        for options in ({"reuse": 1.1}, {"write_fraction": -1}, {"base": -1}):
            with self.assertRaises(ValueError):
                cost(a, **options)
        with self.assertRaisesRegex(ValueError, "overlapping"):
            cost(a, a)
        with self.assertRaisesRegex(ValueError, "Invalid visible"):
            cost(turn(1, [["reply", 0, -1, 0, 0]]))
        with self.assertRaisesRegex(ValueError, "No visible"):
            cost(turn(1, [U]))

    def test_replay_cli_cutoff_and_new_files(self):
        data = {"records": [turn(0, [U, A]), turn(1801, [U, A])], "model": MODEL}
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            (d / "counts.json").write_text(json.dumps(data))
            command = [
                sys.executable,
                str(PRICES.parent / "estimate_codex.py"),
                "counts.json",
                "--csv",
                "turns.csv",
                "--html",
                "view.html",
                "--through",
                "1970-01-01T00:00:01Z",
            ]
            result = subprocess.run(command, cwd=d, check=True, capture_output=True, text=True)
            out = json.loads(result.stdout)
            self.assertEqual(out["coverage"]["turns"], 1)
            self.assertEqual(out["coverage"]["skipped"], 1)
            self.assertEqual(len((d / "turns.csv").read_text().splitlines()), 2)
            page = (d / "view.html").read_text()
            self.assertNotIn("/*REPORT*/ null", page)
            self.assertIn("reuse_95_percent", page)
            self.assertNotEqual(subprocess.run(command, cwd=d, check=False, capture_output=True).returncode, 0)

    def test_coverage_and_alternatives(self):
        data = {"records": [turn(0, [U, C, D, A]), turn(1801, [U, A])], "model": MODEL}
        rows, s = scenarios(data, TABLE)
        self.assertTrue(all(t["input"] == t["read"] + t["write"] + t["plain"] for t in rows))
        self.assertEqual(s["coverage"]["turns"], 2)
        self.assertEqual(s["estimate"]["gaps"], 1)
        self.assertGreater(s["vary_one_assumption_usd"]["ttl_12h"], s["estimate"]["total"])
        self.assertLess(s["vary_one_assumption_usd"]["no_expiry"], s["estimate"]["total"])
        self.assertGreater(s["vary_one_assumption_usd"]["split_tools"], s["estimate"]["total"])


if __name__ == "__main__":
    unittest.main()
