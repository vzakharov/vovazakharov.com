"""Which damage masks the comparison over dead machines draws. Imports nothing, for report.py's sake."""

SHARES = (0.1, 0.2, 0.3, 0.4, 0.5)


def mask_seeds(share):
    """More draws at 0.3, the rate the paper's headline numbers are for."""
    return range(1, 6 if share == 0.3 else 4)
