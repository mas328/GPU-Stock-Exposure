# GPU-Stock-Exposure

**Live presentation:** https://mas328.github.io/GPU-Stock-Exposure/

**Team:** GPU Stock Exposure (Drew Hetzer, Matt Stugart, Cullen Kingston). Proposal:
[`PROPOSAL.md`](PROPOSAL.md). Current status: [`STATUS.md`](STATUS.md).

Do stock returns move with the price of renting GPU compute? For each stock we regress its daily
excess return on the market, a Nasdaq-100 control, and the daily change in a GPU rental price index
(the "compute beta"). Lead/lag correlations are exploratory.

## Main test (prespecified)

**b_gpu from `ex_ret = a + b_mkt·mkt_rf + b_gpu·d_gpu + b_ctrl·ex_qqq`, daily, one regression per
stock, GPU series = H100, timing rule = `same_day`, HC1 standard errors, with Newey–West (HAC,
5 lags) reported alongside** (the `primary == True` rows of `results_ornn/compute_betas.csv` for real data, and of
`output_fakedata/compute_betas.csv` for the FAKE check; HAC in `se_gpu_hac`, `t_gpu_hac`). Everything else is a robustness check or exploratory. Every
specification, correlation grid and lag range we have run is logged in [`specs_tried.md`](specs_tried.md).

`compute_betas.csv` reports each stock under both timing rules (`timing_rule`) and three
specifications (`spec`: `base` = market only, `+qqq`, `+smh`). `b_gpu_change_vs_base` shows how much
of the compute beta the QQQ or SMH control absorbs. On the FAKE GPU series, adding QQQ moves b_gpu by
0.039 on average (same-day rule), against an average |b_gpu| of 0.069. That is noise, as expected
with a made-up GPU series. On the real data it moves b_gpu by 0.008, against an average of 0.028.

**Real-data result (30 firms):** no convincing evidence of a compute beta. Under HC1, CL, KO and
MRVL have p < 0.05 (MRVL negative); under Newey–West, only CL and KO, both controls. About 1.5 of
30 would pass by chance. The largest lead/lag |r| (0.120) is inside the family-wise band (0.183).

`b_mkt` in the `+qqq` and `+smh` rows is net of that ETF, not a market beta; read market betas from
the `base` rows (instructor audit B2). Over the 569-day sample, `mkt_rf` and `ex_qqq` have a
correlation of 0.946.

- **Real:** stock returns and QQQ/SMH returns (Yahoo Finance adjusted close: splits and dividends),
  market factor and risk-free rate (Ken French daily factors).
- **Estimation window:** **2024-06-25 to 2026-09-30**, 569 trading days per stock
  (`output_fakedata/final_rows.csv`). Stock prices run 2023-12-12 to 2026-11-05, but the panel starts
  when the H100 series starts (FAKE H100 begins 2024-06-23) and ends at the last date in the pinned
  Ken French file (2026-09-30). `code/poc.py` prints the rows each merge drops.
- **FAKE vs. real:** everything in `output_fakedata/` uses the made-up GPU series (`gpu_source=FAKE`), so
  those numbers are placeholders. Real-data estimates are in `results_ornn/` (`gpu_source=Ornn`,
  files dated 2026-11-29; see "Running on the real Ornn data").

## How to run (from the repo root)

```bash
pip install -r requirements.txt
python code/run_all.py          # deletes output_fakedata/, rebuilds every table and figure, runs hand checks
```

## Presentation website

Live at https://mas328.github.io/GPU-Stock-Exposure/ (served from the `gh-pages` branch). To run it locally, open
[`site/index.html`](site/index.html) in a browser (estimates only, works offline). Details:
[`site/README.md`](site/README.md). Rebuild its data with `python code/build_site.py`.

## Running on the real Ornn data (team members)

Ornn's data is private. It is never committed; each member keeps a local copy.

1. Get the six CSVs from the team's shared Drive folder (ask a teammate; the link is not stored here).
2. Put them in `data/ornn/` inside your clone (create the folder; it is git-ignored). Keep the file
   names and do not open and re-save them. To keep them elsewhere, set `ORNN_DATA_DIR` to that folder.
3. From the repo root:

```bash
python code/run_all.py --ornn
```

It first checks your files against `ornn_checksums.sha256`, so everyone runs on identical inputs.

| Folder | Contents | Committed? |
|---|---|---|
| `output_fakedata/` | FAKE run (`python code/run_all.py`, the default) | yes |
| `outputs_private/` | everything from the real run, including GPU prices and price charts | **no** (git-ignored) |
| `results_ornn/` | estimates only from the real run (betas, standard errors, correlations), `gpu_source=Ornn` | yes |

`results_ornn/graph1`–`graph5` are presentation graphs drawn from those estimates
(`code/make_result_graphs.py`, run automatically).

`code/export_results.py` copies an allow-list of files into `results_ornn/`. Never copy anything else out
of `outputs_private/`, never `git add -f` the data, and run `git status` before committing.

A newer Ornn download will fail the checksum check. To change the data vintage on purpose, replace
the files, regenerate `ornn_checksums.sha256` (`cd data/ornn && shasum -a 256 *.csv > ../../ornn_checksums.sha256`),
rerun, log it in `specs_tried.md`, and have everyone download the same files.

## Stocks (30 firms; list in `code/tickers.py`)

| Group | Tickers |
|---|---|
| Sell compute (chips, GPU cloud, hyperscaler) | NVDA, AMD, IREN, ORCL, AVGO, MRVL, MU, INTC, MSFT, AMZN, GOOGL |
| Buy compute / software | META, ADBE, CRM, NOW, SNOW, PLTR |
| Power / datacenter infrastructure | VST, VRT, DELL, HPE, ANET, ETN, CEG |
| Controls (lower direct compute exposure) | KO, PG, PEP, CL, WMT, COST |

The raw price files cover 30 firms over 2023-12-12 through 2026-11-05. The original
10 firms retain their committed price vintage; the additional 20 have a separate retrieval
date and method recorded in `stock_adjusted_close_metadata.json`. Cloud providers both buy
hardware and sell compute services. Selection is recorded in `specs_tried.md` before estimation.
`output_fakedata/` and `results_ornn/` both cover all 30 firms.

## Pipeline

| Step | File | Reads | Writes (`output_fakedata/`) |
|---|---|---|---|
| 0 | `code/gpu_timing.py` | (self-check) | nothing; the one GPU-to-trading-day rule every step imports |
| 1 | `code/poc.py` | `data/prices_adjusted/` (stocks, QQQ, SMH), `data/ornn_FAKE/` (H100), `data/ff_factors/` (Ken French, pinned) | `final_rows.csv` (one row = one stock on one trading day, primary timing rule), `compute_betas.csv` (one row = one stock × timing rule × spec) |
| 2 | `code/graph.py` | `final_rows.csv` | `levels.png`, `leadlag.png` (exploratory, with family-wise band) |
| 3 | `code/plot.py` | `final_rows.csv` | `correlation.png` |
| 4 | `code/make_chart.py` | `data/prices_adjusted/`, `data/ornn_FAKE/` (all six GPUs) | `stocks_vs_gpu.png/.html`, `correlation_daily.csv`, `correlation_weekly.csv` (primary rule), `correlation_*_next_day.csv` (other rule), `correlation_heatmap.png` |
| 5 | `code/make_correlation.py` | same as step 4 | `correlation_tests.png`, `leadlag_scan_test.csv` (multiple-testing check of the lag scan) |
| 6 | `code/hand_check.py` | raw inputs + `final_rows.csv`, `compute_betas.csv` | nothing; asserts one number per step recomputed by hand (return, d_gpu, ex_ret, main-test beta and HC1 SE) |
| | `code/pull_stock_prices.py` | Yahoo Finance (network; not run by `code/run_all.py`) | `data/prices_adjusted/` stock files + metadata |
| | `code/pull_etf_prices.py` | Yahoo Finance (network; not run by `code/run_all.py`) | `data/prices_adjusted/etf_adjusted_closing_prices_trading_days.csv` + metadata |
| | `code/make_fake_ornn.py` | nothing (seeded random numbers) | `data/ornn_FAKE/` |

## Raw inputs

| Input | Source | Where |
|---|---|---|
| Stock prices | Yahoo Finance adjusted closes. Original 10: `yfinance`, `auto_adjust=True`, pulled 2026-11-13. Additional 20: Yahoo chart API adjusted-close field, pulled 2026-11-29; all 728 existing NYSE dates present. See `stock_adjusted_close_metadata.json` for per-ticker retrieval dates and methods. `code/pull_stock_prices.py` regenerates all 30 with `yfinance`; it is a **reconstruction** of the original unsaved script. Its 2026-11-20 re-pull of the original 10 matched returns within 0.006 bp and levels within 5×10⁻⁷. | `data/prices_adjusted/` |
| QQQ, SMH (factor controls) | Yahoo Finance via `yfinance`, `auto_adjust=True`, same window, pulled 2026-11-20 by `code/pull_etf_prices.py` (see `etf_adjusted_close_metadata.json`) | `data/prices_adjusted/` |
| Market factor, risk-free rate | Ken French Data Library, daily 3 factors, pulled 2026-11-20, last date 2026-09-30 (see `ff_factors_metadata.json`). Pinned so a new French release cannot silently change the betas; `python code/poc.py --refresh-ff` re-downloads it | `data/ff_factors/` |
| GPU rental prices | Ornn, through our professor. **Private**: never committed | `data/ornn/` (git-ignored) |
| GPU rental prices, FAKE | Made-up prices in Ornn's layout, so the code runs for anyone; made by `code/make_fake_ornn.py` (seed 331, reproduces the files byte for byte) | `data/ornn_FAKE/` |

## Timing

A GPU price dated D can only move a stock once it is public. One function,
`map_gpu_to_trading_day` in `code/gpu_timing.py`, makes this call for every script (`code/poc.py`,
`code/make_chart.py`, `code/make_correlation.py`, and through `final_rows.csv`, `code/graph.py` and `code/plot.py`):

- **`same_day` (primary):** the price is set before the 4:00 pm ET close, so it belongs to day D's
  close if D is a trading day, and otherwise to the next trading day.
- **`next_day` (robustness):** the price is set after the close, so it belongs to the first trading
  day after D.

If several prices land on one trading day, the latest wins. `d_gpu` is the change from the previous
trading day.

**Why `same_day` is primary:** the two real Ornn exports we hold are stamped 17:00 UTC and 19:00 UTC,
which is 1:00 pm and 3:00 pm ET, before the close.

**Open question to Ornn (being sent; no answer yet):** *At what time, and in what time zone,
is each daily index print set? Is the 17:00/19:00 UTC stamp on the export the time the price was
fixed, or the time the file was generated?* We will record the answer here. Until then the timing
is an **open limitation**. It matters: on the real data, 11 of 30 base compute betas change sign
between the two rules, so `compute_betas.csv` reports both.

**Note on the 2026-11-29 exports:** their price column is labelled "24h window ending 12:00 AM ET"
and they are stamped 04:00/05:00 UTC (midnight ET), not 17:00/19:00 UTC. That suggests the price
dated D is known before D's open (consistent with `same_day`) and mostly reflects activity on D − 1.
Ornn has still not confirmed the publication time.

## Lead/lag sign convention

Everywhere in this repo (`code/graph.py`, `code/make_correlation.py`, `code/multiple_testing.py`), a lead/lag
correlation at **lag L** is corr(stock return on day t, GPU change on day t − L). **Positive L = the GPU
change comes first (GPU leads); negative L = the stock moves first.** Lead/lag results are
exploratory (see `specs_tried.md`).

## Threats to validity

From the proposal, plus what the Checkpoint 2 audits raised. "Status" says what is done about each.

| Threat | Why it matters | Check / status |
|---|---|---|
| **FAKE and real results side by side** | Every beta and correlation in `output_fakedata/` is a placeholder; only `results_ornn/` uses real data. | Rows tagged `gpu_source`. Real Ornn data goes in `data/ornn/` (git-ignored, never committed, per Ornn's request). |
| **GPU price timing** | A price set before the close belongs to that day's return; one set after belongs to the next. On the real data the choice flips the sign of 11 of 30 market-only betas. | One shared rule (`code/gpu_timing.py`); betas reported under both rules; question to Ornn pending (see Timing). **Open.** |
| **Compute beta is really a Nasdaq/AI factor** | AI news (earnings, model launches) can move GPU prices and AI stocks together. | QQQ control in the main test, SMH as a robustness check; `b_gpu_change_vs_base` shows how much they absorb. |
| **Searching many correlations** | More than a thousand correlations; some cross a single-test band by chance, and the "most exposed" firm is partly the luckiest. | One prespecified main test; every spec logged in `specs_tried.md`; lag scans labelled exploratory, with a simulated family-wise band. |
| **Levels look related by chance** | Two trending price series can look like they move together. | Inference uses daily changes only; `levels.png`, `stocks_vs_gpu.png` are captioned "descriptive only". |
| **Stale GPU prices / autocorrelation** | Rental prices may not update every day, so errors are autocorrelated and HC1 SEs are too small. | Newey–West (HAC, 5 lags) SEs reported next to HC1. |
| **One short regime** | About 2.3 years (2024-06-25 to 2026-09-30) is one AI-boom regime; results may not hold in a downturn. | Disclosed. Rolling 90-day correlations (`correlation_tests.png`) show stability within the sample only. |
| **Merges drop or duplicate rows** | Joins of returns, factors and GPU prices can silently lose dates. | `validate="m:1"` and unique-key asserts; `code/poc.py` prints the rows and dates each merge drops. |
| **Inputs change under us** | Yahoo re-adjusts history and French publishes new vintages. | Prices and French factors committed with pull dates; pull scripts in the repo. |
| **Calendar-day price files use a future close** | The weekend/holiday fill in `stock_adjusted_closing_prices_daily.csv` averages in the next close. | Those files are not used for returns; the pipeline reads the trading-day file only. |
