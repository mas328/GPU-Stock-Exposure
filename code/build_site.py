"""Build the presentation website's data and presenter notes from estimate-only files.

Run from the repo root:  python code/build_site.py
Reads:  results_ornn/compute_betas.csv, leadlag_corr.csv, leadlag_grid_test.csv (real estimates)
        output_fakedata/final_rows.csv       ONLY the public columns date, mkt_rf, ex_qqq
        output_fakedata/compute_betas.csv    the labelled FAKE pipeline check (counts only)
Writes: site/data/results.js, site/data/notes.js, site/PRESENTER_NOTES.md

No GPU price file is opened. Columns are copied by name (allow-list), so a new column in a source
file cannot reach the website by accident. Every number is checked before anything is written.
"""
import json
import math
from pathlib import Path

import pandas as pd

from tickers import GROUPS

HERE = Path(__file__).resolve().parent.parent
REAL = HERE / "results_ornn"
FAKE = HERE / "output_fakedata"
SITE = HERE / "site"
LAGS = list(range(-5, 6))
SPECS = ["base", "+qqq", "+smh"]
RULES = ["same_day", "next_day"]

# Business descriptions are the team's plain-language summaries, not data from the repo.
COMPANIES = {
    "NVDA": ("NVIDIA", "Designs the GPUs and AI systems that most compute rental runs on.", "Its chips are the asset being rented."),
    "AMD": ("Advanced Micro Devices", "Designs CPUs and AI accelerators that compete with NVIDIA.", "A second major supplier of AI compute hardware."),
    "IREN": ("IREN", "Runs data centers and rents GPU cloud capacity; also has a bitcoin-mining history.", "Rental prices relate directly to what it sells."),
    "ORCL": ("Oracle", "Sells cloud infrastructure, including large GPU clusters.", "A large renter-out of AI compute."),
    "AVGO": ("Broadcom", "Makes custom AI chips and data center networking silicon.", "Supplies the hardware behind AI capacity."),
    "MRVL": ("Marvell Technology", "Makes custom silicon and data center connectivity chips.", "A supplier to AI data center build-outs."),
    "MU": ("Micron Technology", "Makes memory, including the high-bandwidth memory used with GPUs.", "AI hardware demand reaches memory suppliers."),
    "INTC": ("Intel", "Makes processors and operates chip fabrication plants.", "A chip supplier to data centers."),
    "MSFT": ("Microsoft", "Sells Azure cloud capacity and AI services.", "Sells compute, and also buys many GPUs."),
    "AMZN": ("Amazon", "Sells cloud capacity through AWS, alongside retail.", "Sells compute, and also buys many GPUs."),
    "GOOGL": ("Alphabet", "Sells Google Cloud capacity and designs its own AI chips.", "Sells compute, and also buys hardware."),
    "META": ("Meta Platforms", "Builds AI models and consumer platforms on very large GPU fleets.", "A heavy user of compute: higher prices may raise costs."),
    "ADBE": ("Adobe", "Sells creative and document software with generative AI features.", "AI features consume compute."),
    "CRM": ("Salesforce", "Sells customer-management software with AI features.", "Software whose AI features need compute."),
    "NOW": ("ServiceNow", "Sells workflow software with AI features.", "Software whose AI features need compute."),
    "SNOW": ("Snowflake", "Sells a cloud data and analytics platform.", "Its workloads run on rented computing capacity."),
    "PLTR": ("Palantir", "Sells data analysis and AI software to governments and companies.", "Application-layer software that depends on compute."),
    "VST": ("Vistra", "Generates and sells electricity.", "Data centers raise power demand."),
    "VRT": ("Vertiv", "Makes power and cooling equipment for data centers.", "Equipment demand follows data center construction."),
    "DELL": ("Dell Technologies", "Sells servers, including AI servers, and PCs.", "Packages GPUs into deployable systems."),
    "HPE": ("Hewlett Packard Enterprise", "Sells servers, storage and networking.", "Packages GPUs into deployable systems."),
    "ANET": ("Arista Networks", "Makes high-speed data center networking equipment.", "AI clusters need fast networks."),
    "ETN": ("Eaton", "Makes electrical power management equipment.", "Supplies data center electrical systems."),
    "CEG": ("Constellation Energy", "Generates electricity, with a large nuclear fleet.", "Data centers seek large, steady power supply."),
    "KO": ("Coca-Cola", "Sells beverages.", "Comparison firm: little direct link to compute."),
    "PG": ("Procter & Gamble", "Sells household and personal-care products.", "Comparison firm: little direct link to compute."),
    "PEP": ("PepsiCo", "Sells beverages and snack foods.", "Comparison firm: little direct link to compute."),
    "CL": ("Colgate-Palmolive", "Sells oral-care, personal-care and pet-nutrition products.", "Comparison firm: little direct link to compute."),
    "WMT": ("Walmart", "Operates large retail stores and e-commerce.", "Comparison firm with lower direct compute exposure."),
    "COST": ("Costco", "Operates membership warehouse stores.", "Comparison firm with lower direct compute exposure."),
}
GROUP_META = {   # id, short label, color, marker shape, blurb
    "Sell compute": ("sell", "Compute sellers", "#4cc9f0", "circle", "Chipmakers and cloud providers. Higher rental prices could help what they sell."),
    "Buy compute / software": ("buy", "Buyers & software", "#c4a1ff", "square", "Firms whose AI products consume compute. Higher prices could raise costs."),
    "Power / infrastructure": ("power", "Power & datacenter", "#5ee08a", "triangle", "Power, cooling, servers and networks that data centers depend on."),
    "Controls": ("control", "Consumer comparison", "#ffb454", "diamond", "Consumer firms with little direct compute link. We expect no relationship here."),
}


def p_two_sided(t):
    return math.erfc(abs(t) / math.sqrt(2))      # normal reference, as statsmodels robust SEs use


betas = pd.read_csv(REAL / "compute_betas.csv")
assert (betas["gpu_source"] == "Ornn").all(), "refusing to build results from non-Ornn estimates"
tickers = [t for g in GROUPS.values() for t in g]
assert set(betas["ticker"]) == set(tickers) == set(COMPANIES), "company lists disagree"
assert len(betas) == len(tickers) * len(SPECS) * len(RULES)
assert not betas.duplicated(["ticker", "timing_rule", "spec"]).any()
for col in ("start", "end", "n"):
    assert betas[col].nunique() == 1, f"{col} differs across estimates"
start, end, n = betas["start"].iloc[0], betas["end"].iloc[0], int(betas["n"].iloc[0])
primary = betas[betas["primary"]]
assert len(primary) == len(tickers) and set(primary["spec"]) == {"+qqq"} and set(primary["timing_rule"]) == {"same_day"}


def num(x):
    return None if pd.isna(x) else float(x)


est = {}
for r in betas.itertuples():
    assert all(math.isfinite(v) for v in (r.b_gpu, r.se_gpu, r.se_gpu_hac, r.b_mkt, r.r2))
    est.setdefault(f"{r.timing_rule}|{r.spec}", {})[r.ticker] = {
        "b": r.b_gpu, "se": r.se_gpu, "seh": r.se_gpu_hac, "bm": r.b_mkt, "bc": num(r.b_ctrl), "r2": r.r2}

ll = pd.read_csv(REAL / "leadlag_corr.csv").set_index("ticker")
assert (ll["gpu_source"] == "Ornn").all() and set(ll.index) == set(tickers)
grid = pd.read_csv(REAL / "leadlag_grid_test.csv").iloc[0]
assert int(grid["n_tests"]) == len(tickers) * len(LAGS) and int(grid["n_obs"]) == n
leadlag = {"lags": LAGS, "corr": {t: [float(ll.loc[t, f"lag_{k}"]) for k in LAGS] for t in tickers},
           "nTests": int(grid["n_tests"]), "fwBand": float(grid["simulated_fw_band"]),
           "pointBand": 1.96 / math.sqrt(n), "maxAbs": float(grid["observed_max_abs_r"]),
           "pMax": float(grid["p_max"])}
assert abs(max(abs(v) for row in leadlag["corr"].values() for v in row) - leadlag["maxAbs"]) < 1e-3

# public market data only: correlation of the two stock-market factors over the same dates
mk = pd.read_csv(FAKE / "final_rows.csv", usecols=["date", "mkt_rf", "ex_qqq"]).drop_duplicates("date")
assert (len(mk), mk["date"].min(), mk["date"].max()) == (n, start, end), "market dates differ from the real sample"
corr = float(mk["mkt_rf"].corr(mk["ex_qqq"]))

fake = pd.read_csv(FAKE / "compute_betas.csv")
fake = fake[fake["primary"]]
assert (fake["gpu_source"] == "FAKE").all() and len(fake) == len(tickers)
fake_check = {"firms": len(fake), "hc1": int(sum(fake["t_gpu"].map(p_two_sided) < .05)),
              "hac": int(sum(fake["t_gpu_hac"].map(p_two_sided) < .05))}

data = {
    "meta": {"start": start, "end": end, "days": n, "firms": len(tickers), "gpu": "H100 SXM",
             "corrMktQqq": corr, "repo": "https://github.com/mas328/GPU-Stock-Exposure",
             "primary": "same_day|+qqq"},
    "groups": [{"id": gid, "name": label, "repoName": g, "color": color, "shape": shape,
                "blurb": blurb, "tickers": GROUPS[g]}
               for g, (gid, label, color, shape, blurb) in GROUP_META.items()],
    "companies": {t: dict(zip(("name", "role", "why"), v)) for t, v in COMPANIES.items()},
    "estimates": est, "leadlag": leadlag, "fakeCheck": fake_check,
}

# headline facts used by the notes
sig = lambda se: [r.ticker for r in primary.itertuples() if p_two_sided(r.b_gpu / getattr(r, se)) < .05]
hc1, hac = sig("se_gpu"), sig("se_gpu_hac")
means = {GROUP_META[g][1]: primary.set_index("ticker").loc[m, "b_gpu"].mean() for g, m in GROUPS.items()}
base = betas[betas["spec"] == "base"].pivot(index="ticker", columns="timing_rule", values="b_gpu")
flips = int(((base["same_day"] > 0) != (base["next_day"] > 0)).sum())
top = primary.loc[primary["b_gpu"].abs().idxmax()]
point_hits = sum(abs(v) > leadlag["pointBand"] for row in leadlag["corr"].values() for v in row)

NOTES = [
    ("The question", 45, [
        "Ask: if renting a GPU gets more expensive, whose stock should move?",
        "Take a show of hands for one of the four groups and click the winner. We return to it at the end.",
        "Who would care: investors, firms hedging compute costs, and Ornn, which publishes GPU rental prices."]),
    ("The companies", 70, [
        f"{len(tickers)} firms in four fixed groups, chosen before the expanded sample was estimated.",
        "Click one seller (NVDA), one buyer (META), one infrastructure firm (VRT) and one comparison firm (KO).",
        "Cloud providers both buy and sell compute; we classify them as sellers.",
        "The list was picked with hindsight about who is in the AI trade. Say so."]),
    ("How we test it", 90, [
        "Reveal the equation one term at a time.",
        "Compute beta: how a stock's daily excess return moves with the GPU price change, holding the market and QQQ fixed.",
        f"One regression per firm, {n} trading days, {start} to {end}. The window is where every input overlaps.",
        "The animation is synthetic. It illustrates a slope; it is not our data.",
        "The prespecified test: H100, same-day timing, market plus QQQ."]),
    ("The results", 120, [
        f"Read the zero line first. {len(hc1)} of {len(tickers)} firms pass 5% with HC1 ({', '.join(hc1)}); {len(hac)} with HAC ({', '.join(hac)}).",
        f"With {len(tickers)} tests we would expect about {0.05 * len(tickers):.1f} to pass by chance.",
        "The firms that pass under both are comparison firms, the opposite of an exposure story.",
        f"Largest estimate in size: {top.ticker}, {top.b_gpu:+.3f}. Click it and read its interval.",
        "Switch HC1 to HAC so the class sees which results are fragile."]),
    ("Does the answer change?", 100, [
        "Switch to market-only, then SMH. Hollow markers show the main specification.",
        f"Switch timing: {flips} of {len(tickers)} market-only estimates change sign.",
        "Timing matters because Ornn has not confirmed when each price is published, and a dated price mostly measures the day before.",
        f"Lead/lag: {point_hits} of {leadlag['nTests']} correlations pass the single-test band (about {0.05 * leadlag["nTests"]:.1f} expected by chance); the largest, {leadlag['maxAbs']:.3f}, is below the {leadlag['fwBand']:.3f} band that accounts for all tests."]),
    ("What does it mean?", 55, [
        "Move the slider on one firm. Beta times the hypothetical price change gives percentage points of excess return.",
        "It is a model-implied association with controls held fixed, not a forecast or a causal effect.",
        "Conclusion: no convincing evidence that daily H100 price changes help explain these stock returns. That is not proof of zero exposure.",
        "Return to the audience's guess."]),
]
assert sum(s for _, s, _ in NOTES) == 480

(SITE / "data").mkdir(parents=True, exist_ok=True)
(SITE / "data/results.js").write_text(
    "// Generated by code/build_site.py from estimate-only files. Do not edit by hand.\n"
    "window.DATA = " + json.dumps(data, indent=1) + ";\n")
(SITE / "data/notes.js").write_text(
    "// Generated by code/build_site.py\nwindow.NOTES = "
    + json.dumps([{"title": t, "seconds": s, "points": p} for t, s, p in NOTES], indent=1) + ";\n")
md = ["# Presenter notes: GPU Stock Exposure", "", "Total: about 8 minutes. Generated by `code/build_site.py`.", ""]
clock = 0
for i, (title, secs, points) in enumerate(NOTES, 1):
    md += [f"## {i}. {title} ({secs // 60}:{secs % 60:02d}, ends at {(clock + secs) // 60}:{(clock + secs) % 60:02d})", ""]
    md += [f"- {p}" for p in points] + [""]
    clock += secs
(SITE / "PRESENTER_NOTES.md").write_text("\n".join(md))
print(f"{len(tickers)} firms, {len(betas)} estimates, {n} days {start}..{end}")
print(f"HC1 {hc1}  HAC {hac}  means { {k: round(v, 4) for k, v in means.items()} }")
print(f"flips {flips}  lead/lag pointwise hits {point_hits}  corr {corr:.3f}  FAKE check {fake_check}")
