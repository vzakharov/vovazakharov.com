"""Turn results.jsonl and bots.jsonl into the paper's table bodies and plot data, in ../generated/.

It also prints the figures the prose quotes that no table or plot shows.
"""

import re
import sys
from pathlib import Path
from statistics import mean, median

sys.path.append(str(Path(__file__).resolve().parents[2] / "shared"))
from tables import Report, heading, spread

report = Report(__file__, __doc__, logs=("results.jsonl", "bots.jsonl"))
pick, write = report.pick, report.write
OPENING = "There's something inside me"
LAPS = range(0, 161, 20)
TEACHERS = {
    "everyone": "Everyone who finishes",
    "podium": "First thirty",
    "winner": "Winner only",
    "scatter": "As many, picked at random",
    "friends": "One team, favorite words",
    "strangers": "One team, a new word every time",
}
SLOW_TEACHERS = ("everyone", "strangers")
ROUTE_COLUMNS = ("traffic", "spared", "away", "surprise")
LIMITS = (5, 3, 2, 1.5)


def cells(*values):
    return " & ".join(values) + r" \\"


def tex(text, room):
    """The first `room` characters of what the brain said, in whole words, as one line of TeX."""
    text = re.sub(r"\s+", " ", re.sub(r"\s*\n\s*", " / ", text)).strip()
    if len(text) > room:
        text = text[: room + 1].rsplit(" ", 1)[0].removesuffix(" /")
    return re.sub(r"([%&_#$])", r"\\\1", text)


def quality():
    (r,) = pick(exp="quality")
    print(f"ordinary {r['ordinary']:.3f}, spiking {r['spiking']:.3f}, same next token {r['same']:.0%}, {r['tokens']} tokens")


def traffic():
    settled = pick(exp="traffic", start="settled", need=1.0)
    thousands = lambda found: spread([r["spikes"] / 1000 for r in found], 0)
    out = [cells("Settled counts", thousands(settled), "100.0", "--")]
    for need, label in ((0.5, "Half a spike behind"), (1.0, "A whole spike behind")):
        out.append(heading(label, 4))
        for start, name in (("silence", "From silence"), ("last word", "From the last word")):
            found = pick(exp="traffic", start=start, need=need)
            main = spread([100 * r["main_kind"] for r in found])
            out.append(cells(name, thousands(found), main, f"{median(r['fixed'] + 1 for r in found):.0f}"))
    write("traffic.tex", out)

    curves = {
        f"{name}{part}": [mean(t) / 1000 for t in zip(*(r["per_tick"] for r in pick(exp="traffic", start=start, need=need)))]
        for start, name in (("silence", "silence"), ("last word", "word"))
        for need, part in ((0.5, "half"), (1.0, "whole"))
    }
    out = ["tick " + " ".join(curves)]
    out += [f"{i + 1} " + " ".join(f"{c[i]:.3f}" for c in curves.values()) for i in range(60)]
    write("ticks.dat", out)

    for k in ("minus", "sends_plus", "sends_minus", "silent"):
        print(f"settled, {k}: {mean(r[k] for r in settled):.1%} over {len(settled)} places")
    for r in pick(exp="traffic", start="silence"):
        print(f"place {r['place']} need {r['need']}: {r['by5']:.0%} start by tick 5, next tick {r['next_tick']:.0%}, fixed {r['fixed'] + 1}")
    for start in ("silence", "last word"):
        print(start, "fixed by tick", sorted(r["fixed"] + 1 for r in pick(exp="traffic", start=start, need=1.0)))


def roads():
    found = pick(exp="roads")
    half = sorted(n for r in found for n in r["half"])
    print(f"roads carrying half a gate's traffic: {half[0]} to {half[-1]}, median {median(half):.0f}, {len(half)} gates")
    for k in ("against", "flips"):
        print(f"traffic {k}: {mean(v for r in found for v in r[k]):.1%}")


def steering():
    goals = ("runner-up", "full stop")
    teams = {goal: sorted(r["team"] for r in pick(exp="steer", goal=goal)) for goal in goals}
    sizes = sorted({0, 1, *(t for team in teams.values() for t in team), 200})
    out = ["size runnerup fullstop"]
    for size in sizes:
        out.append(" ".join([str(size), *(f"{100 * mean(t <= size for t in teams[g]):.1f}" for g in goals)]))
    write("teams.dat", out)
    for goal in goals:
        print(f"{goal}: median {median(teams[goal])}, {teams[goal][0]} to {teams[goal][-1]}, {len(teams[goal])} places")
    for size in (100, 1000, 10_000):
        found = pick(exp="blind", size=size)
        print(f"{size} blind spikes: {sum(r['changed'] for r in found)} of {sum(r['places'] for r in found)} changed")

    texts = sorted({r["text"] for r in pick(exp="stops")})
    columns = [[(r["after"].strip(), str(r["team"])) for r in pick(exp="stops", text=t)] for t in texts]
    longest = max(len(c) for c in columns)
    rows = zip(*(c + [("", "")] * (longest - len(c)) for c in columns))
    write("stops.tex", [cells(*(cell for pair in row for cell in pair)) for row in rows])

    tokens = sorted(t for r in pick(exp="endings") for t in r["tokens"])
    print(f"sentence ends: median {median(tokens)} tokens, by 5 {mean(t <= 5 for t in tokens):.0%}, past 40 {mean(t > 40 for t in tokens):.0%}, {len(tokens)}")


def wear():
    out = []
    for eta in (0.3, 0.1):
        out.append(heading(f"Learning rate {eta}", 5))
        for who, label in TEACHERS.items():
            if eta == 0.1 and who not in SLOW_TEACHERS:
                continue
            found = pick(exp="wear", who=who, eta=eta, lap=160)
            first = pick(exp="wear", who=who, eta=eta, lap=160, seed=1)[0]
            said = tex(first["says"][len(OPENING):], 27)
            out.append(cells(label, f"{mean(r['taught'] for r in found) / 160:.0f}", spread([r["bent"] for r in found], 0), spread([r["surprise"] for r in found], 2), rf"\ldots{{}}{said}"))
    write("wear.tex", out)

    curves = {f"{who}{part}": [mean(r["surprise"] for r in pick(exp="wear", who=who, eta=eta, lap=lap)) for lap in LAPS]
              for eta, part, whose in ((0.3, "", TEACHERS), (0.1, "slow", SLOW_TEACHERS)) for who in whose}
    out = ["lap " + " ".join(curves)]
    out += [f"{lap} " + " ".join(f"{c[i]:.4f}" for c in curves.values()) for i, lap in enumerate(LAPS)]
    write("wear.dat", out)
    for r in pick(exp="wear", lap=160):
        print(f"{r['who']} {r['eta']} seed {r['seed']}: surprise {r['surprise']:.3f}, favorites {r['fond']:.1%}, bent {r['bent']}, says {r['says']!r}")


def route():
    kinds = {"slow": ("route", 0.1), "fast": ("route", 0.3), "redrawn": ("redrawn route", 0.3)}
    out = ["raced " + " ".join(f"{k}{name}" for name in kinds for k in ROUTE_COLUMNS)]
    for t in sorted({r["raced"] for r in pick(exp="route")}):
        row = [str(t)]
        for exp, eta in kinds.values():
            found = pick(exp=exp, eta=eta, raced=t)
            row += [f"{mean(r[k] for r in found):.3f}" for k in ROUTE_COLUMNS]
        out.append(" ".join(row))
    write("route.dat", out)
    for r in [*pick(exp="route"), *pick(exp="redrawn route")]:
        if r["raced"] in (60, 100, 150, 200):
            print(f"{r['exp']} {r['eta']} seed {r['seed']} raced {r['raced']}: traffic {r['traffic']:.1f}, away {r['away']:.1f}, surprise {r['surprise']:.2f}, says {r['says']!r}")


def closing():
    """Surprise with busy gates shut to racers, beside the same runs with every gate open."""

    def surprise(**want):
        return spread([r["surprise"] for r in pick(**want)], 2)

    teams = (("strangers", 80), ("strangers", 160), ("friends", 160))
    every_gate_open = rf"\multicolumn{{2}}{{c}}{{{surprise(exp='route', eta=0.3, raced=200)}}}"
    out = [cells("None", every_gate_open, *(surprise(exp="wear", who=who, eta=0.3, lap=lap) for who, lap in teams))]
    for limit in LIMITS:
        out.append(cells(
            str(limit),
            *(surprise(exp=f"shut route, then {then}", shut=limit, raced=200) for then in ("stay", "move")),
            *(surprise(exp="shut", who=who, shut=limit, lap=lap) for who, lap in teams),
        ))
    write("closing.tex", out)
    for limit in LIMITS:
        for then in ("stay", "move"):
            found = pick(exp=f"shut route, then {then}", shut=limit, raced=200)
            earlier = pick(exp=f"shut route, then {then}", shut=limit, raced=100)
            print(f"limit {limit}, then {then}: surprise {mean(r['surprise'] for r in earlier):.2f} after 100 words, {mean(r['surprise'] for r in found):.2f} after 200")
            print(f"limit {limit}, then {then}:{mean(r['closed'] for r in found):.0f} raced gates shut, {mean(r['moves'] for r in found):.0f} moves, says {[r['says'] for r in found]!r}")
        for who in ("everyone", "friends", "strangers"):
            found = pick(exp="shut", who=who, shut=limit, lap=160)
            print(f"limit {limit}, {who}: {mean(r['closed'] for r in found):.0f} gates shut, surprise {mean(r['surprise'] for r in found):.2f}")


def bots():
    tastes = ("busiest", "any", "quietest")
    out = []
    for traffic, label in ((1, "Normal traffic"), (3, "Three times the traffic")):
        out.append(heading(label, 4))
        for skill, name in ((1, "Jumps over every spike"), (0.5, "Jumps over half"), (0, "Never jumps")):
            row = [name]
            for taste in tastes:
                found = pick(exp="bots", taste=taste, skill=skill, traffic=traffic)
                row.append(f"{sum(r['seconds'] for r in found) / sum(r['words'] for r in found):.0f}")
            out.append(cells(*row))
    write("bots.tex", out)
    for taste in tastes:
        found = pick(exp="bots", taste=taste, traffic=1)
        print(f"{taste}: {sum(r['waited'] for r in found) / sum(r['seconds'] for r in found):.0%} of the time spent waiting")


for part in (quality, traffic, roads, steering, wear, route, closing, bots):
    part()
