"""Rebuild every table and figure from the raw inputs, from scratch.

Run from the repo root:  python code/run_all.py          FAKE GPU data -> output_fakedata/
                         python code/run_all.py --ornn   private Ornn data -> outputs_private/ (ignored),
                                                    estimates only -> results_ornn/ (committed)

Deletes output_fakedata/ and reruns each step in order. Stops at the first step that fails.
Raw inputs: data/prices_adjusted/ (stock prices; QQQ/SMH prices from pull_etf_prices.py),
data/ornn_FAKE/ (GPU prices, FAKE; make_fake_ornn.py), and Ken French's daily factors
(pinned copy in data/ff_factors/; poc.py downloads only if it is missing).
GPU-to-trading-day timing: gpu_timing.py, shared by every step.
"""
import shutil
import subprocess
import sys
from pathlib import Path
import os

from gpu_data import ORNN, OUT, verify_ornn_files

HERE = Path(__file__).resolve().parent.parent   # repo root

STEPS = [
    ("gpu_timing.py", "self-check of the shared GPU timing rule"),
    ("poc.py", "panel (final_rows.csv) + compute betas, both timing rules x 3 specs (compute_betas.csv)"),
    ("graph.py", "levels.png, leadlag.png (exploratory scan)"),
    ("plot.py", "correlation.png"),
    ("make_chart.py", "stocks_vs_gpu.png/.html, correlation_daily/weekly[_next_day].csv, correlation_heatmap.png"),
    ("make_correlation.py", "correlation_tests.png, leadlag_scan_test.csv"),
    ("hand_check.py", "independent hand checks of one number per step (asserts)"),
]

if __name__ == "__main__":
    if ORNN:
        verify_ornn_files()          # before deleting anything
        STEPS.append(("export_results.py", "copy estimates only into results_ornn/"))
    env = {**os.environ, "GPU_DATA": "ornn" if ORNN else "fake"}
    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir()
    for script, makes in STEPS:
        print(f"\n=== {script}: {makes}", flush=True)
        subprocess.run([sys.executable, HERE / "code" / script], cwd=HERE, check=True, env=env)
    print(f"\nDone. Outputs in {OUT.relative_to(HERE)}/:")
    for f in sorted(OUT.iterdir()):
        print("  ", f.name)
