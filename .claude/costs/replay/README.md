# Codex session costs

All three paths are read-only with respect to the ledger. None invokes a model
to interpret text or calculate prices. Run from the repository root with Python
3.10+ and Git. Use the [import guide](../../rules/costs-codex-import.md) to file
measured counters.

## Local Codex

```sh
python3 .claude/costs/codex_usage.py
python3 .claude/costs/codex_usage.py --thread "$thread_id" --only-thread
python3 .claude/costs/codex_usage.py --thread "$thread_id" --server
```

By default the command uses `CODEX_THREAD_ID` and looks in
`$CODEX_HOME/sessions` (normally `~/.codex/sessions`). It indexes the first line
of local rollout files to follow parent links. Only the selected root and its
descendants are priced. Unavailable, archived and unlinked children cannot
contribute. Use `--only-thread` to skip the header scan.

The first two commands use the importer's measured counters and rates. A missing
or ambiguous selected rollout, missing counters or unknown rate stops the
report. Review the warnings for unreported cache writes. Use `--ttl 12h` for
extended writes. The default is 30 minutes.

The optional `--server` mode starts the installed `codex app-server` and
requests `account/usage/read` with that thread ID. It uses the CLI's own login
and may contact the service. It requires a compatible CLI and account. Native
USD, estimated USD and credits are separate fields. A null value means unknown.
This command never adds account-wide spending or child estimates to the result.
The server may not expose usage in Cloud.

## Cloud with visible thread history

Use this when an estimate is wanted and counters are unavailable. A shell cannot
call the Codex app's `read_thread` tool. In a trusted checkout, run this
launcher once in the Codex `functions.exec` host. Review the collector before
executing it on an unfamiliar branch. The host supplies the history and runs the
script. It does no pricing by judgment.

```js
// @exec: {"yield_time_ms": 1000}
const source = await tools.exec_command({
  cmd: 'cat .claude/costs/replay/collect.cjs',
  max_output_tokens: 16000,
});
if (source.exit_code !== 0) throw Error('Cannot read collector');
const m = { exports: {} };
Function('module', source.output)(m);
text(await m.exports.run(tools));
```

The root defaults to `CODEX_THREAD_ID`. Optional second argument
`{through: Date.parse('2026-01-30T12:00:00Z') / 1000}` sets an inclusive cutoff
in Unix seconds. You can also supply `threadId`, `workdir` and an `onProgress`
callback that receives counts. For a large run, wait for the cell to finish. The
API can take several minutes to return hundreds of pages.

The collector follows only agent starts in included turns. It reads all pages,
visits each child once, and rejects duplicate item IDs within a turn and
repeated cursors. It excludes active, failed, interrupted and later turns. Run
it in a subsequent turn to include the last completed one. Each run is a new
snapshot. Never sum successive snapshots of the same session.

The first capture downloads the pinned `js-tiktoken@1.0.21` npm tarball. Only
the o200k_base data member is read. Its SHA-256 is checked on every load. No npm
code is executed. Counting happens in the tools host. The collector writes
anonymous labels, UTC times, counts and model identifiers under ignored
`tmp/codex-costs/run.*`. It discards transcript text, tool content, agent names
and thread IDs. Keep this directory private.

## Offline replay

The launcher saves `history-counts.json`, `prices.json`, an interactive
`report.html`, a machine-readable `report.json` and per-turn `turns.csv`. Use
the returned directory as `$run`. To replay a saved snapshot, including an older
count file, run the following command.

```sh
python3 .claude/costs/estimate_codex.py "$run/history-counts.json" \
  --prices "$run/prices.json" --reuse 0.95 \
  --csv "$run/alternate.csv" --html "$run/alternate.html"
```

Omit `--prices` to use the checkout's price table. A missing root model or
unsupported model stops pricing and leaves the counts available. Use `--model`
to set an explicit model for all threads. The collector uses the reported thread
model throughout, inheriting a missing child model from its parent. Tier
defaults to standard. `--through` accepts an ISO timestamp with an offset for
filtering saved turns. See `--help` for the other assumptions.

### Reading the scenarios

- Each event records kind, visible input and output tokens, whether the previous
  tool action was adjacent, and an output flag (0 ordinary, 1 clipped, 2 encoded
  data omitted). Commands and tool inputs count as model output. Results enter
  the next request. The collector strips the shell wrapper and long encoded runs
  from base64 command output.
- Every visible reply and each group of adjacent tool actions count as one
  request. Splitting tools tests a different request boundary. Both are
  approximations. The host may expand or hide commands.
- Only a prefix already submitted as input can be reused. Each thread has
  independent context. A gap at least as long as the assumed cache lifetime
  makes the next request rewrite retained context. Compaction resets context to
  the configured base and summary. Only gaps between turns are visible.
- Defaults assume full reuse of eligible text, 30-minute writes for other input
  and no extra hidden tokens. The alternatives vary cache expiry, reuse, write
  lifetime and request grouping. These are sensitivity tests.
- Check coverage for skipped turns, missing child links, preview-only items
  (`missing`), clipped content, encoded data and assumed models. The tokenizer
  approximates text only. Hidden instructions and reasoning, inherited prompts,
  images and audio can change actual usage. Subscription charges and weekly
  quota usage cannot be derived from this report.

## Tests

```sh
python3 -m unittest discover -s .claude/costs -p 'test*codex*.py'
```

The tests use synthetic sessions and Node 22+ for the collector. Set
`CODEX_TEST_VOCAB=tmp/codex-costs/o200k_base.js` after the first capture to
include the reference tokenizer check.
