#!/usr/bin/env python3
"""Read-only local Codex usage. No model calls, history estimates or ledger writes."""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
from collections import defaultdict
from pathlib import Path
from threading import Timer

from import_codex import imported
from lib.prices import parse_prices
from lib.tally import Tally, billable_tokens


def rollout_tree(folder: Path, thread: str, children: bool):
    """Index just the session headers. Only open linked sessions for pricing."""
    files = defaultdict(list)
    descendants = defaultdict(list)
    pattern = "rollout-*.jsonl" if children else f"rollout-*-{thread}.jsonl"
    for path in sorted(folder.rglob(pattern)):
        with path.open(encoding="utf-8") as source:
            header = source.readline()
        if not header:
            continue
        try:
            first = json.loads(header)
        except json.JSONDecodeError:
            if path.name.endswith(f"-{thread}.jsonl"):
                raise ValueError("Invalid rollout header") from None
            continue
        if first.get("type") != "session_meta":
            continue
        metadata = first["payload"]
        identity = metadata["id"]
        files[identity].append(path)
        source = metadata.get("source")
        if children and isinstance(source, dict):
            agent = source.get("subagent") or source.get("subAgent")
            if isinstance(agent, dict):
                parent = agent.get("thread_spawn", {}).get("parent_thread_id")
                if parent:
                    descendants[parent].append(identity)

    queue = [thread]
    seen = set()
    for current in queue:
        if current in seen:
            raise ValueError("Duplicate or circular thread link")
        seen.add(current)
        if not files[current]:
            raise ValueError("No matching local rollout. For Cloud, see the Codex replay guide.")
        if len(files[current]) != 1:
            raise ValueError("Ambiguous rollout. Preview the complete export with import_codex.py.")
        yield current, files[current][0]
        queue.extend(descendants[current])


def measured(folder, thread, children, prices, ttl):
    total = Tally()
    rates, warnings = set(), set()
    threads = []
    for identity, path in rollout_tree(folder, thread, children):
        # The importer requires a valid ref even for a preview. This label is never filed.
        row = imported(path.read_text(encoding="utf-8"), prices, branch="preview", ttl=ttl)
        if row.session_id != f"codex-{identity}":
            raise ValueError("Rollout identity changed during preview")
        total.add(row.total)
        rates.update(row.by_rate)
        warnings.update(row.warnings)
        threads.append({"responses": row.total.responses, "usd": row.total.cost_usd})
    return {
        "kind": "measured token counters at API rates, not a subscription bill",
        "scope": "local rollout tree" if children else "one local thread",
        "prices_as_of": prices.as_of,
        "rates": sorted(rates),
        "ttl": ttl,
        "threads": len(threads),
        "responses": total.responses,
        "tokens": billable_tokens(total),
        "cached_input": total.cache_read_tokens,
        "write_input": total.cache_write_30m_tokens + total.cache_write_12h_tokens,
        "output": total.output_tokens,
        "main_usd": round(threads[0]["usd"], 6),
        "children_usd": round(sum(t["usd"] for t in threads[1:]), 6),
        "total_usd": round(total.cost_usd, 6),
        "warnings": sorted(warnings),
    }


def from_micros(value):
    return None if value is None else value / 1e6


def server_summary(usage, thread):
    """Keep unknown values null. Never substitute account totals for thread data."""
    if not usage or usage.get("threadId") != thread:
        raise ValueError("No matching thread usage returned by Codex")
    return {
        "kind": "Codex app server, one thread only",
        "native_usd": from_micros(usage.get("nativeUsageUsdMicros")),
        "estimated_usd": from_micros(usage.get("estimatedUsageUsdMicros")),
        "estimated_credits": from_micros(usage.get("estimatedUsageCreditsMicros")),
        "groups": [
            {
                k: group.get(k)
                for k in ("model", "speed", "inputTokens", "cachedInputTokens", "outputTokens", "totalTokens")
            }
            for group in usage.get("groups", [])
        ],
    }


def server(thread):
    # Explicit opt-in. The installed app server uses the user's normal Codex login.
    requests = [
        {
            "id": 1,
            "method": "initialize",
            "params": {
                "clientInfo": {"name": "usage_preview", "version": "1"},
                "capabilities": {"experimentalApi": True},
            },
        },
        {"method": "initialized"},
        {"id": 2, "method": "account/usage/read", "params": {"threadId": thread}},
    ]
    # Keep stdin open until the reply. Closing it cancels pending server work.
    with subprocess.Popen(
        ["codex", "app-server"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
    ) as process:
        timer = Timer(30, process.kill)
        timer.start()
        try:

            def send(message):
                process.stdin.write(json.dumps(message) + "\n")
                process.stdin.flush()

            send(requests[0])
            for line in process.stdout:
                reply = json.loads(line)
                if reply.get("id") not in (1, 2):
                    continue
                if "error" in reply:
                    code = reply["error"].get("code")
                    raise ValueError(f"Codex rejected thread usage ({code}). Check login and CLI support.")
                if reply["id"] == 1:
                    send(requests[1])
                    send(requests[2])
                else:
                    return server_summary(reply["result"].get("threadUsage"), thread)
            raise ValueError("The installed Codex app server did not return thread usage")
        finally:
            process.kill()
            timer.cancel()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--thread", default=os.environ.get("CODEX_THREAD_ID"))
    cli.add_argument("--ttl", choices=["30m", "12h"], help="Rollout write lifetime, default 30m")
    modes = cli.add_mutually_exclusive_group()
    modes.add_argument("--only-thread", action="store_true", help="Skip the local child header scan")
    modes.add_argument(
        "--server", action="store_true", help="Ask the signed-in Codex app server for this thread"
    )
    args = cli.parse_args()
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}", args.thread or ""):
        cli.error("Supply --thread or set CODEX_THREAD_ID")
    if args.server and args.ttl:
        cli.error("--ttl only applies to rollouts")
    try:
        if args.server:
            result = server(args.thread)
        else:
            folder = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "sessions"
            prices = parse_prices(Path(__file__).with_name("prices.json").read_text(encoding="utf-8"))
            result = measured(folder, args.thread, not args.only_thread, prices, args.ttl or "30m")
        print(json.dumps(result, indent=2))
    except (OSError, ValueError, KeyError, subprocess.TimeoutExpired) as error:
        cli.error(str(error))


if __name__ == "__main__":
    main()
