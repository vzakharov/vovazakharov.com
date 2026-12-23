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
# How many words wear.py and route.py race for by default, and how many spikes wear.py's team adds to each.
WEAR_WORDS, ROUTE_WORDS, TEAM = 160, 200, 400
LAPS = range(0, WEAR_WORDS + 1, 20)
TEACHERS = {
    "everyone": "Everyone who finishes",
    "podium": "First thirty",
    "winner": "Winner only",
    "scatter": "As many, picked at random",
    "friends": "One team, favorite words",
    "strangers": "One team, a new word every time",
}
SLOW_TEACHERS = ("everyone", "strangers")
TEAMS = ("strangers", "friends")
# What share of the words a team wins while a spike in the way costs nothing.
SHARES = (0.5, 0.1)
ROUTE_COLUMNS = ("traffic", "spared", "away", "surprise")


def cells(*values):
    return " & ".join(values) + r" \\"


def surprise(rows):
    return spread([r["surprise"] for r in rows], 2)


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
            found = pick(exp="wear", who=who, eta=eta, lap=WEAR_WORDS)
            first = pick(exp="wear", who=who, eta=eta, lap=WEAR_WORDS, seed=1)[0]
            said = tex(first["says"][len(OPENING):], 27)
            out.append(cells(label, f"{mean(r['taught'] for r in found) / WEAR_WORDS:.0f}", spread([r["bent"] for r in found], 0), surprise(found), rf"\ldots{{}}{said}"))
    write("wear.tex", out)

    curves = {f"{who}{part}": [mean(r["surprise"] for r in pick(exp="wear", who=who, eta=eta, lap=lap)) for lap in LAPS]
              for eta, part, whose in ((0.3, "", TEACHERS), (0.1, "slow", SLOW_TEACHERS)) for who in whose}
    out = ["lap " + " ".join(curves)]
    out += [f"{lap} " + " ".join(f"{c[i]:.4f}" for c in curves.values()) for i, lap in enumerate(LAPS)]
    write("wear.dat", out)
    for r in pick(exp="wear", lap=WEAR_WORDS):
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
        if r["raced"] in (60, 100, 150, ROUTE_WORDS):
            print(f"{r['exp']} {r['eta']} seed {r['seed']} raced {r['raced']}: traffic {r['traffic']:.1f}, away {r['away']:.1f}, surprise {r['surprise']:.2f}, says {r['says']!r}")


def routes_raced(toll):
    """Rows of the crowded routes after all their words, and once as much time is gone as the words take where spikes cost nothing."""
    if not toll:
        free = pick(exp="route", eta=0.3, raced=ROUTE_WORDS)
        return free, free
    rows = pick(exp="toll route", toll=toll)
    late = [r for r in rows if r["time"] >= ROUTE_WORDS]
    return [r for r in rows if r["raced"] == ROUTE_WORDS], [min((r for r in late if r["seed"] == s), key=lambda r: r["raced"]) for s in sorted({r["seed"] for r in late})]


def collisions():
    every = lambda rows, k: f"{mean(r[k] for r in rows):.0f}"
    said = lambda rows: [r["says"][len(OPENING):] for r in rows]
    column = lambda rows, k: [round(mean(t), 2) for t in zip(*(r[k] for r in rows))]

    def tell(name, rows):
        print(f"{name}: surprise {surprise(rows)}, won {every(rows, 'won')} of {WEAR_WORDS} words, which took {every(rows, 'time')}, taught {every(rows, 'team_taught')}, {mean(r['team_took'] / WEAR_WORDS for r in rows):.1f} words a run, says {said(rows)}")
        print(f"  back at a gate {sum(r['again'] for r in rows) / (TEAM * WEAR_WORDS * len(rows)):.0%} of the time, then the other way {sum(r['turned'] for r in rows) / sum(r['again'] for r in rows):.0%}; {every(rows, 'spikes')} spikes a word")
        print(f"  gates used 1, 5, 20, 50 times: {column(rows, 'paths')}, spikes from each {column(rows, 'traffic')}, before {column(rows, 'calm')}")

    held, out, busier = [], [], []
    for toll in sorted({r["toll"] for r in pick(exp="toll")}):
        label = f"{toll:g}" if toll else "None"
        raced, timed = routes_raced(toll)
        ended = lambda exp, **want: pick(exp=exp, toll=toll, lap=WEAR_WORDS, **want)
        beside = {(who, wins): ended("toll", who=who, wins=wins, looks=1) for who in TEAMS for wins in SHARES}
        # Where spikes cost nothing, it is all the same whether a team sees them.
        blind = ended("toll", who="strangers", wins=0.5, looks=0 if toll else 1)
        columns = [*beside.values()]
        columns.insert(len(SHARES), blind)
        out.append(cells(label, *map(surprise, columns)))
        length, spent = (mean(r[k] for r in raced) if toll else free for k, free in (("takes", 1), ("time", ROUTE_WORDS)))
        held.append(cells(label, surprise(raced), f"{length:.1f}", f"{spent:,.0f}", f"{mean(r['raced'] for r in timed):.0f}", surprise(timed)))
        for name, rows in {**beside, "blind": blind}.items():
            tell(f"toll {toll}, {name}", rows)
        alone = ended("toll" if toll else "wear", who="everyone", wins=0, eta=0.3)
        print(f"toll {toll}, crowd alone: surprise {surprise(alone)}, taught {every(alone, 'taught')}")
        if toll:
            print(f"toll {toll}, same routes: {mean(r['traffic'] for r in raced):.1f} spikes a gate, {every(raced, 'lessons')} runs finished, {mean(r['takes'] for r in raced):.1f} clear runs each, {every(raced, 'time')} for all words, says {said(raced)}")
            print(f"toll {toll}, same routes in the same time: {[r['raced'] for r in timed]} words, says {said(timed)}")

        widened = {who: ended("widen", who=who) for who in ("everyone", *TEAMS)}
        busier.append(cells(label, *map(surprise, (alone, widened["everyone"], beside["strangers", 0.5], widened["strangers"], beside["friends", 0.5], widened["friends"]))))
        print(f"widen, toll {toll}, crowd alone: taught {every(widened['everyone'], 'taught')}, {every(widened['everyone'], 'spikes')} spikes a word, says {said(widened['everyone'])}")
        for who in TEAMS:
            tell(f"widen, toll {toll}, {who}", widened[who])
    write("held.tex", held)
    write("collisions.tex", out)
    write("busier.tex", busier)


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
        for skill in (1, 0.5, 0):
            # Only the words every race got to: the quicker races alone go further.
            words = zip(*(r["each"] for r in pick(exp="bots", taste=taste, skill=skill, traffic=1)))
            print(f"{taste}, jumps over {skill:.0%}: seconds for each word {[round(mean(w)) for w in words]}")


for part in (quality, traffic, roads, steering, wear, route, collisions, bots):
    part()
