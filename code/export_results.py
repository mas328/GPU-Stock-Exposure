"""Copy ONLY estimates from the private real-data run into results_ornn/, which is committed.

Ornn's data is private: no price levels or changes, and nothing that plots them, may be committed.
So this is an allow-list. final_rows.csv (gpu_price, d_gpu), the price charts, the scatter plots
and the rolling-correlation figure stay in outputs_private/.
Run by `python code/run_all.py --ornn`.
"""
import shutil
import subprocess
import sys

import pandas as pd

from gpu_data import HERE, ORNN, OUT

DEST = HERE / "results_ornn"
BETA_COLS = ["ticker", "timing_rule", "spec", "n", "b_mkt", "b_gpu", "se_gpu", "t_gpu",
             "se_gpu_hac", "t_gpu_hac", "b_ctrl", "r2", "start", "end", "gpu_source", "primary",
             "b_gpu_base", "b_gpu_change_vs_base"]
CORRS = [f"correlation_{h}{s}.csv" for h in ("daily", "weekly") for s in ("", "_next_day")]
FILES = CORRS + ["leadlag_corr.csv", "leadlag_scan_test.csv",
                 "leadlag_grid_test.csv", "correlation_obs.csv", "leadlag.png",
                 "correlation_heatmap.png"]

assert ORNN, "export_results.py only runs in real-data mode (--ornn)"
betas = pd.read_csv(OUT / "compute_betas.csv")
assert list(betas.columns) == BETA_COLS, "compute_betas.csv columns changed: review before sharing"
assert (betas["gpu_source"] == "Ornn").all()

shutil.rmtree(DEST, ignore_errors=True)
DEST.mkdir()
betas.to_csv(DEST / "compute_betas.csv", index=False)
for name in FILES:
    shutil.copy(OUT / name, DEST / name)
print(f"Exported {len(FILES) + 1} estimate-only files to {DEST.name}/")
subprocess.run([sys.executable, HERE / "code" / "make_result_graphs.py"], check=True)
