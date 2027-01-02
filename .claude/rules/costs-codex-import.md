---
description: Importing a hand-fed Codex usage export into the cost ledger — what to feed import_codex.py, how a row is extended, and how cache writes and speed tiers are priced
paths:
  - .claude/costs/import_codex.py
  - .claude/costs/test_import_codex.py
---

# Import a Codex session

Keep the JSONL export outside git. Preview one thread's row, then add `--append`
to push it directly to `origin/cost-ledger`. Message text, tool arguments and
local paths stay on your machine.

```sh
python3 .claude/costs/import_codex.py ~/rollout.jsonl --branch codex/island-water --pr 307
```

For a rollout, override the starting branch with `--branch` if the work moved.
For `thread/tokenUsage/updated` notifications or their params, supply the
missing metadata and pass one record per line.

```sh
python3 .claude/costs/import_codex.py - --model gpt-6.3-astra --branch codex/island-water --at 2026-12-15T12:00:00Z <<'EOF'
{"threadId":"example","tokenUsage":{"total":{"inputTokens":1000,"cachedInputTokens":400,"cacheWriteInputTokens":100,"outputTokens":300,"reasoningOutputTokens":120}}}
EOF
```

- Each increase in a rollout or notification total counts as one response. A
  single snapshot prices the whole thread at one rate. Include all model changes
  for a mixed thread.
- Each `codex exec --json` turn reports an increment. Include the stream once
  from `thread.started`, with `--model`, `--branch` and `--at` as above.
- Import each agent thread separately. To extend a row, resubmit the complete
  export with the same branch and price table. The ledger rejects an earlier end
  time or a drop in any rate's token counts, even on a push retry.
- Input includes cache reads and writes. The default write lifetime is 30
  minutes. Use `--ttl 12h` for extended caching. Missing write counts produce a
  warning. A missing tier means standard, `priority` means fast, and
  `--speed fast` sets the whole export to fast. Rates come from the
  [OpenAI pricing table](https://developers.openai.com/api/docs/pricing/).

**A Claude row never carries the Codex fields.** `cacheWrite30mTokens` and
`cacheWrite12hTokens` are written only when non-zero (`Tally.KEY_ORDER`), and a
price entry needs only its own provider's write rates (`lib/prices.py`), so the
`Stop` hook's rows stay byte-identical to the source's. `append_row`'s
`reconcile` is this script's alone; every other writer passes none.

For a read-only tree total or a visible-history estimate, follow the
[Codex usage and replay guide](../costs/replay/README.md). Only measured exports
are eligible for this import path.
