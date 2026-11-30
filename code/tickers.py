"""The 30 study firms in four fixed groups (README "Stocks"; logged in specs_tried.md).

One list for every script. Groups were fixed on 2026-11-29, before the expanded sample was
estimated. Cloud providers (MSFT, AMZN, GOOGL) both buy GPUs and sell compute; they sit with
the sellers.
"""
GROUPS = {
    "Sell compute": ["NVDA", "AMD", "IREN", "ORCL", "AVGO", "MRVL", "MU", "INTC", "MSFT", "AMZN",
                     "GOOGL"],
    "Buy compute / software": ["META", "ADBE", "CRM", "NOW", "SNOW", "PLTR"],
    "Power / infrastructure": ["VST", "VRT", "DELL", "HPE", "ANET", "ETN", "CEG"],
    "Controls": ["KO", "PG", "PEP", "CL", "WMT", "COST"],
}
TICKERS = [t for members in GROUPS.values() for t in members]
CONTROLS = GROUPS["Controls"]
assert len(TICKERS) == len(set(TICKERS)) == 30, "need 30 distinct firms"

_CMAPS = ["Blues", "Purples", "Greens", "Greys"]       # one color family per group


def stock_colors():
    from matplotlib import colormaps
    from matplotlib.colors import to_hex
    return {t: to_hex(colormaps[cmap](0.95 - 0.6 * i / max(len(members) - 1, 1)))
            for cmap, members in zip(_CMAPS, GROUPS.values()) for i, t in enumerate(members)}
