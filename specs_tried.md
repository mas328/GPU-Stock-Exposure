# Specifications tried

Every regression, correlation grid, lag range, GPU series and timing rule we have run, **including
the ones that are exploratory or didn't work**, with the date first run. If a script computes it,
it is listed here. Rows 1–17 and 19 use FAKE GPU data, so those numbers are placeholders; rows 18 and 20 use real data. Row 17 (the dashboard) was removed on 2026-11-29.

## Main test (prespecified, 2026-11-20, before any REAL Ornn data is in the pipeline)

> **b_gpu from `ex_ret = a + b_mkt·mkt_rf + b_gpu·d_gpu + b_ctrl·ex_qqq`, daily, one regression
> per stock, GPU series = H100, timing rule = `same_day`, HC1 standard errors.**
> Row in `output_fakedata/compute_betas.csv`: `primary == True`.
> The question is whether the 8 exposed stocks have b_gpu different from zero, and different
> from the controls KO and PG. Everything else below is a robustness check or exploratory.

Why this one: H100 has the longest Ornn history of the GPU series. The `same_day` rule matches the
time stamps on Ornn's real exports (17:00 and 19:00 UTC, before the 4:00 pm ET close; still
unconfirmed, see README "Timing"). The QQQ control is there so a compute beta isn't just the
Nasdaq/AI factor (instructor audit A3).

## Log

### Sample expansion selected 2026-11-29, before estimating the expanded sample

The raw stock-price sample expands from 10 to 30 firms over the same 2023-12-12 through
2026-11-05 window. Selection is based on business exposure and historical price coverage,
before running regressions or correlation scans on the additional firms.

| Group | Original tickers | Additional tickers | Selection rationale |
|---|---|---|---|
| Sell compute / chips and cloud | NVDA, AMD, IREN, ORCL | AVGO, MRVL, MU, INTC, MSFT, AMZN, GOOGL | Chips, memory, connectivity and cloud services extend the supply-side comparison. Cloud providers also buy compute. |
| Buy compute / software | META, ADBE | CRM, NOW, SNOW, PLTR | Enterprise applications, analytics and AI software extend the application-layer comparison. |
| Power / datacenter infrastructure | VST, VRT | DELL, HPE, ANET, ETN, CEG | Servers, networking, power equipment and electricity generation extend infrastructure coverage. |
| Controls | KO, PG | PEP, CL, WMT, COST | Consumer products and retail provide lower direct compute exposure. |

This records a data-preparation change only. The historical log below and existing committed
analysis outputs still describe the 10-firm runs. Log expanded-sample specifications when run.

| # | First run | Script | Spec | Firms | GPU series | Timing rule | Lags | # stats | Role | Result / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2026-10-23 | (Oct. version, removed) | S1 same-day beta: `ex_ret ~ mkt_rf + d_gpu` | POC 5 (NVDA, MSFT, ORCL, PLTR, KO) | H100 / US / on-demand | not recorded | 0 | 5 | Checkpoint 1 pipeline test | FAKE; placeholders |
| 2 | 2026-10-23 | (Oct. version, removed) | S2 = S1 + ex_qqq | POC 5 | H100 | not recorded | 0 | 5 | robustness | FAKE; placeholders |
| 3 | 2026-10-23 | (Oct. version, removed) | S3 = S1 + leads/lags of d_gpu ±2 | POC 5 | H100 | not recorded | −2..+2 | 25 | exploratory | FAKE; placeholders |
| 4 | 2026-11-13 | `code/poc.py` | `base`: `ex_ret ~ mkt_rf + d_gpu`, HC1 | 10 | H100 | `next_day` (17:00 ET assumption) | 0 | 10 | was the headline at Checkpoint 2 | FAKE. Superseded by #7 as headline; kept as robustness |
| 5 | 2026-11-13 | `code/graph.py` | corr(ex_ret_t, d_gpu_{t−lag}) (was written with k = −lag until 2026-11-20; same numbers, axis flipped to the project convention) | 10 | H100 | `next_day` until 2026-11-20, then `same_day` | lag = −5..+5 | 110 | exploratory | FAKE. Max \|r\| 0.126 < family-wise band 0.136 (p = 0.12) |
| 6 | 2026-11-13 | `code/plot.py` | scatter + corr(ex_ret, d_gpu), same day | 10 | H100 | as #5 | 0 | 10 | descriptive | FAKE |
| 7 | 2026-11-20 | `code/poc.py` | `+qqq`: base + ex_qqq | 10 | H100 | `same_day` | 0 | 10 | **MAIN TEST** | FAKE; placeholders |
| 8 | 2026-11-20 | `code/poc.py` | `+qqq` | 10 | H100 | `next_day` | 0 | 10 | timing robustness | FAKE |
| 9 | 2026-11-20 | `code/poc.py` | `base` | 10 | H100 | `same_day` | 0 | 10 | how much QQQ absorbs | FAKE. 4/10 b_gpu flip sign vs #4 (timing matters) |
| 10 | 2026-11-20 | `code/poc.py` | `+smh`: base + ex_smh | 10 | H100 | `same_day` and `next_day` | 0 | 20 | robustness (semiconductor factor) | FAKE |
| 11 | 2026-11-13 | `code/make_chart.py` | corr of 1-day returns, stock × GPU | 10 | A100, B200, B300, H100, H200, RTX PRO 6000 | `same_day` (was an inline ffill; same mapping) | 0 | 60 | descriptive | FAKE → `correlation_daily.csv` |
| 12 | 2026-11-13 | `code/make_chart.py` | corr of 5-day returns, stock × GPU | 10 | 6 GPUs | `same_day` | 0 | 60 | descriptive | FAKE → `correlation_weekly.csv` |
| 13 | 2026-11-20 | `code/make_chart.py` | #11 and #12 under the other rule | 10 | 6 GPUs | `next_day` | 0 | 120 | timing robustness | FAKE → `correlation_*_next_day.csv` |
| 14 | 2026-11-13 | `code/make_correlation.py` | weekly-return scatter + corr, stock vs GPU average | 10 | equal-weight avg of 6 GPU daily changes | `same_day` | 0 | 10 | descriptive | FAKE |
| 15 | 2026-11-13 | `code/make_correlation.py` | rolling 90-day corr, daily, stock vs GPU average | 10 | GPU average | `same_day` | 0 | 10 series | descriptive | FAKE |
| 16 | 2026-11-13 | `code/make_correlation.py` | lead-lag corr(ret_t, gavg_{t−lag}), "best lag" per stock | 10 | GPU average | `same_day` | −20..+20 | 410 | exploratory | FAKE. Max \|r\| 0.102 (PG, −18) passes the one-test band 0.073 but not the family-wise band 0.134 (p = 0.91) |
| 17 | 2026-11-13 | `app.py` | dashboard: `ex_ret ~ mkt_rf + d_gpu` + lead/lag k = −5..+5 on any date range the user picks | user-chosen | H100 | as `final_rows.csv` (`same_day` from 2026-11-20) | −5..+5 | user-driven | descriptive / interactive | Not a test; anything the viewer finds by changing dates is a search |
| 18 | 2026-11-29 | `code/run_all.py --ornn` | #5, #7–#14 and #16 rerun unchanged on real Ornn data (exports dated 2026-11-29); #6 and #15 also run, kept private | 10 | as in each row | as in each row | as in each row | as in each row | first real-data run; #7 remains the **MAIN TEST** | Estimates in `results_ornn/` |
| 19 | 2026-11-29 | `code/run_all.py` | #5, #7–#16 rerun on the 30-firm sample | 30 | as in each row (FAKE) | as in each row | as in each row | 30 per spec and rule; lag grids 330 and 1,230 | pipeline check | FAKE; placeholders |
| 20 | 2026-11-29 | `code/run_all.py --ornn` | #5–#16 on real Ornn data, 30-firm sample | 30 | as in each row (real) | as in each row | as in each row | as #19 | #7 is the **MAIN TEST** | HC1 p < 0.05: CL, KO, MRVL; HAC: CL, KO. Lead/lag max \|r\| 0.120 < band 0.183. Estimates in `results_ornn/` |

Total so far: several thousand correlations and a few hundred regressions across FAKE and real runs. With that many, some will look
significant by chance. Only #7 is the test; the "most exposed" firm in any exploratory grid is
partly the luckiest one.

## How the exploratory scans are corrected for multiple testing

`code/multiple_testing.py` simulates the largest |r| across a whole grid when there is no relationship.
It circularly shifts the GPU series by a random offset (2,000 draws, seed 331), which keeps each
series' own autocorrelation but breaks any alignment between the GPU series and stock returns. The 95th
percentile is the family-wise band, drawn as a red dashed line on `leadlag.png` and
`correlation_tests.png` and saved in `output_fakedata/leadlag_scan_test.csv`, with the Bonferroni band
for comparison. A bar inside that band is not evidence of a lead or lag.

## Judgment calls to revisit

- **Timing rule.** `same_day` is primary because of the time stamps on Ornn's exports. If Ornn
  says prices are set after 4:00 pm ET, switch `PRIMARY_RULE` in `code/gpu_timing.py` to `next_day`
  and log the change here; the main test is then #8.
- **Group assignments.** META is in AI-heavy software but is one of the largest GPU buyers.
  ORCL and IREN are closer to pure GPU rental.
- **GPU series.** H100 for the main test; the GPU average appears only in descriptive and
  exploratory work.
- **Standard errors.** HC1 for the main test, with Newey–West (HAC, 5 lags) reported alongside in
  every `compute_betas.csv` row since 2026-11-20 (instructor audit A6). 5 lags = one trading week.
