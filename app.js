/* Presentation logic: scenes, controls, navigation. Numbers come from window.DATA. */
(function () {
  "use strict";
  const D = window.DATA, NOTES = window.NOTES, Charts = window.Charts;
  const $ = id => document.getElementById(id);
  const Z = 1.96;
  const GROUP_OF = {};
  D.groups.forEach(g => g.tickers.forEach(t => (GROUP_OF[t] = g)));
  const ALL = D.groups.flatMap(g => g.tickers);
  const SPEC_NAME = { base: "Market only", "+qqq": "Market + QQQ", "+smh": "Market + SMH" };
  const RULE_NAME = { same_day: "Same-day", next_day: "Next-day" };
  const MAIN = { rule: "same_day", spec: "+qqq", se: "hc1" };
  const fresh = () => Object.assign({ group: "all", sort: "group", search: "", view: "coef" }, MAIN);

  const S = Object.assign({ scene: 0, mode: "present", selected: "NVDA", company: "NVDA", guess: null,
    step: 1, slope: .6, shock: 10 }, fresh());

  /* ---------- helpers ---------- */
  function h(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : v);
    }
    kids.flat(Infinity).forEach(c => c !== null && c !== undefined && c !== false && n.append(c));
    return n;
  }
  const signed = (v, d = 3) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const pval = t => erfc(Math.abs(t) / Math.SQRT2);
  function erfc(x) {                 // Numerical Recipes approximation, relative error < 1.2e-7
    const t = 1 / (1 + .5 * x);
    return t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (.37409196 + t * (.09678418 + t * (-.18628806 + t * (.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-.82215223 + t * .17087277)))))))));
  }
  function estimate(t, rule = S.rule, spec = S.spec, se = S.se) {
    const row = (D.estimates[`${rule}|${spec}`] || {})[t];
    if (!row) return null;
    const s = se === "hc1" ? row.se : row.seh;
    if (!Number.isFinite(row.b) || !Number.isFinite(s)) return null;
    return Object.assign({ b: row.b, s, lo: row.b - Z * s, hi: row.b + Z * s, p: pval(row.b / s) }, { row });
  }
  const significant = (rule, spec, se) => ALL.filter(t => { const e = estimate(t, rule, spec, se); return e && e.p < .05; });
  const isMain = () => S.rule === MAIN.rule && S.spec === MAIN.spec;
  const specLabel = () => `${RULE_NAME[S.rule]} timing · ${SPEC_NAME[S.spec]} · ${S.se.toUpperCase()}` + (isMain() ? " · main test" : "");
  // null if any member is missing: a partial group average would be misleading, and zero would be invented
  const groupMean = (g, rule = MAIN.rule, spec = MAIN.spec) => {
    const found = g.tickers.map(t => estimate(t, rule, spec, "hc1"));
    return found.every(Boolean) ? found.reduce((a, e) => a + e.b, 0) / found.length : null;
  };
  const flipped = (a, b) => ALL.filter(t => a(t) && b(t) && (a(t).b > 0) !== (b(t).b > 0));

  // fixed x-range over every estimate and both SE types, so scales never jump between specifications
  const DOMAIN = (() => {
    let m = 0, lo = 0;
    Object.values(D.estimates).forEach(s => Object.values(s).forEach(r => {
      const w = Z * Math.max(r.se, r.seh); m = Math.max(m, r.b + w); lo = Math.min(lo, r.b - w);
    }));
    return [Math.floor(lo * 20) / 20, Math.ceil(m * 20) / 20];
  })();

  function seg(label, key, options, after) {
    return h("div", { class: "seg", role: "group", "aria-label": label }, h("span", {}, label),
      options.map(([value, name]) => h("button", { "data-key": `${key}:${value}`, "aria-pressed": String(S[key] === value),
        onclick: () => { S[key] = value; (after || render)(); } }, name)));
  }
  function chip(g, str) { return h("span", { class: "chip" }, Charts.markerSVG(g.shape, g.color), str || g.name); }

  function visibleTickers() {
    const q = S.search.trim().toLowerCase();
    let list = ALL.filter(t => (S.group === "all" || GROUP_OF[t].id === S.group) &&
      (!q || t.toLowerCase().includes(q) || D.companies[t].name.toLowerCase().includes(q)));
    if (S.sort === "name") list.sort();
    if (S.sort === "beta") list.sort((a, b) => (estimate(b)?.b ?? -Infinity) - (estimate(a)?.b ?? -Infinity));
    return list;
  }

  /* ---------- scenes ---------- */
  function sceneQuestion() {
    return [h("div", { class: "hero" },
      h("div", { class: "row" }, h("span", { class: "badge real" }, "FIN331"), h("span", { class: "muted small" }, "Drew Hetzer · Matt Stugart · Cullen Kingston")),
      h("h1", {}, "When renting a GPU gets more expensive, ", h("em", {}, "whose stock wins or loses?")),
      h("p", { class: "muted" }, "Do changes in GPU rental prices help explain stock returns after accounting for broader market and technology-stock movements?"),
      h("h3", {}, "Your guess: which group is most exposed?"),
      h("div", { class: "poll" }, D.groups.map(g => h("button", { "data-key": "guess:" + g.id, "aria-pressed": String(S.guess === g.id),
        onclick: () => { S.guess = g.id; render(); } }, chip(g), h("small", {}, `${g.tickers.length} companies`)))),
      h("p", { class: "muted small", "aria-live": "polite" }, S.guess ? `Locked in: ${D.groups.find(g => g.id === S.guess).name}. We will come back to it.` : "Show of hands, then click the room's choice."))];
  }

  function sceneCompanies() {
    const t = S.company, c = D.companies[t], g = GROUP_OF[t];
    return [h("div", { class: "row between" }, h("h2", {}, "Four groups, four different stories"),
        h("span", { class: "badge real" }, `Planned ${D.meta.firms} firms · Estimated ${ALL.length}`)),
      h("div", { class: "groups grow" }, D.groups.map(gr => h("section", { class: "group", style: `--c:${gr.color}` },
        h("h3", {}, chip(gr)), h("p", {}, gr.blurb),
        h("div", { class: "tiles" }, gr.tickers.map(x => h("button", { "data-key": "company:" + x, "aria-pressed": String(x === t),
          "aria-label": `${x}, ${D.companies[x].name}`, onclick: () => { S.company = S.selected = x; render(); } }, x)))))),
      h("div", { class: "panel detail", style: `border-left:8px solid ${g.color}`, "aria-live": "polite" },
        h("div", {}, h("h3", {}, `${t} · ${c.name}`), h("div", { class: "muted small" }, chip(g))),
        h("div", {}, h("h4", {}, "Business"), h("p", {}, c.role)),
        h("div", {}, h("h4", {}, "Why it is in the study"), h("p", {}, c.why)))];
  }

  // "x_{abc}" -> x with a real subscript
  const math = str => str.split(/_\{([^}]*)\}/).map((part, i) => (i % 2 ? h("sub", {}, part) : part));

  function sceneMethod() {
    const terms = [
      ["r − r_{f}", "Stock excess return: the stock's daily return minus the risk-free rate."],
      ["β_{mkt} · Mkt", "Market excess return: removes broad market moves."],
      ["β_{gpu} · ΔGPU", "Compute beta × daily % change in the H100 rental price. Our focus."],
      ["β_{qqq} · QQQ", "QQQ excess return: a control for technology-stock moves."]];
    const demoBox = h("div", { class: "chartbox grow panel" });
    const nodes = [h("div", { class: "row between" }, h("h2", {}, "Compute beta: one regression per company"),
        h("div", { class: "row" }, h("button", { "data-key": "step", onclick: () => { S.step = S.step >= 4 ? 1 : S.step + 1; render(); } }, S.step >= 4 ? "Start equation again" : `Reveal next term (${S.step} of 4)`),
          h("button", { "data-key": "all", onclick: () => { S.step = 4; render(); } }, "Show all"))),
      h("div", { class: "equation" }, terms.map(([sym, lab], i) => [i === 1 ? h("span", { class: "op", "aria-hidden": "true" }, "=") : i > 1 ? h("span", { class: "op", "aria-hidden": "true" }, "+") : null,
        h("button", { class: "term" + (i >= S.step ? " off" : "") + (i === 2 ? " key" : ""), "data-key": "term:" + i, onclick: () => { S.step = i + 1; render(); } },
          h("span", { class: "sym" }, i === 1 ? "α + " : null, math(sym)), h("span", { class: "lab" }, lab))]), h("span", { class: "op", "aria-hidden": "true" }, "+ ε")),
      h("p", {}, "Compute beta measures an ", h("strong", {}, "association"), ", conditional on the model's controls. It does not show that GPU prices cause returns."),
      h("div", { class: "row grow", style: "align-items:stretch" },
        h("div", { class: "col grow", style: "flex:1.15" },
          h("div", { class: "row" }, h("span", { class: "badge" }, "SYNTHETIC DEMO"), seg("Made-up slope", "slope", [[0, "0"], [.6, "+0.6"], [-.6, "−0.6"]])), demoBox),
        h("div", { class: "panel col", style: "flex:.85; justify-content:center" },
          h("h3", {}, "The real sample"),
          h("div", { class: "big" }, `${D.meta.days} days`),
          h("p", {}, `${D.meta.start} to ${D.meta.end}, ${D.meta.firms} companies, ${D.meta.gpu}.`),
          h("p", { class: "muted small" }, "Only dates where every input overlaps: it starts with the H100 price history and ends with the last market-factor date."),
          h("p", { class: "small" }, "Main test, fixed in advance: H100, same-day timing, market + QQQ. HC1 standard errors, with HAC (Newey–West, 5 lags) alongside.")))];
    queueMicrotask(() => Charts.demo(demoBox, S.slope));
    return nodes;
  }

  function resultControls(extra) {
    return h("div", { class: "controls" },
      seg("Group", "group", [["all", "All"], ...D.groups.map(g => [g.id, g.id === "sell" ? "Sellers" : g.id === "buy" ? "Buyers" : g.id === "power" ? "Power" : "Consumer"])]),
      extra,
      h("input", { type: "search", id: "search", placeholder: "Search company", "aria-label": "Search company by ticker or name", value: S.search,
        oninput: e => { S.search = e.target.value; const v = visibleTickers(); if (S.search && v.length === 1) S.selected = v[0]; render(); } }));
  }
  const sortSeg = () => seg("Sort", "sort", [["group", "Group"], ["name", "Name"], ["beta", "Beta"]]);

  function detailPanel() {
    const t = S.selected, e = estimate(t), g = GROUP_OF[t];
    if (!e) return h("div", { class: "panel" }, h("h3", {}, t), h("p", {}, "This specification is unavailable."));
    const baseRow = D.estimates[`${S.rule}|base`]?.[t];
    return h("div", { class: "panel col", "aria-live": "polite", style: `border-top:6px solid ${g.color}` },
      h("div", {}, h("h3", {}, `${t} · ${D.companies[t].name}`), h("div", { class: "small muted" }, chip(g))),
      h("div", { class: "big" }, signed(e.b)),
      h("dl", {},
        h("dt", {}, "95% interval"), h("dd", {}, `${signed(e.lo)} to ${signed(e.hi)}`),
        h("dt", {}, `Std. error (${S.se.toUpperCase()})`), h("dd", {}, e.s.toFixed(3)),
        h("dt", {}, "p-value"), h("dd", {}, e.p.toFixed(3)),
        h("dt", {}, "Market beta¹"), h("dd", {}, baseRow ? baseRow.bm.toFixed(2) : "unavailable"),
        S.spec !== "base" ? [h("dt", {}, `Mkt coef., net ${S.spec.slice(1).toUpperCase()}`), h("dd", {}, e.row.bm.toFixed(2)),
          h("dt", {}, `${S.spec.slice(1).toUpperCase()} coefficient`), h("dd", {}, e.row.bc === null ? "unavailable" : e.row.bc.toFixed(2))] : null,
        h("dt", {}, "R²"), h("dd", {}, e.row.r2.toFixed(2)),
        !isMain() ? [h("dt", {}, "Main-test beta"), h("dd", {}, estimate(t, MAIN.rule, MAIN.spec) ? signed(estimate(t, MAIN.rule, MAIN.spec).b) : "unavailable")] : null),
      h("div", { class: "small muted" }, "¹ From the market-only model."),
      h("div", { class: "small" }, e.p < .05 ? "Interval excludes zero (one test, not corrected for searching 30)." : "Interval includes zero: no statistically significant evidence."));
  }

  function takeaway() {
    const list = significant(S.rule, S.spec, S.se), n = ALL.length;
    const controls = list.filter(t => GROUP_OF[t].id === "control");
    return h("div", { class: "takeaway", "aria-live": "polite" },
      h("strong", {}, `${list.length} of ${n} pass 5%`), list.length ? ` (${list.join(", ")}; ${controls.length} of them consumer comparison firms). ` : ". ",
      `About ${(.05 * n).toFixed(1)} would pass by chance. No convincing evidence of GPU price exposure; this is not proof of zero.`);
  }

  function coefArea(rows) {
    const box = h("div", { class: "chartbox" });
    const holder = h("div", { class: "results" }, box, h("div", { class: "side" }, detailPanel()));
    queueMicrotask(() => {
      const plot = Charts.coefPlot(box, DOMAIN, pick);
      const data = rows.map(t => {
        const e = estimate(t); if (!e) return null;
        return { t, group: GROUP_OF[t], b: e.b, lo: e.lo, hi: e.hi, ref: S.scene === 4 && !isMain() ? estimate(t, MAIN.rule, MAIN.spec)?.b ?? null : null };
      }).filter(Boolean);
      if (previous.size) animateFrom(plot, data); else plot.update(data, { selected: S.selected });
      previous = new Map(data.map(d => [d.t, d]));
    });
    return holder;
  }
  let previous = new Map();
  // draw the previous values first so the new plot glides from them
  function animateFrom(p, data) {
    const old = data.map(d => Object.assign({}, d, previous.has(d.t) ? { b: previous.get(d.t).b, lo: previous.get(d.t).lo, hi: previous.get(d.t).hi } : {}));
    p.update(old, { selected: S.selected });
    p.update(data, { selected: S.selected });
  }

  function missingNote(rows) {
    const gone = rows.filter(t => !estimate(t));
    return gone.length ? h("div", { class: "small", role: "status" }, `Unavailable for this specification (not plotted): ${gone.join(", ")}.`) : null;
  }

  function sceneResults() {
    const rows = visibleTickers();
    return [h("div", { class: "row between" }, h("h2", {}, "Most intervals cross zero"), h("span", { class: "badge real" }, "REAL ORNN ESTIMATES")),
      resultControls([sortSeg(), seg("Uncertainty", "se", [["hc1", "HC1"], ["hac", "HAC"]])]),
      h("div", { class: "row between small muted" }, h("span", {}, specLabel() + " · bars are 95% intervals (beta ± 1.96 × SE)"), h("span", { class: "row" }, D.groups.map(g => chip(g)))),
      coefArea(rows), missingNote(rows), takeaway()];
  }

  function sceneSensitivity() {
    const top = h("div", { class: "row between" }, h("h2", {}, "Does the answer change?"),
      seg("View", "view", [["coef", "Model & timing"], ["lag", "Lead / lag"]]));
    if (S.view === "lag") return [top, ...lagView()];
    const base = flipped(t => estimate(t, "same_day", "base"), t => estimate(t, "next_day", "base"));
    const changed = flipped(t => estimate(t), t => estimate(t, MAIN.rule, MAIN.spec));
    const now = significant(S.rule, S.spec, S.se);
    return [top,
      resultControls([seg("Model", "spec", [["base", "Market only"], ["+qqq", "+ QQQ"], ["+smh", "+ SMH"]]),
        seg("Timing", "rule", [["same_day", "Same-day"], ["next_day", "Next-day"]]), seg("SE", "se", [["hc1", "HC1"], ["hac", "HAC"]]), sortSeg()]),
      h("div", { class: "row between small muted" }, h("span", {}, specLabel()), h("span", {}, isMain() ? "Change a control to compare with the main test." : "Filled = selected model · Hollow = main test")),
      coefArea(visibleTickers()),
      missingNote(visibleTickers()),
      h("div", { class: "takeaway", "aria-live": "polite" }, h("strong", {}, `${now.length} of ${ALL.length} pass 5%`), now.length ? ` (${now.join(", ")}). ` : ". ",
        isMain() ? `Across timing rules, ${base.length} of ${ALL.length} market-only betas change sign.` : `${changed.length} of ${ALL.length} betas change sign versus the main test.`,
        " Same-day: a price dated D is paired with day D; next-day: with the following trading day.")];
  }

  function lagView() {
    const L = D.leadlag, rows = visibleTickers().map(t => ({ t, values: L.corr[t] })).filter(r => r.values);
    const hits = ALL.reduce((a, t) => a + L.corr[t].filter(v => Math.abs(v) > L.pointBand).length, 0);
    const over = ALL.reduce((a, t) => a + L.corr[t].filter(v => Math.abs(v) > L.fwBand).length, 0);
    const box = h("div", { class: "chartbox grow" });
    queueMicrotask(() => Charts.heatmap(box, rows, L.lags, { point: L.pointBand, family: L.fwBand }, S.selected, t => { S.selected = t; render(); }));
    return [resultControls([sortSeg()]),
      h("div", { class: "row between small" }, h("span", {}, "Correlation of stock excess return on day t with GPU change on day t − lag. ", h("strong", {}, "Positive lag = GPU change comes first.")),
        h("span", { class: "muted" }, "H100 · same-day timing only (other timing unavailable) · exploratory")),
      h("div", { class: "small muted" }, `White outline: |r| > ${L.pointBand.toFixed(3)}, the single-test 95% band. ★: |r| > ${L.fwBand.toFixed(3)}, the simulated 95% band for all ${L.nTests} tests. Red positive, blue negative.`),
      box,
      h("div", { class: "takeaway" }, h("strong", {}, `${hits} of ${L.nTests} pass the single-test band; about ${(.05 * L.nTests).toFixed(1)} expected by chance. ${over} pass the all-tests band.`),
        ` Largest |r| = ${L.maxAbs.toFixed(3)} (p = ${L.pMax.toFixed(2)} for the largest in a grid this size). No reliable lead or lag.`)];
  }

  function sceneMeaning() {
    const t = S.selected, g = GROUP_OF[t], e = estimate(t);
    // The slider and its labels are built once; only text changes while dragging.
    const shockText = h("strong", { class: "big", id: "shockValue" }), effect = h("div", { class: "effect", id: "effect", style: `color:${g.color}` }),
      ci = h("p", { id: "effectCI" }), math = h("p", { class: "small muted", id: "effectMath" });
    function paint() {
      // decimal returns: effect (pp) = beta x change (%). A negative change swaps the interval ends.
      const k = S.shock, v = e.b * k + 0, a = e.lo * k, b = e.hi * k, lo = Math.min(a, b) + 0, hi = Math.max(a, b) + 0;
      shockText.textContent = signed(k, 0) + "%";
      effect.textContent = signed(v, 2) + " pp";
      ci.textContent = `95% interval: ${signed(lo, 2)} to ${signed(hi, 2)} pp`;
      math.textContent = `${signed(e.b)} × ${signed(k, 0)} = ${signed(v, 2)} pp · controls held fixed · ${specLabel()}`;
    }
    const slider = h("input", { type: "range", min: -20, max: 20, step: 1, value: S.shock, id: "shock", "aria-label": "Hypothetical GPU price change in percent",
      oninput: ev => { S.shock = Number(ev.target.value); paint(); } });
    let out;
    if (!e) out = h("p", {}, "This specification is unavailable.");
    else {
      paint();
      out = h("div", { class: "col", style: "gap:10px", "aria-live": "polite" },
        h("div", { class: "row between" }, h("p", {}, "Hypothetical one-day H100 price change"), shockText), slider,
        h("p", { class: "muted small" }, `Model-implied associated excess return for ${t}`), effect, ci, math,
        h("p", { class: "small muted" }, "An association, not a forecast or causal effect. Large changes extrapolate a linear model."));
    }
    const guess = D.groups.find(x => x.id === S.guess);
    const means = D.groups.map(x => [x, groupMean(x)]);
    const mainHC1 = significant(MAIN.rule, MAIN.spec, "hc1"), mainHAC = significant(MAIN.rule, MAIN.spec, "hac");
    return [h("div", { class: "row between" }, h("h2", {}, "We find no convincing evidence of exposure"),
        h("label", { class: "row small" }, "Company ", h("select", { id: "pickCompany", onchange: e => { S.selected = e.target.value; render(); } },
          D.groups.map(gr => h("optgroup", { label: gr.name }, gr.tickers.map(x => h("option", { value: x, selected: x === t }, `${x} · ${D.companies[x].name}`))))))),
      h("div", { class: "what" },
        h("div", { class: "panel col", style: "justify-content:center" }, out),
        h("div", { class: "col" },
          h("div", { class: "panel" }, h("h3", {}, "Conclusion"), h("p", { class: "small" },
            `In the main test, ${mainHC1.length} of ${ALL.length} firms pass 5% with HC1 and ${mainHAC.length} with HAC (${mainHAC.join(", ")}${mainHAC.every(x => GROUP_OF[x].id === "control") ? ", all consumer comparison firms" : ""}). Daily H100 price changes do not reliably help explain these stocks' returns beyond the market and QQQ.`)),
          h("div", { class: "panel" }, h("h3", {}, guess ? `Your guess: ${guess.name}` : "Group averages"),
            h("dl", {}, means.map(([x, m]) => [h("dt", {}, chip(x)), h("dd", {}, (m === null ? "unavailable" : signed(m)) + (x.id === S.guess ? "  ← your pick" : ""))])),
            h("p", { class: "small muted", style: "margin-top:8px" }, "Mean main-test beta. Descriptive only: we did not test differences between groups.")),
          h("div", { class: "panel" }, h("h3", {}, "Limits"), h("ul", { class: "clean" },
            h("li", {}, "A dated price mostly measures the prior day; Ornn has not confirmed publication time."),
            h("li", {}, "About two years, one AI-boom period; firms chosen with hindsight."),
            h("li", {}, "Daily data may miss slower effects. Small exposures remain possible."))))),
      h("div", { class: "takeaway" }, h("strong", {}, "Takeaway: "), "A plausible story is not evidence. Check the interval, count how many tests you ran, and ask when the price was actually known.")];
  }

  function sceneSources() {
    const files = [
      ["results_ornn/compute_betas.csv", "Every beta, standard error, market and ETF coefficient, R², sample dates (gpu_source = Ornn)"],
      ["results_ornn/leadlag_corr.csv", "Lead/lag correlation coefficients"],
      ["results_ornn/leadlag_grid_test.csv", "All-tests band, largest |r| and its p-value"],
      ["code/tickers.py", "Group definitions"],
      ["output_fakedata/final_rows.csv", "Only the public market columns, for the QQQ–market correlation"],
      ["output_fakedata/compute_betas.csv", "Counts for the labelled FAKE pipeline check"],
      ["code/build_site.py", "Builds this site's data from the files above"]];
    return [h("h2", {}, "Sources and method"),
      h("div", { class: "sources" },
        h("div", { class: "panel col" }, h("h3", {}, "Files behind the numbers"),
          h("table", {}, h("tbody", {}, files.map(([f, w]) => h("tr", {}, h("td", {}, h("code", {}, f)), h("td", {}, w))))),
          h("p", { class: "small" }, "Repository (private; access required): ", h("a", { href: D.meta.repo, target: "_blank", rel: "noopener" }, D.meta.repo)),
          h("p", { class: "small muted" }, "Stock and ETF returns: Yahoo Finance adjusted closes. Market factor and risk-free rate: Ken French data library. GPU rental prices: Ornn (private, not included in this site).")),
        h("div", { class: "panel col" }, h("h3", {}, "Method"), h("ul", { class: "clean" },
          h("li", {}, math("r − r_{f} = α + β_{mkt} Mkt + β_{gpu} ΔGPU + β_{ctrl} ETF + ε"), ". Daily OLS, one firm at a time."),
          h("li", {}, "Main test: H100, same-day, market + QQQ. HC1; HAC is Newey–West with 5 lags."),
          h("li", {}, "Intervals are computed here as beta ± 1.96 × SE; p-values use the normal distribution."),
          h("li", {}, "No multiple-testing correction is applied to the beta intervals."),
          h("li", {}, `Market and QQQ excess returns correlate ${D.meta.corrMktQqq.toFixed(3)}; read market beta from the market-only model.`),
          h("li", {}, "Timing: Ornn labels each price a 24-hour window ending 12:00 AM ET on its date. Publication time is unconfirmed."),
          h("li", {}, "Company descriptions are the team's plain-language summaries, not repository data."),
          h("li", {}, `FAKE pipeline check (made-up GPU prices, not a finding): ${D.fakeCheck.hc1} of ${D.fakeCheck.firms} pass 5% with HC1, ${D.fakeCheck.hac} with HAC, where the true relationship is zero.`))))];
  }

  const SCENES = [["The question", sceneQuestion], ["The companies", sceneCompanies], ["How we test it", sceneMethod],
    ["The results", sceneResults], ["Does the answer change?", sceneSensitivity], ["What does it mean?", sceneMeaning]];
  const SOURCES = 6;

  /* ---------- rendering & navigation ---------- */
  function pick(t) { S.selected = S.company = t; render(); }

  function render() {
    const active = document.activeElement;
    const focusKey = active && (active.dataset?.key || active.getAttribute?.("data-t"));
    const focusId = active && active.id, caret = focusId === "search" ? active.selectionStart : null;
    const i = S.scene;
    const title = i === SOURCES ? "Sources and method" : SCENES[i][0];
    $("sceneTitle").textContent = i === SOURCES ? title : `${i + 1} / ${SCENES.length} · ${title}`;
    $("scene").replaceChildren(...(i === SOURCES ? sceneSources() : SCENES[i][1]()).filter(Boolean));
    $("modePresent").setAttribute("aria-pressed", String(S.mode === "present"));
    $("modeExplore").setAttribute("aria-pressed", String(S.mode === "explore"));
    $("stage").classList.toggle("explore", S.mode === "explore");
    $("exploreNav").hidden = S.mode !== "explore";
    $("exploreNav").replaceChildren(...[...SCENES.map(s => s[0]), "Sources & method"].map((name, j) =>
      h("button", { "data-key": "nav:" + j, "aria-pressed": String(i === j), onclick: () => go(j) }, name)));
    $("progress").replaceChildren(...SCENES.map(([name], j) => h("button", { "data-key": "dot:" + j, "aria-label": `Scene ${j + 1}: ${name}`,
      "aria-current": i === j ? "step" : false, "aria-pressed": String(i === j), onclick: () => go(j) }, String(j + 1))));
    $("prev").disabled = i === 0;
    $("next").disabled = i >= SCENES.length - 1 && i !== SOURCES;
    $("next").textContent = i === SOURCES ? "Back to talk →" : "Next →";
    $("reset").hidden = !(S.mode === "explore" || i === 3 || i === 4);
    renderNotes();
    // keep keyboard focus where it was after redrawing
    if (focusId === "search" && $("search")) { $("search").focus(); $("search").setSelectionRange(caret, caret); }
    else if (focusId && $(focusId)) $(focusId).focus();
    else if (focusKey) queueMicrotask(() => document.querySelector(`[data-key="${focusKey}"], [data-t="${focusKey}"]`)?.focus());
  }

  function go(i) {
    const next = Math.max(0, Math.min(i, S.mode === "explore" ? SOURCES : SCENES.length - 1));
    if (next !== S.scene) previous = new Map();
    S.scene = next;
    // in the guided talk, the results scene always shows the prespecified model
    if (S.mode === "present" && next === 3) Object.assign(S, { rule: MAIN.rule, spec: MAIN.spec });
    history.replaceState(null, "", "#" + (next + 1));
    render();
  }
  function setMode(mode) {
    S.mode = mode;
    if (mode === "present" && S.scene === SOURCES) S.scene = SCENES.length - 1;
    go(S.scene);
  }
  function reset() { Object.assign(S, fresh()); S.shock = 10; render(); }
  function restart() {
    Object.assign(S, fresh(), { scene: 0, mode: "present", selected: "NVDA", company: "NVDA", guess: null, step: 1, slope: .6, shock: 10 });
    previous = new Map(); started = null; go(0);
  }

  /* ---------- presenter notes ---------- */
  let popup = null, started = null;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  function notesContent() {
    const i = Math.min(S.scene, NOTES.length - 1), n = NOTES[i];
    const before = NOTES.slice(0, i).reduce((a, x) => a + x.seconds, 0);
    return { title: `${i + 1}. ${n.title}`, points: n.points,
      time: `About ${mmss(n.seconds)} · finish by ${mmss(before + n.seconds)}` + (started ? ` · elapsed ${mmss((Date.now() - started) / 1000)}` : " · timer starts at first Next") };
  }
  function renderNotes() {
    const c = notesContent();
    $("notesTitle").textContent = c.title; $("clock").textContent = c.time;
    $("notesList").replaceChildren(...c.points.map(p => h("li", {}, p)));
    if (popup && !popup.closed) {
      const d = popup.document;
      d.title = "Presenter notes";
      d.body.style.cssText = "font:20px/1.5 system-ui,sans-serif;margin:24px;background:#fffdf5;color:#16181d";
      const make = (tag, str) => { const e = d.createElement(tag); e.textContent = str; return e; };
      const ul = d.createElement("ul"); c.points.forEach(p => ul.append(make("li", p)));
      d.body.replaceChildren(make("h2", c.title), make("p", c.time), ul);
    }
  }
  function toggleNotes(show) {
    const open = show ?? $("notes").hidden;
    $("notes").hidden = !open; $("notesBtn").setAttribute("aria-pressed", String(open));
  }
  setInterval(() => { if (started) $("clock").textContent = notesContent().time; if (started && popup && !popup.closed) renderNotes(); }, 1000);

  function toggleFullscreen() {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    p?.catch(() => { $("fullscreen").textContent = "Fullscreen unavailable"; });
  }
  function step(d) { if (!started && d > 0) started = Date.now(); if (S.scene === SOURCES) go(SCENES.length - 1); else go(Math.min(S.scene + d, SCENES.length - 1)); }

  $("prev").onclick = () => step(-1);
  $("next").onclick = () => step(1);
  $("home").onclick = restart;
  $("reset").onclick = reset;
  $("fullscreen").onclick = toggleFullscreen;
  $("modePresent").onclick = () => setMode("present");
  $("modeExplore").onclick = () => setMode("explore");
  $("notesBtn").onclick = () => toggleNotes();
  $("notesClose").onclick = () => toggleNotes(false);
  $("notesPop").onclick = () => { popup = window.open("", "gpuNotes", "width=620,height=560"); if (popup) { toggleNotes(false); renderNotes(); } };
  document.addEventListener("fullscreenchange", () => { $("fullscreen").textContent = document.fullscreenElement ? "Exit fullscreen" : "⛶ Fullscreen"; });

  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // never steal keys from typing, menus or the slider
    if (e.target.matches("input, select, textarea, [contenteditable]")) return;
    const k = e.key.toLowerCase();
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); step(-1); }
    else if (k === "h" || e.key === "Home") restart();
    else if (k === "f") toggleFullscreen();
    else if (k === "n") toggleNotes();
    else if (e.key === "Escape") toggleNotes(false);
    else if (/^[1-6]$/.test(e.key)) go(Number(e.key) - 1);
  });

  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    $("stage").style.transform = `scale(${s}) translate(-50%, -50%)`;
  }
  addEventListener("resize", fit);
  fit();
  const start = Number(location.hash.slice(1));
  if (start >= 1 && start <= 6) S.scene = start - 1;
  render();
})();
