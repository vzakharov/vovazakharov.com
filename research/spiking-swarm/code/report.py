"""Turn results.jsonl into the paper's table bodies and plot data, in ../generated/."""

import argparse
import json
from pathlib import Path
from statistics import mean, stdev

from masks import SHARES, mask_seeds

HERE = Path(__file__).parent
OUT = HERE.parent / "generated"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="compare without writing")
check = parser.parse_args().check
rows = [json.loads(line) for line in (HERE / "results.jsonl").read_text().splitlines()]


def pick(**want):
    """The rows whose facts include every one of `want`; undamaged runs only when asked for."""
    want = {"healthy": 0, "known": 0, "newest": 0} | want
    found = [r for r in rows if all(r.get(k, 0) == v for k, v in want.items())]
    if not found:
        raise ValueError(f"No measurements for {want}")
    return found


def spread(values, digits=1):
    """Mean and standard deviation, or the one value every draw gave."""
    mid = f"{mean(values):.{digits}f}"
    return f"{mid}~\\textpm~{stdev(values):.{digits}f}" if len(set(values)) > 1 else mid


def line(label, found, *more):
    """One table row: correct, agreement, whatever columns `more` adds, number of draws."""
    cells = [spread([100 * r[k] for r in found]) for k in ("right", "same")]
    cells += [spread([r[k] for r in found], digits) for k, digits in more]
    return " & ".join([label, *cells, str(len(found))]) + r" \\"


def heading(text, columns):
    text = text.replace("%", r"\%")
    return rf"\addlinespace \multicolumn{{{columns}}}{{l}}{{\emph{{{text}}}}} \\"


def write(name, lines):
    path = OUT / name
    content = "\n".join(lines) + "\n"
    if check:
        if not path.is_file() or path.read_text() != content:
            raise SystemExit(f"Stale {path}. Run {HERE / 'report.py'} to regenerate.")
    else:
        path.write_text(content)


def live(share):
    """Every divisor must be compared on exactly the same damage masks."""
    found = pick(exp="live", share=share, k=3)
    expected = list(mask_seeds(share))
    baselines = [pick(exp="dead", share=share, k=3, homeo=h) for h in (0, 1)]
    for group in [found, *baselines]:
        if sorted(r["seed"] for r in group) != expected:
            raise ValueError(f"Unpaired three-copy runs at {share:.0%} dead")
    return found


def ordinary():
    ppl = ("ppl", 1)
    out = [line("Healthy", pick(exp="dead", healthy=1)[:1], ppl)]
    for share in (0.1, 0.3):
        out.append(heading(f"{share:.0%} of machines dead", 5))
        for k, copies in ((1, "One copy"), (3, "Three copies")):
            for homeo, rule in ((0, ""), (1, ", homeostasis")):
                label = "Three copies, divide by three" if k == 3 and not homeo else copies + rule
                out.append(line(label, pick(exp="dead", share=share, k=k, homeo=homeo), ppl))
        out.append(line("Three copies, average survivors", live(share), ppl))
    for share in (0.1, 0.3):
        out.append(heading(f"{share:.0%} of machines lying", 5))
        for k, hebb, label in ((1, 0, "One copy"), (3, 0, "Three copies"), (3, 1, "Three copies, covariance weights")):
            out.append(line(label, pick(exp="liars", share=share, k=k, hebb=hebb), ppl))
    for share in (0.1, 0.3):
        out.append(heading(f"{share:.0%} of pieces gone for good", 5))
        for relearned, label in ((0, "One copy"), (1, "One copy, layers relearn")):
            out.append(line(label, pick(exp="relearn", share=share, relearned=relearned), ppl))
    write("ordinary.tex", out)


def settled():
    out = [line("Healthy, ordinary numbers", pick(exp="settled", healthy=1)[:1])]
    for facts, label in (
        (dict(k=1), "Spikes, all machines up"),
        (dict(k=3, homeo=0), r"Spikes, 30\% dead, divide by three"),
        (dict(k=3, homeo=1), r"Spikes, 30\% dead, homeostasis"),
        (dict(k=3, known=1), r"Spikes, 30\% dead, average survivors"),
    ):
        out.append(line(label, pick(exp="settled", **facts)))
    write("settled.tex", out)


SWARMS = {
    "free": (dict(k=1), "Nothing lost, one copy"),
    "one": (dict(loss=0.1, k=1), "One copy, increments"),
    "steps": (dict(loss=0.1, k=3), "Three copies, increments"),
    "leak": (dict(loss=0.1, k=3, leak=0.05, homeo=1), "Three copies, increments, leak, homeostasis"),
    "totals": (dict(loss=0.1, k=3, total=1), "Three copies, running totals"),
    "any": (dict(loss=0.1, k=3, total=1, newest=1), "Three copies, newest total from any copy"),
    "dead": (dict(loss=0.1, k=3, total=1, dead=0.3), "Divide by three"),
    "mended": (dict(loss=0.1, k=3, total=1, dead=0.3, homeo=1), "Homeostasis"),
    "known": (dict(loss=0.1, k=3, total=1, dead=0.3, known=1), "Average survivors"),
    "newest": (dict(loss=0.1, k=3, total=1, dead=0.3, newest=1), "Newest total from any copy"),
}


def swarm_rows(key):
    facts = dict(loss=0.0, leak=0.0, dead=0.0, homeo=0, total=0) | SWARMS[key][0]
    return pick(exp="swarm", **facts)


def swarms():
    more = (("ticks", 0), ("per_neuron", 1))
    healthy = pick(exp="swarm", healthy=1)
    first = {r["seed"]: r for r in healthy}
    right = spread([100 * r["right"] for r in first.values()])
    out = [f"Healthy, ordinary numbers & {right} & 100.0 & -- & -- & {len(first)} \\\\"]
    out.append(heading("Nothing lost", 6))
    out.append(line("One spike per round", pick(exp="chatter"), *more))
    out.append(line("Bursts", swarm_rows("free"), *more))
    out.append(heading("10% of messages lost", 6))
    out += [line(SWARMS[k][1], swarm_rows(k), *more) for k in ("one", "steps", "leak", "totals", "any")]
    out.append(heading("10% of messages lost, 30% of machines dead, three copies, running totals", 6))
    out += [line(SWARMS[k][1], swarm_rows(k), *more) for k in ("dead", "mended", "known", "newest")]
    write("swarms.tex", out)


def sweep():
    """Agreement and correctness against the share of machines dead."""
    names = [(k, h) for k in (1, 3) for h in (0, 1)] + [(3, "live")]
    head = ["share"] + [f"{m}{k}{h}{s}" for k, h in names for m in ("same", "right") for s in ("", "sd")]
    base = 100 * pick(exp="dead", healthy=1)[0]["right"]
    out = [" ".join(head), " ".join(["0"] + ["100", "0", f"{base:.2f}", "0"] * len(names))]
    for share in SHARES:
        cells = [f"{100 * share:.0f}"]
        for k, h in names:
            found = live(share) if h == "live" else pick(exp="dead", share=share, k=k, homeo=h)
            for m in ("same", "right"):
                v = [100 * r[m] for r in found]
                cells += [f"{mean(v):.2f}", f"{stdev(v):.2f}"]
        out.append(" ".join(cells))
    write("sweep.dat", out)


def course():
    """Agreement in every round, averaged over the draws; a settled run holds its last value."""
    curves = {}
    for key in ("free", "steps", "leak", "totals", "mended"):
        traces = [[100 * same for _, same in r["trace"]] for r in swarm_rows(key)]
        curves[key] = [mean(t[min(i, len(t) - 1)] for t in traces) for i in range(100)]
    out = ["round " + " ".join(curves)]
    out += [f"{i + 1} " + " ".join(f"{c[i]:.2f}" for c in curves.values()) for i in range(100)]
    write("course.dat", out)


if not check:
    OUT.mkdir(exist_ok=True)
for part in (ordinary, settled, swarms, sweep, course):
    part()
for key in SWARMS:
    last = [max(i + 1 for i, (fired, _) in enumerate(r["trace"]) if fired) for r in swarm_rows(key)]
    print(f"{key}: last message sent in round {last}")
