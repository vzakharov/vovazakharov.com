#!/usr/bin/env python3
"""What each compaction cost: the re-orientation after its boundary and the
re-reads charged to it, from `test_pricing.py`'s records and rate table, where
each `step` costs $10.

Run by path (`python3 .claude/costs/test_compactions.py`), as `scripts/vet.sh`
does, which puts this directory on `sys.path` for `lib`.
"""

from __future__ import annotations

import unittest

from test_pricing import EDIT, MARK, READ, ROOT, boundary, call, result, step, summarise, summary, t


class WhatEachCompactionCost(unittest.TestCase):
    def test_opens_a_re_orientation_at_each_boundary(self) -> None:
        cost = summarise(
            [
                step(1, EDIT),
                boundary(10, pre=230_043, trigger="auto"),
                summary("s" * 1500),
                step(11),
                step(12, EDIT),
                boundary(20),
                summary("ss"),
                step(21),
                step(22),
                step(23, stop="end_turn"),
            ]
        )
        first, second = cost.compactions
        self.assertEqual((first.at, first.trigger, first.compacted_from), (t(10), "auto", 230_043))
        self.assertEqual(first.summary_chars, 1500)
        self.assertEqual(first.reorientation.ended_at, t(12))
        self.assertEqual(first.reorientation.spend.responses, 1)
        self.assertEqual(second.reorientation.ended_by, "end_turn")
        self.assertEqual(second.reorientation.spend.responses, 2)

    def test_ends_a_re_orientation_at_a_mark_made_after_its_boundary(self) -> None:
        cost = summarise([step(1, MARK), boundary(10), step(11), step(12, MARK), step(13, EDIT)])
        reorientation = cost.compactions[0].reorientation
        self.assertEqual((reorientation.ended_by, reorientation.ended_at), ("oriented", t(12)))
        self.assertEqual(reorientation.spend.responses, 1)

    def test_cuts_a_phase_that_never_acted_off_at_the_next_boundary(self) -> None:
        cost = summarise([step(1), boundary(10), step(11), boundary(20), step(21, EDIT)])
        assert cost.orientation is not None
        self.assertEqual(cost.orientation.spend.responses, 1)
        self.assertIsNone(cost.compactions[0].reorientation.ended_by)
        self.assertEqual(cost.compactions[0].reorientation.spend.responses, 1)

    def test_charges_a_re_read_to_the_latest_boundary_before_it(self) -> None:
        cost = summarise(
            [
                step(1, READ),
                boundary(10),
                step(11, EDIT),
                boundary(20),
                step(21),
                step(40, READ),
            ]
        )
        first, second = cost.compactions
        self.assertEqual(first.rereads.calls, 0)
        self.assertEqual(second.rereads.calls, 1)
        self.assertEqual(second.rereads.by_tool, {"Read": 1})

    def test_counts_no_re_read_of_a_file_written_since_it_was_read(self) -> None:
        edit_b = call("Edit", file_path=f"{ROOT}/lib/b.py", old_string="x", new_string="y")
        cost = summarise([step(1, READ), step(2, edit_b), boundary(10), step(11, READ)])
        self.assertEqual(cost.compactions[0].rereads.calls, 0)

    def test_counts_a_repeated_command_once_per_boundary(self) -> None:
        status = call("Bash", command="git status", description="Show the tree")
        again = call("Bash", id="toolu_again", command="git status", description="Check again")
        cost = summarise([step(1, status), boundary(10), step(11, again), step(12, again)])
        self.assertEqual(cost.compactions[0].rereads.by_tool, {"Bash": 1})

    def test_estimates_a_re_read_by_its_share_of_the_cache_write_it_arrived_in(self) -> None:
        other = call("Grep", id="toolu_other", pattern="x")
        cost = summarise(
            [
                step(1, READ),
                boundary(10),
                step(11, READ, other),
                result("toolu_read", "r" * 300),
                result("toolu_other", "g" * 100),
                step(12, write_1h=1_000_000),
                step(13),
                step(14),
            ]
        )
        rereads = cost.compactions[0].rereads
        self.assertEqual(rereads.estimated_tokens, 750_000)
        # One 1-hour write at $4/M, then a read at $0.5/M on each of two later
        # responses.
        self.assertAlmostEqual(rereads.estimated_usd, 0.75 * (4 + 2 * 0.5))


if __name__ == "__main__":
    unittest.main()
