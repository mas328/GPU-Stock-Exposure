# Status (2026-11-29)

Team GPU Stock Exposure: Drew Hetzer, Matt Stugart, Cullen Kingston. Seed 15, compute costs:
which stocks are exposed to GPU prices? Industry partner: Ornn. The Checkpoint 1 memo is in
[`archive/STATUS_checkpoint1.pdf`](archive/STATUS_checkpoint1.pdf).

## Where we are

- **Real-data results are in for 30 firms** (`results_ornn/`, estimates only). No convincing
  evidence of a compute beta (README "Main test").
- **Both runs reproduce.** `python code/run_all.py` (FAKE, anyone) and `--ornn` (team, private data)
  end with `code/hand_check.py`.
- The Streamlit dashboard code was removed; a replacement presentation page (HTML) is still to do.

## Next

1. Build the HTML page for the Dec 1 presentation and link its URL in the README.
2. Review `audits/05_audit_response.md` as a team.
3. Get Ornn's publication time for each daily price (open limitation).
4. Merge `ornn-results` into `main`.

## Risks

- Ornn's data covers about two years, which is a single AI-boom regime.
- The price dated D mostly measures D − 1, so daily betas test a delayed reaction.
