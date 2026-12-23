---
description: Recording a Codex session's costs, description, human hours and contribution counts
paths:
  - .claude/costs/import_codex.py
  - .claude/costs/test_import_codex.py
---

# Import a Codex session

Keep the JSONL export outside git. The ledger publishes the subject and staffing
reasons alongside the counts, so omit private details. Check the current roles
and grades before estimating.

```sh
python3 .claude/costs/ledger.py fetch
python3 .claude/costs/estimate.py rates
```

## Describe and price the same work

Follow the [human-hour rules](costs-estimates.md) for every thread. The subject
names the result as a conventional commit in at most 72 characters. Omit a scope
that would just repeat the branch. For each role and grade, justify the hours,
specialty and seniority in at most 280 characters. The `added` roles in the
rates table specify the work and required grade. Count each person's share once
across the parent and delegated threads. Estimate human effort independently of
model speed or retries.

```sh
python3 .claude/costs/import_codex.py ~/rollout.jsonl \
  --branch codex/island-water --pr 307 \
  --subject "fix: stabilize water reflections at the shore" \
  --part 2 senior graphics-programmer "A shader specialist needs two hours to trace the ray cutoff across both rendering paths." \
  --part 1 middle qa "The fixed viewpoints let one tester verify shoreline crossings on both paths in an hour."
```

The preview merges the export with the last fetched copy of
`origin/cost-ledger`. Check `estimate.subjectLine`, `estimate.parts`,
`operatorWords` and `branchLines`. Add `--append` to fetch again, merge any
concurrent changes and push the row. Run
`python3 .claude/costs/check_estimates.py` on the work branch. To check a
specific thread after the push, use
`python3 .claude/costs/estimate.py show --session "codex-$thread_id"`.

- A rollout counts each `event_msg` user message once. Check that the total
  covers only the operator's words. For wrapped messages, delegated tasks or
  counter-only exports, supply `--chat-words N` using the thread's human
  messages and `lib.words.count_words`. Exclude injected context and parent
  briefs. Use zero only when there were no human words.
- Before importing, [record human posts](costs-report.md) from exported reviews
  and board threads. Pipe a JSON map of post IDs to bodies to
  `python3 .claude/costs/post_words.py --session "codex-$thread_id"`, adding
  `--kind thread` for board comments.
- Import after committing the work. The line count uses the committed diff from
  the merge base with `origin/main`, excluding session copies. From another
  branch or a detached checkout, give `--work-head <commit>` for the session's
  last revision. The original branch name still goes in `--branch`.
- To revise an estimate or fill missing fields, resubmit the subject and all
  parts, even at unchanged usage. A cost-only import preserves existing
  annotations but leaves new rows incomplete. If usage is unavailable, report
  the gap and the work estimate separately. Never manufacture counters from a
  transcript.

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
