"""Copies the cube's utter.ts beside this file with two holes cut in it: it takes
ready-made curves in place of a line's, and may skip the final levelling."""

from pathlib import Path

here = Path(__file__).parent
root = here.parent.parent
source = (root / "src/sound/shared/speech/utter.ts").read_text()
for module in ("line", "source", "track", "voice"):
    source = source.replace(f"'./{module}'", f"'../../src/sound/shared/speech/{module}'")

SWAPS = {
    "const track = trackOf(line, voice);": "const track =\n    (line as { track?: Track }).track ?? trackOf(line, voice);",
    "  sampleRate: number,\n): Rendering {": "  sampleRate: number,\n  raw = false,\n): Rendering {",
    "      settled(samples, sampleRate);\n      return true;": "      if (!raw) settled(samples, sampleRate);\n      return true;",
}
for old, new in SWAPS.items():
    assert source.count(old) == 1, old
    source = source.replace(old, new)
(here / "utter-patched.ts").write_text(source)
