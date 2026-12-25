#!/usr/bin/env python3
"""Replay count-only Codex history at API rates. No measured usage or ledger writes."""

from __future__ import annotations

import argparse
import csv
import json
import re
from datetime import datetime, timezone
from itertools import groupby
from pathlib import Path

from lib.prices import PriceTable, parse_prices
from lib.tally import Tally, cost_of

PRICES = Path(__file__).with_name("prices.json")
CALLS = {"command", "tool", "edit"}


def buckets(events, split):
    """Emit new input, model output and tool result per simulated request."""
    incoming = output = returned = 0
    batch = False
    for kind, src, out, adjacent, flag in events:
        if (
            kind not in CALLS | {"reset", "user", "reply"}
            or any(type(v) is not int or v < 0 for v in (src, out, adjacent, flag))
            or adjacent > 1
            or flag > 2
        ):
            raise ValueError("Invalid visible event")
        if batch and (split or not adjacent or kind not in CALLS):
            yield incoming, output, returned
            incoming = output = returned = 0
            batch = False
        if kind == "reset":
            yield None
            incoming = 0
        elif kind == "user":
            incoming += src
        elif kind == "reply":
            yield incoming, out, 0
            incoming = 0
        else:
            batch = True
            output += out
            returned += src
    if batch:
        yield incoming, output, returned


def utc(t):
    return datetime.fromtimestamp(t, timezone.utc).isoformat()


def simulate(
    data,
    prices: PriceTable,
    *,
    model=None,
    tier="standard",
    ttl=30,
    reuse=1,
    split=False,
    base=0,
    inherited=0,
    summary=0,
    extra_output=0,
    write_fraction=1,
    ignore_gaps=False,
):
    """A prefix is eligible only after it has appeared as input once."""
    if not (0 <= reuse <= 1 and 0 <= write_fraction <= 1):
        raise ValueError("Fractions must be between zero and one")
    if min(base, inherited, summary, extra_output) < 0:
        raise ValueError("Negative token count")
    if ttl not in (30, 720):
        raise ValueError("Expected a 30 or 720 minute TTL")
    if data.get("format", "codex-visible-v1") != "codex-visible-v1" or not data.get("records"):
        raise ValueError("Expected visible Codex counts from completed turns")
    result = []
    records = sorted(data["records"], key=lambda x: (x["agent"], x["started"]))
    for agent, group in groupby(records, lambda r: r["agent"]):
        if not re.fullmatch(r"main|agent-\d+", agent):
            raise ValueError("Expected an anonymous agent label")
        context = base + (inherited if agent != "main" else 0)
        prefix, previous, prior_model = 0, None, None
        for row in group:
            name = model or row.get("model") or data.get("model")
            if not name or not name.startswith("gpt-") or not prices.rates_for(name, tier, 0):
                raise ValueError(f"No OpenAI rate for {name}/{tier}. Check --model or --prices.")
            start, end = row["started"], row["ended"]
            if end < start or (previous is not None and start < previous):
                raise ValueError("Invalid or overlapping turns for one thread")
            gap = None if previous is None else start - previous
            cold = not ignore_gaps and gap is not None and gap >= ttl * 60
            if cold or name != prior_model:
                prefix = 0
            previous, prior_model = end, name
            hits = writes = plain = outputs = requests = replay = resets = 0
            read_cost = new_cost = output_cost = 0.0
            for event in buckets(row["events"], split):
                if event is None:
                    context, prefix = base + summary, 0
                    resets += 1
                    continue
                new, generated, tool = event
                prompt = context + new
                rates = prices.rates_for(name, tier, prompt)
                read = prefix * reuse
                written = (prompt - read) * write_fraction
                ordinary = prompt - read - written
                charged = generated + extra_output
                read_cost += cost_of(Tally(cache_read_tokens=read), rates)
                new_cost += cost_of(
                    Tally(
                        input_tokens=ordinary,
                        cache_write_30m_tokens=written if ttl == 30 else 0,
                        cache_write_12h_tokens=written if ttl == 720 else 0,
                    ),
                    rates,
                )
                output_cost += cost_of(Tally(output_tokens=charged), rates)
                hits += read
                writes += written
                plain += ordinary
                replay += prefix
                outputs += charged
                requests += 1
                prefix = prompt
                context = prompt + generated + tool
            result.append(
                {
                    "agent": agent,
                    "model": name,
                    "start_utc": utc(start),
                    "end_utc": utc(end),
                    "gap_seconds": gap,
                    "cold_gap": int(cold),
                    "compactions": resets,
                    "requests": requests,
                    "input": hits + writes + plain,
                    "eligible": replay,
                    "read": hits,
                    "write": writes,
                    "plain": plain,
                    "output": outputs,
                    "reads_usd": read_cost,
                    "new_usd": new_cost,
                    "outputs_usd": output_cost,
                    "usd": read_cost + new_cost + output_cost,
                }
            )
    if not any(r["requests"] for r in result):
        raise ValueError("No visible responses")
    return sorted(result, key=lambda x: x["start_utc"])


def report(rows):
    def total(field):
        return sum(r[field] for r in rows)

    return {
        "total": total("usd"),
        "main": sum(r["usd"] for r in rows if r["agent"] == "main"),
        "agents": sum(r["usd"] for r in rows if r["agent"] != "main"),
        "requests": total("requests"),
        "gaps": total("cold_gap"),
        "compactions": total("compactions"),
        "input": total("input"),
        "reads": total("read"),
        "writes": total("write"),
        "plain": total("plain"),
        "output": total("output"),
        "reads_usd": total("reads_usd"),
        "new_usd": total("new_usd"),
        "outputs_usd": total("outputs_usd"),
    }


def scenarios(data, prices, *, html=None, **options):
    rows = simulate(data, prices, **options)
    coverage = {
        key: sum(r.get(key, 0) for r in data["records"])
        for key in ("items", "clipped", "missing", "media", "encodedMedia")
    }
    coverage.update({k: data.get(k) for k in ("skipped", "unlinked", "assumedModels")})
    variants = {
        "no_expiry": {"ignore_gaps": True},
        "reuse_95_percent": {"reuse": 0.95},
        "reuse_90_percent": {"reuse": 0.90},
        "ttl_12h": {"ttl": 720, "ignore_gaps": False},
        "split_tools": {"split": True},
    }
    alternatives = {
        key: simulate(data, prices, **{**options, **changes}) for key, changes in variants.items()
    }
    totals = {key: round(report(group)["total"], 4) for key, group in alternatives.items()}
    result = {
        "kind": "visible-history estimate in USD, not measured usage or a bill",
        "prices_as_of": prices.as_of,
        "models": sorted({r["model"] for r in rows}),
        "assumptions": options,
        "coverage": dict(
            coverage,
            turns=len(rows),
            threads=len({r["agent"] for r in rows}),
            through=max(r["end_utc"] for r in rows),
        ),
        "estimate": {k: round(v, 4) for k, v in report(rows).items()},
        "vary_one_assumption_usd": totals,
    }

    if html:
        write_html(html, result, {"selected": rows, **alternatives})
    return rows, result


def write_html(path, result, alternatives):
    """The offline viewer selects among the same precomputed Python results as the CLI."""
    view = {}
    for key, rows in alternatives.items():
        view[key] = {
            "summary": report(rows),
            "turns": [
                [row[k] for k in ("agent", "start_utc", "gap_seconds", "cold_gap", "requests", "usd")]
                for row in rows
            ],
        }
    payload = json.dumps([result, view], separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")
    template = PRICES.with_name("replay").joinpath("viewer.html").read_text(encoding="utf-8")
    with path.open("x", encoding="utf-8") as file:
        file.write(template.replace("/*REPORT*/ null", payload))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("counts", type=Path, help="history-counts.json from the Codex collector")
    cli.add_argument("--through", help="Only include turns completed by this ISO timestamp with UTC offset")
    cli.add_argument("--prices", type=Path, default=PRICES)
    cli.add_argument("--html", type=Path, help="New interactive offline report")
    cli.add_argument("--csv", type=Path, help="New per-turn scenario report")
    cli.add_argument("--model", help="Override the model for all threads")
    cli.add_argument("--tier", choices=["standard", "fast"], default="standard")
    cli.add_argument("--ttl", type=int, default=30, choices=[30, 720], help="Minutes")
    cli.add_argument("--reuse", type=float, default=1, help="Fraction of eligible prefix reused")
    cli.add_argument("--ignore-gaps", action="store_true", help="Keep rates but ignore timeouts")
    cli.add_argument("--split", action="store_true", help="One request per tool activity")
    cli.add_argument("--base", type=int, default=0, help="Fixed prefix per context")
    cli.add_argument("--inherited", type=int, default=0, help="Initial extra input per child")
    cli.add_argument("--summary", type=int, default=0, help="Input retained after compaction")
    cli.add_argument("--extra-output", type=int, default=0, help="Unretained output per request")
    cli.add_argument("--write-fraction", type=float, default=1, help="Share of new input priced as writes")
    options = vars(cli.parse_args())
    try:
        data = json.loads(options.pop("counts").read_text(encoding="utf-8"))
        through = options.pop("through")
        if through:
            cutoff = datetime.fromisoformat(through.replace("Z", "+00:00"))
            if cutoff.tzinfo is None:
                raise ValueError("--through needs a UTC offset")
            kept = [row for row in data["records"] if row["ended"] <= cutoff.timestamp()]
            data["skipped"] = (data.get("skipped") or 0) + len(data["records"]) - len(kept)
            data["records"] = kept
        prices = parse_prices(options.pop("prices").read_text(encoding="utf-8"))
        output = options.pop("csv")
        rows, summary = scenarios(data, prices, **options)
        if output:
            with output.open("x", encoding="utf-8", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=list(rows[0]))
                writer.writeheader()
                writer.writerows(rows)
        print(json.dumps(summary, indent=2))
    except (OSError, ValueError, TypeError, KeyError, AttributeError, OverflowError) as error:
        cli.error(str(error))


if __name__ == "__main__":
    main()
