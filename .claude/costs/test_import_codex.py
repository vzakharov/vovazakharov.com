"""Manual Codex imports, including a real push to a temporary bare repository."""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from check_estimates import unfilled
from hook_clone import COSTS, Clone
from import_codex import imported, reconcile, rollout_words
from lib.prices import parse_prices
from lib.rows import parse_session_cost, row_text
from lib.shape import ShapeError
from lib.tally import billable_tokens

PRICES = parse_prices((COSTS / "prices.json").read_text())
AT = "2026-12-03T19:11:23+02:00"
ASTRA = "gpt-6.3-astra"
META = {"type": "session_meta", "payload": {"id": "test", "git": {"branch": "feature"}}}
CONTEXT = {"type": "turn_context", "payload": {"model": ASTRA}}
USAGE = {"input_tokens": 1000, "cached_input_tokens": 400, "cache_write_input_tokens": 100,
         "output_tokens": 300, "reasoning_output_tokens": 120}


def lines(*records: dict) -> str:
    return "\n".join(map(json.dumps, records))


def snapshot(**changes: int) -> dict:
    usage = {**USAGE, **changes}
    return {"type": "event_msg", "timestamp": AT, "payload": {
        "type": "token_count", "info": {"total_token_usage": usage, "last_token_usage": usage}}}


class CodexImport(unittest.TestCase):
    def test_only_direct_user_events_count_once(self) -> None:
        message = {"type": "event_msg", "payload": {"type": "user_message", "message": "One café"}}
        copy = {"type": "response_item", "payload": {"role": "user", "content": "One café"}}
        tool = {"type": "event_msg", "payload": {"type": "agent_message", "message": "other text"}}
        self.assertEqual(rollout_words(lines(META, message, copy, tool, message)), 4)
        subagent = {"type": "session_meta", "payload": {"source": {"subagent": "review"}}}
        wrapped = {"type": "event_msg", "payload": {"type": "user_message", "message": "<agent>brief"}}
        for records in ((META, copy), (subagent, message), (META, wrapped)):
            with self.assertRaisesRegex(ShapeError, "chat-words"):
                rollout_words(lines(*records))

    def test_estimate_and_counts_survive_reimports_and_revisions(self) -> None:
        with tempfile.TemporaryDirectory() as base:
            clone = Clone(Path(base))
            script = clone.root / ".claude/costs/import_codex.py"
            shutil.copy(COSTS / "prices.json", script.parent)
            (clone.root / "example.md").write_text("one\ntwo\n")
            clone.git("add", "example.md")
            clone.git("commit", "-qm", "docs: example")
            head = clone.git("rev-parse", "HEAD")
            pending = clone.root / "tmp/costs/review-words/codex-test.json"
            pending.parent.mkdir(parents=True)
            pending.write_text('{"r": 7}')
            subject = ["--subject", "docs: explain the two examples"]
            parts = ["--part", "1", "middle", "editor", "Two examples need a short consistency pass."]
            args = [*subject, *parts, "--part", "0.5", "middle", "qa", "A short check covers both examples."]

            def submit(*options: str, output: int = 300) -> subprocess.CompletedProcess:
                message = {"type": "event_msg", "payload": {"type": "user_message", "message": "private request"}}
                return subprocess.run(
                    ["python3", str(script), "-", *options], env=clone.env(), cwd=clone.root, text=True,
                    input=lines(META, CONTEXT, message, snapshot(output_tokens=output)), capture_output=True)

            for bad in [subject, parts, [*args, *parts], [*args, "--chat-words", "-1"], [*args, "--branch", "other"],
                        [*subject, "--part", "nan", "middle", "qa", "x"],
                        [*subject, "--part", "1", "senior", "unknown", "x"]]:
                self.assertNotEqual(submit(*bad, "--append").returncode, 0)
            preview = submit(*args)
            self.assertEqual(preview.returncode, 0, preview.stderr)
            row = parse_session_cost(preview.stdout)
            self.assertEqual(unfilled(row, preview.stdout), [])
            self.assertEqual(row.branch_lines, {".md": 2})
            self.assertEqual(row.operator_words.chat, 2)
            self.assertEqual(row.operator_words.review, 7)
            self.assertEqual(len(row.estimate.parts), 2)
            self.assertNotIn("private request", preview.stdout)
            self.assertEqual(clone.git("ls-remote", "origin", "cost-ledger"), "")

            # First annotate an existing cost-only row, then revise the work at identical usage.
            for flags in ([], args, args):
                result = submit(*flags, "--append")
                self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(clone.git("rev-list", "--count", "origin/cost-ledger"), "2")
            pending.unlink()
            clone.git("checkout", "-q", "main")
            revised = submit(*subject, *parts, "--chat-words", "0", "--work-head", head, "--append")
            self.assertEqual(revised.returncode, 0, revised.stderr)
            more = submit("--append", output=500)
            self.assertEqual(more.returncode, 0, more.stderr)
            final = clone.git("show", "origin/cost-ledger:" + more.stdout.strip())
            updated = parse_session_cost(final)
            self.assertEqual(unfilled(updated, final), [])
            self.assertEqual(updated.total.output_tokens, 500)
            self.assertEqual(updated.estimate.parts, row.estimate.parts[:1])
            self.assertEqual(updated.operator_words.chat, 0)
            self.assertEqual(updated.review_posts, {"r": 7})
            self.assertEqual(updated.operator_words.review, 7)
            self.assertEqual(updated.branch_lines, {".md": 2})
            self.assertNotIn("private request", final)

    def test_only_the_usage_delta_is_charged_at_a_new_model(self) -> None:
        context = {"type": "turn_context", "payload": {"model": "gpt-6.2-sol", "service_tier": "priority"}}
        empty = {"type": "event_msg", "payload": {"type": "token_count", "info": None}}
        source = lines(META, CONTEXT, empty, snapshot(), context, snapshot(), snapshot(output_tokens=400))
        row = imported(source, PRICES)
        self.assertEqual(row.total.responses, 2)
        self.assertEqual(row.total.context_tokens(), 1000)
        self.assertEqual(billable_tokens(row.total), 1400)
        self.assertEqual(row.total.thinking_tokens, 120)
        self.assertEqual(row.total.input_tokens, 500)
        self.assertEqual(row.total.cache_write_30m_tokens, 100)
        self.assertAlmostEqual(row.by_rate[ASTRA + "/standard"].cost_usd, 0.01716)
        self.assertAlmostEqual(row.total.cost_usd, 0.01916)
        self.assertEqual(parse_session_cost(row_text(row)), row)

    def test_notification_and_rollout_agree(self) -> None:
        usage = {"inputTokens": 1000, "cachedInputTokens": 400, "cacheWriteInputTokens": 100,
                 "outputTokens": 300, "reasoningOutputTokens": 120, "totalTokens": 1300}
        data = {"threadId": "test", "tokenUsage": {"total": usage, "last": usage}}
        source = lines({"method": "thread/tokenUsage/updated", "params": data}, data)
        row = imported(source, PRICES, model=ASTRA, at=AT, branch="feature", ttl="12h")
        self.assertEqual(row, imported(lines(META, CONTEXT, snapshot()), PRICES, ttl="12h"))
        self.assertAlmostEqual(row.total.cost_usd, 0.01816)
        self.assertEqual(row.first_response_at, "2026-12-03T17:11:23.000000Z")

    def test_exec_turns_are_increments(self) -> None:
        turn = {"type": "turn.completed", "usage": {"input_tokens": 30, "cached_input_tokens": 12, "output_tokens": 8}}
        row = imported(lines({"type": "thread.started", "thread_id": "test"}, turn, turn),
                       PRICES, branch="feature", model=ASTRA, at=AT)
        self.assertEqual(row.total.responses, 2)
        self.assertEqual(row.total.input_tokens, 36)
        self.assertTrue(row.warnings)

    def test_no_guessing_or_partial_rows(self) -> None:
        for record in [snapshot(input_tokens=499), snapshot(output_tokens=10), snapshot(input_tokens=-1),
                       snapshot(output_tokens=False), {"type": "message", "text": "hello"},
                       {"type": "thread.started", "thread_id": "../bad"}]:
            with self.subTest(record=record), self.assertRaises(ShapeError):
                imported(lines(META, CONTEXT, record), PRICES)
        with self.assertRaises(ShapeError):
            imported(lines(META, snapshot()), PRICES, model="gpt-unknown")
        with self.assertRaises(ShapeError):
            imported(lines(META, CONTEXT, snapshot(), snapshot(input_tokens=900)), PRICES)
        with self.assertRaises(ShapeError):
            imported(lines(META, CONTEXT, snapshot(), {"type": "thread.started", "thread_id": "other"}), PRICES)

    def test_keeps_ledger_annotations(self) -> None:
        before = imported(lines(META, CONTEXT, snapshot()), PRICES, pr=10)
        before.review_posts = {"review": 13}
        more = imported(lines(META, CONTEXT, snapshot(output_tokens=500)), PRICES)
        result = parse_session_cost(reconcile(row_text(before), row_text(more)))
        self.assertEqual(result.review_posts, before.review_posts)
        self.assertEqual(result.prs, [10])
        self.assertEqual(result.total, more.total)

    def test_manual_push_is_explicit_idempotent_and_monotone(self) -> None:
        with tempfile.TemporaryDirectory() as base:
            clone = Clone(Path(base))
            script = clone.root / ".claude/costs/import_codex.py"
            shutil.copy(COSTS / "prices.json", script.parent)

            def submit(output: int, *args: str) -> subprocess.CompletedProcess:
                return subprocess.run(
                    ["python3", str(script), "-", *args], env=clone.env(), cwd=clone.root, text=True,
                    input=lines(META, CONTEXT, {"text": "private text"}, snapshot(output_tokens=output)),
                    capture_output=True, check=False)

            preview = submit(300)
            self.assertEqual(preview.returncode, 0, preview.stderr)
            self.assertNotIn("private text", preview.stdout)
            self.assertEqual(clone.git("ls-remote", "origin", "cost-ledger"), "")
            for output in (300, 300, 400):
                result = submit(output, "--append")
                self.assertEqual(result.returncode, 0, result.stderr)
            self.assertNotEqual(submit(300, "--append").returncode, 0)
            self.assertEqual(clone.git("rev-list", "--count", "origin/cost-ledger"), "2")
            path = clone.git("ls-tree", "-r", "--name-only", "origin/cost-ledger")
            self.assertTrue(path.endswith("/2026-12/feature/1/codex-test.json"))
            final = clone.git("show", "origin/cost-ledger:" + path)
            self.assertEqual(parse_session_cost(final).total.output_tokens, 400)
            self.assertNotIn("private text", final)


if __name__ == "__main__":
    unittest.main()
