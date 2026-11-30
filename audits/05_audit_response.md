# Response to the Checkpoint 3 instructor audit (`audits/04_instructor_audit.md`)

Branch `ornn-results`, merged into `main` on 2026-11-29. The audit covers `19b7b0f`. It left no Checkpoint 2 findings open.

| Finding | Status |
|---|---|
| B1 · Blocking · v1 results do not exist yet | **Fixed** (on `main`) |
| B2 · Minor · `b_mkt` in the `+qqq` specification | **Fixed** by labelling and reporting the market-only beta |

**Paths changed since the audit.** The pipeline moved into `code/`, and `outputs/` is now
`output_fakedata/`. Run `python code/run_all.py`
(FAKE data) or `python code/run_all.py --ornn` (real data, team only).

## B1 · v1 results: real data and 30 firms

**Fixed.**

1. **Firms.** 30 firms in four fixed groups: sell compute (11), buy compute / software (6), power and
   datacenter infrastructure (7) and controls (6). The selection was logged in `specs_tried.md`
   before the expanded sample was estimated (commit `8840a0c`). The list is in `code/tickers.py`.
   The expansion to 30 firms in the pipeline is in commit `cf2a21c`, which also added this response.
2. **Real data, locally.** Ornn's files stay in git-ignored `data/ornn/`. The real run checks them
   against `ornn_checksums.sha256`, writes everything to git-ignored `outputs_private/`, and copies
   an allow-list of estimate-only files to `results_ornn/` (commit `5294787`).
3. **FAKE stays the default**, so anyone can rerun the code. `output_fakedata/` is the FAKE run;
   `results_ornn/` is the real one, tagged `gpu_source=Ornn` in `compute_betas.csv`.
4. **No Ornn series committed.** No price levels or daily changes are in `results_ornn/`. A scan of
   the working tree for dates paired with real values, and for runs of real prices, found none on
   2026-11-29. The scanner is not part of the repo.

### Results

From `results_ornn/compute_betas.csv`, `primary == True`: H100, `same_day`, market + QQQ,
2024-06-25 to 2026-09-30, 569 trading days per firm.

| Group | Firms | Mean compute beta | Move per +10% H100 price (pp) | p < 0.05, HC1 | p < 0.05, HAC |
|---|---|---|---|---|---|
| Sell compute | 11 | 0.0180 | 0.18 | MRVL (negative) | none |
| Buy compute / software | 6 | 0.0007 | 0.01 | none | none |
| Power / infrastructure | 7 | 0.0039 | 0.04 | none | none |
| Controls | 6 | 0.0202 | 0.20 | KO, CL | KO, CL |

- **No convincing evidence of a compute beta.** 3 of 30 firms pass at 5% under HC1 and 2 under HAC;
  about 1.5 would be expected by chance. The two that pass under both are controls.
- **Largest estimate:** IREN, 0.100 (about 1.0 pp per +10%), t = 1.31.
- **Group means are descriptive.** We have not run a formal test of group differences.
- **Timing:** 11 of 30 market-only betas change sign between `same_day` and `next_day`. Under
  `next_day` (market + QQQ, HAC), ADBE, NOW and KO pass at 5%.
- **Lead/lag (exploratory):** the largest |r| over 30 firms and lags −5 to +5 is 0.120, below the
  simulated family-wise 95% band of 0.183 (p = 0.75).

Graphs: `results_ornn/graph1`–`graph5`.

## B2 · Market beta in the control specifications

**Fixed.**

- Market betas are read from the `base` rows. In the `+qqq` and `+smh` rows, `b_mkt` is the market
  beta net of that ETF and is not interpreted (README "Main test"). For example, AMD is 2.26 in
  `base` and −2.23 in `+qqq`.
- The correlation between `mkt_rf` and `ex_qqq` over the 569 days is **0.946** (README).
- The presentation graphs show compute betas only. The dashboard the audit mentions has been removed;
  its replacement is the presentation website at https://mas328.github.io/GPU-Stock-Exposure/
  (source in `site/`, estimates only).

## Still open (disclosed)

| Limitation | Where |
|---|---|
| **Publication time.** Ornn's 2026-11-29 export labels each price "24h window ending 12:00 AM ET" on its date. That describes the period measured. Ornn has not confirmed when the price is published; `same_day` assumes it is before that day's close. | README "Timing" |
| **One-day offset.** Read literally, the price dated D measures rentals on D − 1, so the main test pairs day D returns with the previous day's rental activity. A same-period regression was not prespecified and has not been run; the lag −1 correlations only approximate it. | README "Timing" |
| **Hindsight selection.** The 30 firms were chosen knowing which companies are in the AI trade. | README "Threats to validity" |
| **One short regime.** 2024-06-25 to 2026-09-30 is a single AI-boom period. | README "Threats to validity" |
| **Multiple testing.** No correction is applied across the 30 beta tests; about 1.5 would pass at 5% by chance. | README "Threats to validity" |
| **Group differences.** Group means are descriptive; no formal test was run. | README "Threats to validity" |
