"""Which GPU data a run uses (FAKE or the private Ornn files), where it writes, and how to read it.

Default is FAKE: committed files, results in output_fakedata/. Real mode is `--ornn` on the command line
or the environment variable GPU_DATA=ornn: it reads the private files in data/ornn/ (or the folder
in ORNN_DATA_DIR) and writes everything to outputs_private/, which is git-ignored because it holds
GPU prices. export_results.py copies only the estimates from there into results_ornn/.
"""
import hashlib
import os
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent.parent   # repo root
ORNN = "--ornn" in sys.argv or os.environ.get("GPU_DATA", "").lower() == "ornn"
SOURCE = "Ornn" if ORNN else "FAKE"
GPU_DIR = (Path(os.environ.get("ORNN_DATA_DIR") or HERE / "data/ornn").expanduser() if ORNN
           else HERE / "data/ornn_FAKE")
OUT = HERE / ("outputs_private" if ORNN else "output_fakedata")
CHECKSUMS = HERE / "ornn_checksums.sha256"      # fingerprints only, no prices

# series name -> start of its file name (the same for FAKE and real exports)
SLUGS = {"A100": "a100", "B200": "b200", "B300": "b300", "H100": "h100", "H200": "h200",
         "RTX PRO 6000": "rtx-pro-6000"}


def gpu_file(name):
    """The one CSV for a GPU series. Fails if it is missing or if there are several exports."""
    found = sorted(GPU_DIR.glob(f"ornn-price-history-{SLUGS[name]}*.csv"))
    if len(found) != 1:
        raise SystemExit(f"Need exactly one {name} file in {GPU_DIR}, found {len(found)}. "
                         "See README 'Running on the real Ornn data'.")
    return found[0]


def read_gpu(name):
    """Daily price Series indexed by calendar date. Handles both layouts:
    FAKE: 'Date (UTC)', price.   Ornn: 'GPU', 'Date (UTC)', 'Time (UTC)', price."""
    raw = pd.read_csv(gpu_file(name))
    price = [c for c in raw.columns if "USD/GPU-hr" in c]
    assert "Date (UTC)" in raw.columns and len(price) == 1, f"unexpected columns in {name} file"
    s = pd.Series(raw[price[0]].to_numpy(), index=pd.to_datetime(raw["Date (UTC)"]), name=name)
    s = s.dropna().sort_index()
    assert (s > 0).all(), f"{name}: prices must be positive"
    return s[~s.index.duplicated(keep="last")]


def read_all_gpus():
    return pd.DataFrame({name: read_gpu(name) for name in sorted(SLUGS, key=SLUGS.get)})


def verify_ornn_files():
    """Stop unless the local Ornn files are byte-for-byte the ones the committed results used."""
    if not CHECKSUMS.exists():
        raise SystemExit(f"{CHECKSUMS.name} is missing")
    expected = dict(line.split()[::-1] for line in CHECKSUMS.read_text().splitlines() if line)
    for name in SLUGS:
        f = gpu_file(name)
        if expected.get(f.name) != hashlib.sha256(f.read_bytes()).hexdigest():
            raise SystemExit(f"{f.name} differs from the file the committed results used "
                             f"(see {CHECKSUMS.name}). Download it again from the team folder "
                             "and do not re-save it.")
    print(f"Ornn files match {CHECKSUMS.name}")
