"""Public class order and REAPER IDs. Preserve these across releases and platforms."""

NAMES = (
    "HzPick",
    "HzBridge",
    "HzNeck",
    "HzBass",
    "HzKit",
    "HzKeys",
    "HzAir",
    "HzGlass",
    "HzIron",
    "HzSolo",
    "HzBassAmp",
    "HzSpace",
)
EFFECTS = NAMES[7:]
IDS = dict(
    zip(
        NAMES,
        (
            1859979043,
            1843201424,
            1893534281,
            1876756662,
            1927089519,
            1910311900,
            1960644757,
            1943867138,
            1994199995,
            1977422376,
            2027755233,
            2010977614,
        ),
        strict=True,
    )
)
