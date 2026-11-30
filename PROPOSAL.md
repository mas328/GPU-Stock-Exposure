# Proposal: Tracking Correlation Between GPU Rental Prices and Stock Returns

By Drew Hetzer, Matt Stugart, Cullen Kingston

## Research Question

To find out if stock returns respond to GPU rental prices, we propose the following question:

**Do GPU rental prices and stock returns move together on the same day?**

We would also like to answer these specific questions.

- Do changes in compute prices lead or lag changes in stocks?
- Which companies' share prices are most exposed to the cost of compute?

## Data Set

The unit of observation is a firm-day. It is one stock to one trading day. Stock prices cover December 12th, 2023 to November 5th, 2026. The estimation window (the rows actually in the regressions) is **June 25th, 2024 to September 30th, 2026**: it starts when the H100 GPU series starts and ends at the last date in the Ken French factor file. See `README.md`. Each row has the stock's daily return, excess market return, risk-free rate, excess return, and GPU rental prices from ORNN.

We include 30 firms to identify correlations: 11 that sell compute (NVDA, AMD, IREN, ORCL, AVGO, MRVL, MU, INTC, MSFT, AMZN, GOOGL), 6 that buy compute or sell software (META, ADBE, CRM, NOW, SNOW, PLTR), 7 in power and data center infrastructure (VST, VRT, DELL, HPE, ANET, ETN, CEG) and 6 controls with lower direct compute exposure (KO, PG, PEP, CL, WMT, COST). The list was expanded from 10 firms on 2026-11-29.

The must-have variables are the stock returns, the risk-free rate, excess market return, and GPU prices. The stock prices are adjusted closing prices from Yahoo Finance. Excess market return and risk-free rate come from the Ken French Data Library.

## The Method

We examine whether changes in GPU rental prices are associated with stock returns and whether this relationship differs across compute suppliers, buyers, infrastructure companies, and comparable firms.

Our pipeline has four main steps:

1. **Prepping the Data:** Use the data-processing script (`code/poc.py`) to calculate the adjusted stock returns and combine them with the GPU price changes, market returns, and the risk-free rate. We use actual trading-day stock returns and align the GPU price changes to the same intervals. This incorporates weekend GPU movements into the next trading-day observation. Then, it replaces the current fake GPU data with the real Ornn data before coming to conclusions.

2. **Estimate Stock Exposure:** Run a separate regression for each stock to measure its relationship against each GPU rental-price index, controlling for market movements. Then compare the results across suppliers, buyers, infrastructure companies, and the control firms.

3. **Explore Relationships:** Create price charts, scatterplots, and daily, five-day, and rolling correlations across the six GPU indexes. Use lead-lag analysis to explore whether GPU price changes precede or follow stock returns. These analyses identify associations rather than establish causation.

4. **Reproduce and Present:** Use the pipeline runner (`code/run_all.py`) to regenerate the analysis tables and figures.

## Threats and checks

**Threat: GPU public data exposure**
- **Reason:** Ornn requested that the data remain private.
- **Check:** Created fake GPU data that copied the rows and columns of the real data to prevent public exposure.

**Threat: Alternative sources cause GPU price movement**
- **Reason:** AI news, such as earnings or model launches, can move both GPU prices and AI stocks.
- **Check:** Add more controls such as the Fama-French factors or a semiconductor index and compare the betas.

**Threat: Merges**
- **Reason:** Rows could be silently dropped or duplicated when joining returns, Ken French factors, and GPU pricing.
- **Check:** Print the row count before and after each merge. List any dropped dates and the reason for each.

## Bibliography

Bowen, Donald. "9.5. Estimating Better Models." *LeDataSciFi-2025*, 2025, ledatascifi.github.io/ledatascifi-2025/content/05/05c_factorloadings.html.

French, Kenneth R. "Data Library." *Kenneth R. French*, Tuck School of Business at Dartmouth, mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html.

"Microsoft Corporation (MSFT) Stock Price." *Yahoo! Finance*, yahoo.com.

