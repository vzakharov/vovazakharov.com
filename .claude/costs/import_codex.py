#!/usr/bin/env python3
"""Price one hand-fed Codex thread. Only --append writes the cost ledger."""

from __future__ import annotations

import argparse
import re
import sys
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from lib.ledger_branch import LedgerError, append_row, run
from lib.prices import PriceTable, parse_prices, rate_key
from lib.rows import SessionCost, parse_session_cost, row_text
from lib.shape import ShapeError, camel, json_lines, read_count, read_object, read_string, required
from lib.tally import BILLED_AT, Tally, billable_tokens, cost_of


def instant(text: Optional[str], where: str) -> str:
    if not text:
        raise ShapeError(f"{where}: timestamp missing, supply --at with a UTC offset")
    try:
        value = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if value.tzinfo is None:
            raise ValueError
        return value.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")
    except ValueError as error:
        raise ShapeError(f"{where}: expected an ISO timestamp with UTC offset") from error


def counters(usage: dict, ttl: str, where: str) -> Tally:
    """Codex includes reads and writes in input, and reasoning in output."""
    def count(name: str, optional: bool = False) -> int:
        key = camel(name) if "inputTokens" in usage else name
        if optional and key not in usage:
            return 0
        value = required(read_count, usage, key, where)
        if value < 0:
            raise ShapeError(f"{where}: negative {key}")
        return value

    inputs = count("input_tokens")
    outputs = count("output_tokens")
    reads = count("cached_input_tokens")
    writes = count("cache_write_input_tokens", optional=True)
    thinking = count("reasoning_output_tokens", optional=True)
    if inputs < reads + writes or outputs < thinking:
        raise ShapeError(f"{where}: cache or reasoning counts exceed their parent")
    return Tally(
        input_tokens=inputs - reads - writes,
        output_tokens=outputs,
        thinking_tokens=thinking,
        cache_read_tokens=reads,
        cache_write_30m_tokens=writes if ttl == "30m" else 0,
        cache_write_12h_tokens=writes if ttl == "12h" else 0,
    )


def difference(current: Tally, previous: Tally, where: str) -> Tally:
    delta = Tally()
    for name in (*BILLED_AT, "thinking_tokens"):
        change = getattr(current, name) - getattr(previous, name)
        if change < 0:
            raise ShapeError(f"{where}: {name} regressed, use one complete thread in chronological order")
        setattr(delta, name, change)
    return delta


def imported(text: str, prices: PriceTable, *, branch: Optional[str] = None,
             model: Optional[str] = None, speed: Optional[str] = None, ttl: str = "30m",
             at: Optional[str] = None, pr: Optional[int] = None) -> SessionCost:
    thread = first = last = mode = None
    previous = Tally()
    total = Tally()
    by_rate = {}
    warnings = set()
    context_model = tier = None
    for where, _, record in json_lines(text, "Codex"):
        if not isinstance(record, dict):
            raise ShapeError(f"{where}: expected a JSON object")
        event = record.get("type")
        identity = usage = None
        cumulative = True
        if event == "session_meta":
            payload = required(read_object, record, "payload", where)
            identity = required(read_string, payload, "id", where)
            git = read_object(payload, "git", where) or {}
            branch = branch or read_string(git, "branch", where)
        elif event == "turn_context":
            payload = required(read_object, record, "payload", where)
            context_model = read_string(payload, "model", where)
            tier = read_string(payload, "service_tier", where)
        elif event == "event_msg":
            payload = required(read_object, record, "payload", where)
            if payload.get("type") == "token_count":
                info = read_object(payload, "info", where)
                if info is not None:
                    usage = required(read_object, info, "total_token_usage", where)
        elif record.get("method") == "thread/tokenUsage/updated" or "tokenUsage" in record:
            data = required(read_object, record, "params", where) if "method" in record else record
            identity = required(read_string, data, "threadId", where)
            usage = required(read_object, required(read_object, data, "tokenUsage", where), "total", where)
        elif event == "thread.started":
            identity = required(read_string, record, "thread_id", where)
        elif event == "turn.completed":
            usage = required(read_object, record, "usage", where)
            cumulative = False
        if identity is not None:
            if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}", identity):
                raise ShapeError(f"{where}: invalid thread id")
            if thread and identity != thread:
                raise ShapeError(f"{where}: mixed threads")
            thread = identity
        if usage is None:
            continue
        if not thread:
            raise ShapeError(f"{where}: missing thread id before usage")
        if mode is not None and cumulative != mode:
            raise ShapeError(f"{where}: cannot mix cumulative and incremental exports")
        mode = cumulative
        current = counters(usage, ttl, where)
        delta = difference(current, previous, where) if cumulative else current
        previous = current
        if not billable_tokens(delta):
            continue
        moment = instant(read_string(record, "timestamp", where) or at, where)
        if last and moment < last:
            raise ShapeError(f"{where}: usage arrived out of order")
        first = first or moment
        last = moment
        name = context_model or model
        if not name or not name.startswith("gpt-"):
            raise ShapeError(f"{where}: need an OpenAI model from turn_context or --model")
        service = speed or tier or "standard"
        service = {"priority": "fast", "default": "standard"}.get(service, service)
        key = rate_key(name, service)
        rates = prices.rates_for(name, service, delta.context_tokens())
        if rates is None:
            raise ShapeError(f"{where}: no rate for {key} in prices.json")
        if "cacheWriteInputTokens" not in usage and "cache_write_input_tokens" not in usage:
            warnings.add("Cache writes unreported. Non-cached input priced as ordinary input.")
        delta.responses = 1
        delta.cost_usd = cost_of(delta, rates)
        by_rate.setdefault(key, Tally()).add(delta)
        total.add(delta)

    if not total.responses:
        raise ShapeError("No usage counters. Message text alone cannot establish API cost.")
    if not branch or branch.startswith("-") or run("check-ref-format", f"refs/heads/{branch}").returncode:
        raise ShapeError("Supply a valid --branch or include session_meta.payload.git.branch")
    return SessionCost(
        session_id=f"codex-{thread}", branch=branch, cwd=None, opening_prompt=None,
        prs=[] if pr is None else [pr], url=None, operator=None, first_response_at=first,
        last_response_at=last, prices_as_of=prices.as_of, claude_code_total_usd=None,
        total=total, own_turns=replace(total), subagents=Tally(), by_rate=by_rate, warnings=sorted(warnings),
    )


def reconcile(before: str, incoming: str) -> str:
    """Retain the ledger's annotations when replacing a thread with a longer export."""
    old, new = parse_session_cost(before), parse_session_cost(incoming)
    if old.session_id != new.session_id or old.branch != new.branch:
        raise ShapeError("Thread already filed on another branch")
    for key, prior in old.by_rate.items():
        difference(new.by_rate.get(key, Tally()), prior, key)
    if not new.last_response_at or not old.last_response_at or not new.first_response_at or not old.first_response_at:
        raise ShapeError("Cannot compare undated snapshots")
    if new.last_response_at < old.last_response_at:
        raise ShapeError("The ledger already has a later snapshot")
    if new.prices_as_of != old.prices_as_of:
        raise ShapeError("A different price table would re-price the existing row")
    if new.total == old.total:
        return before if set(new.prs).issubset(old.prs) else row_text(replace(old, prs=sorted(set(old.prs + new.prs))))
    return row_text(replace(
        old, total=new.total, own_turns=new.own_turns, by_rate=new.by_rate,
        first_response_at=min(old.first_response_at, new.first_response_at),
        last_response_at=new.last_response_at, prices_as_of=new.prices_as_of,
        prs=sorted(set(old.prs + new.prs)), warnings=new.warnings,
    ))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=argparse.FileType("r", encoding="utf-8"), help="JSONL file or - for stdin")
    parser.add_argument("--branch")
    parser.add_argument("--model", help="fallback when the export lacks turn_context")
    parser.add_argument("--speed", choices=["standard", "fast"], help="override the recorded service tier")
    parser.add_argument("--ttl", choices=["30m", "12h"], default="30m", help="cache write lifetime")
    parser.add_argument("--at", help="fallback timestamp, including UTC offset")
    parser.add_argument("--pr", type=int)
    parser.add_argument("--append", action="store_true", help="push this row to origin/cost-ledger")
    args = parser.parse_args()
    try:
        prices = parse_prices(Path(__file__).with_name("prices.json").read_text(encoding="utf-8"))
        row = imported(args.export.read(), prices, branch=args.branch, model=args.model, speed=args.speed,
                       ttl=args.ttl, at=args.at, pr=args.pr)
        text = row_text(row)
        print(append_row(text, reconcile=reconcile) if args.append else text, end="\n" if args.append else "")
    except (ValueError, LedgerError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
