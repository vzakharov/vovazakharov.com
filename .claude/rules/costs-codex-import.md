---
description: Recording a Codex session's costs, description, human hours and contribution counts
paths:
  - .claude/costs/import_codex.py
  - .claude/costs/test_import_codex.py
---

# Import a Codex session

Keep the JSONL export outside git. The importer publishes aggregate counts and
the description and reasons you supply. Leave private details out of them. Check
the current roles and grades before writing the estimate.

```sh
python3 .claude/costs/ledger.py fetch
python3 .claude/costs/estimate.py rates
```

## Describe and price the same work

Follow the [human-hour rules](costs-estimates.md) for every thread. The subject
names the result as a conventional commit in at most 72 characters. Omit a scope
that would just repeat the branch. For each role and grade, justify the hours,
specialty and seniority in at most 280 characters. The `added` roles in the
rates table specify the work and required grade. A task can take several people.
Count each person's share once across the parent and delegated threads. Size the
work independently of model speed or retries.

```sh
python3 .claude/costs/import_codex.py ~/rollout.jsonl \
  --branch codex/island-water --pr 307 \
  --subject "fix: stabilize water reflections at the shore" \
  --part 2 senior graphics-programmer "Two hours covers tracing the ray cutoff and comparing shader paths at low angles." \
  --part 1 middle qa "A tester can check the fixed viewpoints and shoreline crossings in an hour."
```

Check the preview, including `estimate.subjectLine`, `estimate.parts`,
`operatorWords` and `branchLines`. Add `--append` to that same command to push
the row to `origin/cost-ledger`. Run `python3 .claude/costs/check_estimates.py`
on the work branch. To check a specific thread after the push, use
`python3 .claude/costs/estimate.py show --session "codex-$thread_id"`.

- A rollout counts each `event_msg` user message once. Check that the total
  covers only the operator's words. For wrapped messages, delegated tasks or
  counter-only exports, supply `--chat-words N` using the thread's human
  messages and `lib.words.count_words`. Exclude injected context and parent
  briefs. Use zero only when there were no human words. For exported reviews and
  board comments, [record the posts](costs-report.md) before the import. Pipe
  the map of post IDs to bodies to
  `python3 .claude/costs/post_words.py --session "codex-$thread_id"`, adding
  `--kind thread` for board comments.
- Import after committing the work. The line count uses the committed diff from
  the merge base with `origin/main`, excluding session copies. From another
  branch or a detached checkout, give `--work-head <commit>` for the session's
  last revision. The original branch name still goes in `--branch`.
- When scope changes, resubmit the full subject and parts. You can also add
  missing details to an existing row this way at unchanged usage. Older
  cost-only commands preserve existing annotations but cannot complete a new
  row. If usage is unavailable, report the gap and the work estimate separately.
  Never manufacture counters from a transcript.

## Usage sources

For a rollout, override the starting branch with `--branch` if the work moved.
For `thread/tokenUsage/updated` notifications or their params, supply the
missing metadata and pass one record per line. This pricing-only example uses
synthetic data. For a real import add the work details above.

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
