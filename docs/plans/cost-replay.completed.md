# Replay the visible cost of a Codex session

> is it possible to scriptify this so there's no agent reasoning involved in the
> calculation, and so that further sessions can use this?

The script owns the counting, cache assumptions, rate lookup and arithmetic. The
Cloud host supplies thread pages. A terminal can replay a saved count file
without access to Codex. Keep private history, session identifiers and generated
reports out of the public branch.

## DRY notes

Use the existing price table, rate lookup and billing arithmetic. Keep the
measured export importer independent. The transcript reader cannot see hidden
messages, token receipts or cache state, so it only produces scenarios. Use a
single deterministic collector for main and child threads. Keep the collector in
the host so text and media never enter shell commands.

## Verification

- Exercise pagination, descendants, duplicate records, compactions, timeouts,
  pricing errors and incomplete history with synthetic fixtures.
- Replay the earlier saved counts, then collect a real conversation from
  scratch. Explain any differences and check that the ledger remains untouched.

## Results

The local preview reuses the measured importer. The optional app server path
reports missing access on this host. The Cloud collector was exercised on a live
conversation and again with saved history. Smaller retry pages recovered more
visible text from otherwise clipped items, which changed the price while leaving
the event sequence and number of simulated requests intact.

The saved counts reproduce the original calculation. All 384 cost tests and the
reference tokenizer check passed. The six interactive totals matched the CLI,
including at phone widths. Session data stayed out of Git.
