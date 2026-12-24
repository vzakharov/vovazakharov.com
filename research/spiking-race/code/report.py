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
# How many words wear.py races for by default and how many apart it measures, and how large one lesson is there.
WEAR_WORDS, APART, ETA, SLOW_ETA = 160, 10, 3e-6, 1e-6
LAPS = range(0, WEAR_WORDS + 1, 20)
# Which runs each kind of teacher is logged under, and who races in them.
TEACHERS = {
    ("wear", "everyone"): "Everyone who finishes",
    ("wear", "podium"): "First thirty",
    ("wear", "winner"): "Winner only",
    ("evenly", "everyone"): "Everyone, evenly from four",
    ("evenly", "podium"): "First thirty, evenly from four",
    ("evenly", "winner"): "Winner only, evenly from four",
    ("wear", "friends"): "One team, favorite words",
    ("wear", "strangers"): "One team, a new word every time",
}
SLOW_TEACHERS = (("wear", "everyone"), ("wear", "friends"), ("wear", "strangers"))
TEAMS = ("strangers", "friends")
STRETCHES = {(1, 10): "2nd to 10th", (100, 300): "101st to 300th", (1000, 3000): "1,001st to 3,000th"}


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
    for eta, label in ((ETA, r"$3\times10^{-6}$"), (SLOW_ETA, "a third of that")):
        out.append(heading(f"Learning rate {label}", 5))
        for (exp, who), name in TEACHERS.items():
            if eta == SLOW_ETA and (exp, who) not in SLOW_TEACHERS:
                continue
            found = pick(exp=exp, who=who, eta=eta, lap=WEAR_WORDS)
            first = pick(exp=exp, who=who, eta=eta, lap=WEAR_WORDS, seed=1)[0]
            said = tex(first["says"][len(OPENING):], 27)
            out.append(cells(name, f"{mean(r['taught'] for r in found) / WEAR_WORDS:.0f}", spread([r["bent"] for r in found], 0), surprise(found), rf"\ldots{{}}{said}"))
    write("wear.tex", out)

    level = lambda exp, who, eta, lap, k="surprise": mean(r[k] for r in pick(exp=exp, who=who, eta=eta, lap=lap))
    curves = {f"{who}{part or exp.removeprefix('wear')}": [level(exp, who, eta, lap) for lap in LAPS]
              for eta, part, whose in ((ETA, "", TEACHERS), (SLOW_ETA, "slow", SLOW_TEACHERS)) for exp, who in whose}
    out = ["lap " + " ".join(curves)]
    out += [f"{lap} " + " ".join(f"{c[i]:.4f}" for c in curves.values()) for i, lap in enumerate(LAPS)]
    write("wear.dat", out)
    for r in pick(exp="wear", lap=WEAR_WORDS) + pick(exp="evenly", lap=WEAR_WORDS):
        print(f"{r['exp']} {r['who']} {r['eta']} seed {r['seed']}: surprise {r['surprise']:.3f}, favorites {r['fond']:.1%}, bent {r['bent']}, reached {r['reached']}, says {r['says']!r}")
    # The slow lessons have pushed as hard in all as the fast ones had by this word, between two measurements.
    word = WEAR_WORDS * SLOW_ETA / ETA
    before = int(word // APART * APART)
    for exp, who in SLOW_TEACHERS:
        at_word = lambda k: level(exp, who, ETA, before, k) + (word - before) / APART * (level(exp, who, ETA, before + APART, k) - level(exp, who, ETA, before, k))
        fast = at_word("surprise") - level(exp, who, ETA, 0)
        slow = level(exp, who, SLOW_ETA, WEAR_WORDS) - level(exp, who, SLOW_ETA, 0)
        print(f"{who}: surprise up {fast:.3f} by word {word:.0f}, and {slow:.3f} from as hard a push at a third of the rate")
        print(f"  favorites {at_word('fond'):.1%} by word {word:.0f}, and {level(exp, who, SLOW_ETA, WEAR_WORDS, 'fond'):.1%} from as hard a push at a third of the rate")
    for eta in (ETA, SLOW_ETA):
        print(f"favorites at {eta}, by word:", {lap: f"{level('wear', 'friends', eta, lap, 'fond'):.1%}" for lap in LAPS})
    for who in TEAMS:
        used("alone", pick(exp="wear", who=who, eta=ETA, lap=WEAR_WORDS))


def circles():
    span = lambda values: f"{min(values):.2f} to {max(values):.2f}"
    found = pick(exp="circles")
    for r in found:
        print(f"{r['who']}, evenly from {r['evenly']}, seed {r['seed']}, word {r['lap']}: each word's traffic is {r['own']:.2f} like an earlier word's in {r['says']!r}, and {span(r['ordinary'])} in ordinary text")
    for name, rows in (("before", [r for r in found if not r["lap"]]), ("after", [r for r in found if r["lap"]])):
        print(f"{name} the races: own words {span([r['own'] for r in rows])}, ordinary text {span([v for r in rows for v in r['ordinary']])}, mean {mean(v for r in rows for v in r['ordinary']):.2f}")


def used(name, rows):
    """How busy the gates are that a team used at least 1, 5, 20 and 50 times."""
    column = lambda k: [round(mean(t), 2) for t in zip(*(r[k] for r in rows))]
    print(f"{name}, {rows[0]['who']}: gates used 1, 5, 20, 50 times {column('paths')}, spikes from each {column('traffic')}, before {column('calm')}, {mean(r['spikes'] for r in rows):.0f} spikes a word")


def route():
    steps = sorted({r["lessons"] for r in pick(exp="route")})
    after = lambda ranks, n, **want: pick(exp="route", ranks=list(ranks), lessons=n, **want)
    out = []
    for ranks, name in STRETCHES.items():
        out.append(heading(name, 6))
        for n in (0, 1, 10, 100):
            found = after(ranks, n)
            out.append(cells(str(n), f"{100 * median(r['chance'] for r in found):.2g}", *(f"{mean(r[k] for r in found):.2f}" for k in ("road", "road_else", "quiet", "quiet_else"))))
    write("route.tex", out)
    for ranks, name in STRETCHES.items():
        for n in steps:
            found = after(ranks, n)
            print(f"{name}, {n} lessons, {len(found)} words: chance {median(r['chance'] for r in found):.5%}, road {spread([r['road'] for r in found], 2)}, quiet {spread([r['quiet'] for r in found], 2)}, surprise {surprise(found)}, {mean(r['spikes'] for r in found):.0f} spikes a word")
    places = sorted({r["place"] for r in pick(exp="route")})
    sends = lambda k, ranks, n, place: mean(r[k] for r in after(ranks, n, place=place))
    likely, *_, unusual = STRETCHES
    print(f"the road to an unusual word starts quieter than to a likely one at {sum(sends('road', unusual, 0, p) < sends('road', likely, 0, p) for p in places)} of {len(places)} places")
    for ranks, name in STRETCHES.items():
        for k in ("road", "quiet"):
            rise = lambda k, p: sends(k, ranks, steps[-1], p) - sends(k, ranks, 0, p)
            print(f"{name}: the {k} fills more than the others at {sum(rise(k, p) > rise(k + '_else', p) for p in places)} of {len(places)} places")
    untaught, taught = ({(r["place"], r["word"]): r["chance"] for r in pick(exp="route", lessons=n)} for n in (0, 1))
    print(f"one lesson makes its word {median(taught[k] / untaught[k] for k in untaught):.1f} times as likely")


def collisions():
    every = lambda rows, k: f"{mean(r[k] for r in rows):.0f}"
    out = []
    for toll in sorted({r["toll"] for r in pick(exp="toll")}):
        ended = lambda exp, **want: pick(exp=exp, toll=toll, lap=WEAR_WORDS, **want)
        alone = ended("toll" if toll else "wear", who="everyone", wins=0, eta=ETA)
        # Where spikes cost nothing, it is all the same whether a team sees them.
        teams = {who: ended("toll", who=who, looks=1, wins=0.5) for who in TEAMS}
        teams["blind"] = ended("toll", who="strangers", looks=0) if toll else teams["strangers"]
        out.append(cells(f"{toll:g}" if toll else "None", *map(surprise, (alone, teams["strangers"], teams["blind"], teams["friends"]))))
        print(f"toll {toll}, crowd alone: surprise {surprise(alone)}, taught {every(alone, 'taught')}, {every(alone, 'time')} for all words")
        for name, rows in teams.items():
            print(f"toll {toll}, {name}: surprise {surprise(rows)}, won {every(rows, 'won')} of {WEAR_WORDS} words, which took {every(rows, 'time')}, taught {every(rows, 'team_taught')} of {every(rows, 'taught')}, {mean(r['team_took'] / WEAR_WORDS for r in rows):.1f} words a run, favorites {mean(r['fond'] for r in rows):.0%}, says {[r['says'][len(OPENING):] for r in rows]}")
            used(f"  toll {toll}, {name}", rows)
    write("collisions.tex", out)


def nudges():
    for r in pick(exp="nudge"):
        print(f"demo lessons at {r['eta']}, {r['places']} places: {r['new']:.1%} of the strands new, {r['lost']:.1%} lost")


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


for part in (quality, traffic, roads, steering, wear, circles, route, collisions, nudges, bots):
    part()
