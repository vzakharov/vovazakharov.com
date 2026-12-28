"""What each paper's code/report.py makes its tables and plot data with."""

import argparse
import json
from pathlib import Path
from statistics import mean, stdev


class Report:
    """A paper's logged rows, and the generated/ folder beside its code/.

    `usual` holds the facts a row has unless it says otherwise. `--check` on the
    command line compares the folder with the log and writes nothing.
    """

    def __init__(self, script, about, logs=("results.jsonl",), **usual):
        parser = argparse.ArgumentParser(description=about)
        parser.add_argument("--check", action="store_true", help="compare without writing")
        self.check = parser.parse_args().check
        self.script = Path(script).resolve()
        self.out = self.script.parents[1] / "generated"
        self.usual = usual
        self.rows = [
            json.loads(line) for log in logs for line in (self.script.parent / log).read_text().splitlines()
        ]

    def pick(self, **want):
        """The rows whose facts include every one of `want`."""
        want = self.usual | want
        found = [r for r in self.rows if all(r.get(k, 0) == v for k, v in want.items())]
        if not found:
            raise ValueError(f"No measurements for {want}")
        return found

    def write(self, name, lines):
        path = self.out / name
        content = "\n".join(lines) + "\n"
        if not self.check:
            self.out.mkdir(exist_ok=True)
            path.write_text(content)
        elif not path.is_file() or path.read_text() != content:
            raise SystemExit(f"Stale {path}. Run {self.script} to regenerate.")


def spread(values, digits=1):
    """Mean and standard deviation, or the one value every draw gave."""
    mid = f"{mean(values):.{digits}f}"
    return f"{mid}~\\textpm~{stdev(values):.{digits}f}" if len(set(values)) > 1 else mid


def heading(text, columns):
    text = text.replace("%", r"\%")
    return rf"\addlinespace \multicolumn{{{columns}}}{{l}}{{\emph{{{text}}}}} \\"
