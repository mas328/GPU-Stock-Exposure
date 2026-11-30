"""Presentation graphs 1-5 from the estimate-only tables in results_ornn/ (no GPU prices needed).

Run from the repo root:  python code/make_result_graphs.py   (also run by export_results.py)
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

DIR = Path(__file__).resolve().parent.parent / "results_ornn"
GROUPS = {"Chips / compute sellers": ["NVDA", "AMD", "IREN", "ORCL"], "Compute buyers": ["META", "ADBE"],
          "Power / infrastructure": ["VST", "VRT"], "Controls": ["KO", "PG"]}
ORDER = [t for g in GROUPS.values() for t in g]

betas = pd.read_csv(DIR / "compute_betas.csv")
assert set(betas.ticker) == set(ORDER), "update GROUPS: the ticker list changed"
assert (betas.gpu_source == "Ornn").all()
n_days, start, end = betas.n.iloc[0], betas.start.iloc[0], betas.end.iloc[0]
SOURCE = f"GPU data: Ornn H100. Daily, {start} to {end}, {n_days} trading days. Bars: 95% CI (HC1)."


def dot_chart(series, title, note, name):
    """series: list of (rule, spec, label, color, marker); one dot + CI per stock per entry."""
    fig, ax = plt.subplots(figsize=(11, 6))
    y = np.arange(len(ORDER))
    offsets = np.linspace(-0.17, 0.17, len(series)) if len(series) > 1 else [0]
    for off, (rule, spec, label, color, marker) in zip(offsets, series):
        d = betas[(betas.timing_rule == rule) & (betas.spec == spec)].set_index("ticker").loc[ORDER]
        ax.errorbar(d.b_gpu, y + off, xerr=1.96 * d.se_gpu, fmt=marker, color=color, capsize=3,
                    ms=7, label=label)
    ax.axvline(0, color="black", lw=1)
    ax.set_yticks(y, ORDER)
    ax.invert_yaxis()
    edge = 0
    for group, members in GROUPS.items():
        ax.text(1.01, edge + (len(members) - 1) / 2, group, va="center", fontsize=10,
                color="#555", transform=ax.get_yaxis_transform())
        edge += len(members)
        if edge < len(ORDER):
            ax.axhline(edge - 0.5, color="#ccc", lw=0.8)
    ax.set_xlabel("Compute beta (stock return per 1.0 change in GPU price)")
    ax.set_title(title, loc="left", fontsize=14, fontweight="bold")
    if len(series) > 1:
        ax.legend(loc="lower right", frameon=True, fontsize=9)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    fig.text(0.01, 0.01, f"{SOURCE}\n{note}", fontsize=8.5, color="#444")
    fig.tight_layout(rect=(0, 0.07, 1, 1))
    fig.savefig(DIR / name, dpi=200)
    plt.close(fig)


dot_chart([("same_day", "+qqq", "Main test", "#08519c", "o")],
          "Compute beta by stock (main test)",
          "Controls for market and QQQ, same-day timing. An interval crossing zero is not clear evidence "
          "of exposure.\n10 stocks tested at 5%: one false positive would not be surprising.",
          "graph1_compute_beta.png")
dot_chart([("same_day", "+qqq", "Same-day rule (main)", "#08519c", "o"),
           ("next_day", "+qqq", "Next-day rule", "#d94801", "s")],
          "Does the timing rule matter?", "Both control for market and QQQ.",
          "graph2_timing_rules.png")
dot_chart([("same_day", "base", "Market only", "#737373", "s"),
           ("same_day", "+qqq", "Market + QQQ (main)", "#08519c", "o")],
          "What does adding QQQ change?", "Same-day timing.", "graph3_qqq_control.png")


def heatmap(ax, table, limit):
    im = ax.imshow(table.to_numpy(float), cmap="RdBu_r", vmin=-limit, vmax=limit, aspect="auto")
    ax.set_xticks(range(table.shape[1]), table.columns)
    ax.set_yticks(range(table.shape[0]), table.index)
    for i in range(table.shape[0]):
        for j in range(table.shape[1]):
            v = table.iat[i, j]
            ax.text(j, i, "n/a" if pd.isna(v) else f"{v:.2f}", ha="center", va="center", fontsize=9,
                    color="white" if abs(v) > 0.65 * limit else "black")
    return im


# 4. lead/lag heatmap
ll = pd.read_csv(DIR / "leadlag_corr.csv").set_index("ticker").drop(columns="gpu_source").loc[ORDER]
ll.columns = [c.replace("lag_", "") for c in ll.columns]
test = pd.read_csv(DIR / "leadlag_grid_test.csv").iloc[0]
band, biggest = test.simulated_fw_band, np.abs(ll.to_numpy()).max()
fig, ax = plt.subplots(figsize=(11, 6))
fig.colorbar(heatmap(ax, ll, 0.2), ax=ax, label="Correlation")
ax.set_xlabel("Lag in trading days (positive = GPU price change comes first)")
ax.set_title("Lead/lag correlations (exploratory)", loc="left", fontsize=14, fontweight="bold")
fig.text(0.01, 0.01, f"GPU data: Ornn H100, same-day timing. Excess stock return vs GPU price change.\n"
         f"With {int(test.n_tests)} correlations searched, |r| must exceed {band:.3f} to pass the 95% "
         f"chance threshold (simulated). Largest here: {biggest:.3f}.", fontsize=8.5, color="#444")
fig.tight_layout(rect=(0, 0.07, 1, 1))
fig.savefig(DIR / "graph4_leadlag_heatmap.png", dpi=200)
plt.close(fig)

# 5. correlation by GPU type, oldest series first
obs = pd.read_csv(DIR / "correlation_obs.csv", index_col=0)
fig, axes = plt.subplots(1, 2, figsize=(15, 6.5), sharey=True)
for ax, (horizon, title) in zip(axes, [("daily", "Daily returns"), ("weekly", "5-trading-day returns")]):
    c = pd.read_csv(DIR / f"correlation_{horizon}.csv", index_col=0).loc[ORDER]
    gpus = obs.max().sort_values(ascending=False).index
    n = obs[gpus].max()
    c = c[gpus]
    c.columns = [f"{g.replace('RTX PRO 6000', 'RTX 6000')}\n{n[g]}d" for g in gpus]
    im = heatmap(ax, c, 0.5)
    ax.set_title(title, loc="left")
fig.suptitle("Correlation by GPU type (exploratory)", x=0.01, ha="left", fontsize=14, fontweight="bold")
fig.text(0.01, 0.01, "GPU data: Ornn, same-day timing. 'd' = paired trading days: newer chips have much less "
         "history, so their correlations are noisier.\n5-day windows overlap. No multiple-testing "
         "correction: do not read the largest cell as a finding.", fontsize=8.5, color="#444")
fig.tight_layout(rect=(0, 0.07, 0.93, 0.95))
fig.colorbar(im, cax=fig.add_axes([0.945, 0.2, 0.012, 0.6]), label="Correlation")
fig.savefig(DIR / "graph5_gpu_correlations.png", dpi=200)
print(f"Saved graphs 1-5 to {DIR.name}/")
