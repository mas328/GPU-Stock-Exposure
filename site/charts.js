/* Small dependency-free SVG charts. Rendering only: all numbers come from data/results.js. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }
  function text(parent, x, y, str, attrs) {
    const t = el("text", Object.assign({ x, y }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }
  // one marker shape per group, so color is never the only cue
  function marker(shape, color, hollow, parent, r) {
    r = r || 9;
    const style = hollow ? { fill: "none", stroke: "#e8ecf8", "stroke-width": 2 } : { fill: color, stroke: "#0a0f1c", "stroke-width": 1.5 };
    if (shape === "circle") return el("circle", Object.assign({ r }, style), parent);
    if (shape === "square") return el("rect", Object.assign({ x: -r * .9, y: -r * .9, width: r * 1.8, height: r * 1.8 }, style), parent);
    const pts = shape === "triangle" ? [[0, -r * 1.2], [r * 1.15, r * .85], [-r * 1.15, r * .85]]
                                     : [[0, -r * 1.3], [r * 1.15, 0], [0, r * 1.3], [-r * 1.15, 0]];
    return el("polygon", Object.assign({ points: pts.map(p => p.join(",")).join(" ") }, style), parent);
  }
  function markerSVG(shape, color) {
    const s = el("svg", { viewBox: "-12 -12 24 24", class: "mark", "aria-hidden": "true" });
    marker(shape, color, false, s, 8);
    return s;
  }

  /* Coefficient plot with persistent nodes, so estimates glide between specifications.
     update(rows, opts): rows = [{t, group, b, lo, hi, ref|null}], already sorted and filtered. */
  function coefPlot(box, domain, onPick) {
    const svg = el("svg", { role: "group", "aria-label": "Compute beta by company with 95% confidence intervals" });
    box.replaceChildren(svg);
    const state = new Map();            // ticker -> last drawn values, for tweening
    let frame = 0;

    function update(rows, opts) {
      cancelAnimationFrame(frame);
      const W = box.clientWidth, H = box.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.replaceChildren();
      if (!rows.length) { text(svg, W / 2, H / 2, "No companies match this filter or search.", { "text-anchor": "middle", "font-size": 28 }); return; }
      const cols = rows.length > 16 ? 2 : 1;
      const per = Math.ceil(rows.length / cols);
      const gap = 44, colW = (W - gap * (cols - 1)) / cols, label = 116, pad = 16, top = 8, bottom = 54;
      const rowH = Math.min(58, (H - top - bottom) / per);
      const items = [];
      for (let c = 0; c < cols; c++) {
        const x0 = c * (colW + gap), left = x0 + label + pad, right = x0 + colW - pad;
        const X = v => left + (v - domain[0]) / (domain[1] - domain[0]) * (right - left);
        const bodyH = per * rowH;
        for (let v = Math.ceil(domain[0] / .05) * .05; v <= domain[1] + 1e-9; v += .05) {
          const zero = Math.abs(v) < 1e-9;
          el("line", { x1: X(v), x2: X(v), y1: top, y2: top + bodyH, stroke: zero ? "#ffffff" : "#222d49", "stroke-width": zero ? 2.5 : 1 }, svg);
          if (Math.round(v / .05) % 2 === 0) text(svg, X(v), top + bodyH + 24, zero ? "0" : v.toFixed(1), { class: "tick", "text-anchor": "middle" });
        }
        text(svg, (left + right) / 2, top + bodyH + 48, "Compute beta  (0 = no association)", { class: "tick", "text-anchor": "middle" });
        rows.slice(c * per, (c + 1) * per).forEach((row, i) => {
          const y = top + i * rowH + rowH / 2;
          const g = el("g", { class: "est" + (row.t === opts.selected ? " sel" : "") + (row.dim ? " dim" : ""), tabindex: 0, role: "button",
            "data-t": row.t, "aria-pressed": row.t === opts.selected,
            "aria-label": `${row.t}, ${row.group.name}: compute beta ${row.b.toFixed(3)}, 95% interval ${row.lo.toFixed(3)} to ${row.hi.toFixed(3)}` }, svg);
          el("rect", { class: "hit", x: x0, y: y - rowH / 2 + 1, width: colW, height: rowH - 2, rx: 7 }, g);
          text(g, x0 + 10, y + 7, row.t, { "font-size": Math.min(23, rowH * .62), "font-weight": 700 });
          const mk = el("g", {}, g); marker(row.group.shape, row.group.color, false, mk, Math.min(9, rowH * .24));
          mk.style.transform = `translate(${label - 8 + x0}px, ${y}px)`;
          const ci = el("line", { y1: y, y2: y, stroke: row.group.color, "stroke-width": 4, "stroke-linecap": "round" }, g);
          const capL = el("line", { y1: y - 7, y2: y + 7, stroke: row.group.color, "stroke-width": 3 }, g);
          const capR = el("line", { y1: y - 7, y2: y + 7, stroke: row.group.color, "stroke-width": 3 }, g);
          if (row.ref !== null) { const r = el("g", {}, g); marker(row.group.shape, row.group.color, true, r, 6); r.setAttribute("transform", `translate(${X(row.ref)},${y})`); }
          // the group marker beside the label is the legend; the estimate itself uses the same shape
          const pt = el("g", {}, g); marker(row.group.shape, row.group.color, false, pt, Math.min(10, rowH * .27));
          const title = el("title", {}, g); title.textContent = `${row.t}: ${row.b.toFixed(3)} [${row.lo.toFixed(3)}, ${row.hi.toFixed(3)}]`;
          g.addEventListener("click", () => onPick(row.t));
          g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(row.t); } });
          items.push({ row, X, ci, capL, capR, pt, y, from: state.get(row.t) || row });
        });
      }
      const draw = k => items.forEach(it => {
        const mix = key => it.from[key] + (it.row[key] - it.from[key]) * k;
        const lo = it.X(mix("lo")), hi = it.X(mix("hi"));
        it.ci.setAttribute("x1", lo); it.ci.setAttribute("x2", hi);
        it.capL.setAttribute("x1", lo); it.capL.setAttribute("x2", lo);
        it.capR.setAttribute("x1", hi); it.capR.setAttribute("x2", hi);
        it.pt.setAttribute("transform", `translate(${it.X(mix("b"))},${it.y})`);
        state.set(it.row.t, { b: mix("b"), lo: mix("lo"), hi: mix("hi") });
      });
      if (reduced() || document.hidden || !items.some(i => i.from !== i.row)) { draw(1); return; }
      draw(0);
      let t0 = null;
      const step = now => {
        if (t0 === null) t0 = now;
        const k = Math.min(1, (now - t0) / 650);
        draw(1 - Math.pow(1 - k, 3));
        if (k < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    return { update };
  }

  /* Lead/lag heatmap. Outline = passes the single-test band; star = passes the all-tests band. */
  function heatmap(box, rows, lags, bands, selected, onPick) {
    const svg = el("svg", { role: "group", "aria-label": "Lead and lag correlations by company" });
    box.replaceChildren(svg);
    const W = box.clientWidth, H = box.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    if (!rows.length) { text(svg, W / 2, H / 2, "No companies match this filter or search.", { "text-anchor": "middle", "font-size": 28 }); return; }
    const cols = rows.length > 16 ? 2 : 1, per = Math.ceil(rows.length / cols), gap = 44;
    const colW = (W - gap * (cols - 1)) / cols, label = 92, rowH = Math.min(52, (H - 62) / per), cell = (colW - label) / lags.length;
    const fill = v => { const a = Math.min(1, Math.abs(v) / .2); return v >= 0 ? `rgba(239,98,108,${a})` : `rgba(76,160,240,${a})`; };
    for (let c = 0; c < cols; c++) {
      const x0 = c * (colW + gap);
      lags.forEach((k, j) => text(svg, x0 + label + (j + .5) * cell, per * rowH + 24, (k > 0 ? "+" : "") + k, { class: "tick", "text-anchor": "middle" }));
      text(svg, x0 + label + 5.5 * cell, per * rowH + 52, "← stock moves first      lag (trading days)      GPU change first →", { class: "tick", "text-anchor": "middle" });
      rows.slice(c * per, (c + 1) * per).forEach((row, i) => {
        const y = i * rowH;
        const g = el("g", { class: "est" + (row.t === selected ? " sel" : ""), tabindex: 0, role: "button", "data-t": row.t,
          "aria-label": `${row.t} lead lag correlations: ` + row.values.map((v, j) => `lag ${lags[j]}, ${v.toFixed(2)}`).join("; ") }, svg);
        el("rect", { class: "hit", x: x0, y, width: label - 6, height: rowH - 2, rx: 6 }, g);
        text(g, x0 + 10, y + rowH / 2 + 7, row.t, { "font-size": Math.min(22, rowH * .62), "font-weight": 700 });
        row.values.forEach((v, j) => {
          const x = x0 + label + j * cell;
          el("rect", { x: x + 1, y: y + 1, width: cell - 2, height: rowH - 2, fill: fill(v), stroke: Math.abs(v) > bands.point ? "#ffffff" : "none", "stroke-width": 2.5 }, g);
          text(g, x + cell / 2, y + rowH / 2 + 6, (Math.abs(v) > bands.family ? "★ " : "") + v.toFixed(2), { "text-anchor": "middle", "font-size": Math.min(19, rowH * .55) });
        });
        g.addEventListener("click", () => onPick(row.t));
        g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(row.t); } });
      });
    }
  }

  /* SYNTHETIC illustration of a regression slope. Seeded random numbers, no project data. */
  function demo(box, slope) {
    const svg = el("svg", { role: "img", "aria-label": `Synthetic illustration of a slope of ${slope.toFixed(1)}` });
    box.replaceChildren(svg);
    const W = box.clientWidth, H = box.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const X = v => 70 + (v + 3) / 6 * (W - 100), Y = v => 14 + (3 - v) / 6 * (H - 66);
    el("line", { x1: X(-3), x2: X(3), y1: Y(0), y2: Y(0), stroke: "#3a486b", "stroke-width": 1.5 }, svg);
    el("line", { x1: X(0), x2: X(0), y1: Y(-3), y2: Y(3), stroke: "#3a486b", "stroke-width": 1.5 }, svg);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 5 - 2.5, noise = (rnd() + rnd() + rnd() - 1.5) * 1.1;
      el("circle", { cx: X(x), cy: Y(Math.max(-3, Math.min(3, slope * x + noise))), r: 5, fill: "#8fa3cf", opacity: .75 }, svg);
    }
    el("line", { x1: X(-2.6), x2: X(2.6), y1: Y(-2.6 * slope), y2: Y(2.6 * slope), stroke: "#ffd166", "stroke-width": 5 }, svg);
    text(svg, W / 2, H - 10, "Made-up GPU price change →", { class: "tick", "text-anchor": "middle" });
    text(svg, 22, H / 2, "Made-up return →", { class: "tick", "text-anchor": "middle", transform: `rotate(-90 22 ${H / 2})` });
    text(svg, W - 20, 34, "SYNTHETIC · NOT OUR DATA", { "text-anchor": "end", "font-size": 22, "font-weight": 800, style: "fill:#ffd166" });
  }

  /* The pitch chart: all companies side by side, in percentage points of stock return for a 10%
     GPU price rise (beta x 10). Intervals clear of zero are lit and labelled; dashed lines are group
     averages; a hollow dot, if given, is the main-test estimate. Click a company for its numbers. */
  function pitch(box, rows, domain, opts) {
    const svg = el("svg", { role: "group", "aria-label": "Estimated stock move for a 10% GPU price rise, with 95% interval, by company. Intervals clear of zero: " +
      rows.filter(r => r.pass).map(r => r.t).join(", ") });
    box.replaceChildren(svg);
    const W = box.clientWidth, H = box.clientHeight, left = 112, top = 58, bottom = 64;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const step = (W - left - 10) / rows.length;
    const Y = v => top + (domain[1] - v) / (domain[1] - domain[0]) * (H - top - bottom);
    const signed = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
    for (let v = Math.ceil(domain[0] * 2) / 2; v <= domain[1] + 1e-9; v += .5) {
      const zero = Math.abs(v) < 1e-9;
      el("line", { x1: left, x2: W, y1: Y(v), y2: Y(v), stroke: zero ? "#ffffff" : "#222d49", "stroke-width": zero ? 3 : 1 }, svg);
      text(svg, left - 14, Y(v) + 7, zero ? "0" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(1), { "text-anchor": "end", "font-size": 21, class: "tick" });
    }
    const mid = top + (H - top - bottom) / 2;
    text(svg, 26, mid, "Stock move (% points) per +10% GPU price", { "text-anchor": "middle", "font-size": 19, class: "tick", transform: `rotate(-90 26 ${mid})` });
    rows.forEach((r, i) => {
      if (i && rows[i - 1].group === r.group) return;
      const members = rows.filter(x => x.group === r.group), n = members.length, x = left + i * step;
      el("rect", { x: x + 3, y: 6, width: n * step - 6, height: 6, rx: 3, fill: r.group.color }, svg);
      text(svg, x + n * step / 2, 40, r.group.name, { "text-anchor": "middle", "font-size": 24, "font-weight": 700 });
      const avg = members.reduce((a, m) => a + m.b, 0) / n;
      el("line", { x1: x + 6, x2: x + n * step - 6, y1: Y(avg), y2: Y(avg), stroke: r.group.color, "stroke-width": 2.5, "stroke-dasharray": "9 6", opacity: .85 }, svg);
    });
    let run = 0;
    rows.forEach((r, i) => {
      const x = left + (i + .5) * step, color = r.pass ? r.group.color : "#7a86a3", sel = r.t === opts.selected;
      const g = el("g", { class: "est" + (sel ? " sel" : ""), tabindex: 0, role: "button", "data-t": r.t,
        "aria-label": `${r.t}: ${signed(r.b)} points, range ${signed(r.lo)} to ${signed(r.hi)}` }, svg);
      el("rect", { class: "hit", x: x - step / 2 + 2, y: top, width: step - 4, height: H - top - 6, rx: 8,
        style: r.pass && !sel ? "fill:rgba(255,209,102,.14)" : "" }, g);
      el("line", { x1: x, x2: x, y1: Y(r.lo), y2: Y(r.hi), stroke: color, "stroke-width": r.pass ? 8 : 4 }, g);
      [r.lo, r.hi].forEach(v => el("line", { x1: x - 8, x2: x + 8, y1: Y(v), y2: Y(v), stroke: color, "stroke-width": 3 }, g));
      if (r.ref !== null) { const ghost = el("g", { transform: `translate(${x},${Y(r.ref)})` }, g); marker(r.group.shape, color, true, ghost, 7); }
      const mark = el("g", { transform: `translate(${x},${Y(r.b)})` }, g);
      marker(r.group.shape, color, false, mark, r.pass ? 13 : 9);
      // two highlighted neighbours: drop the second label a line so the bold names don't collide
      run = r.pass && i && rows[i - 1].pass ? run + 1 : 0;
      const drop = run % 2 ? 24 : 0;
      text(g, x, H - bottom + 40 + drop, r.t, { "text-anchor": "middle", "font-size": r.pass ? 21 : 17, "font-weight": r.pass ? 800 : 400,
        style: r.pass ? "fill:#ffd166" : "fill:#aab6d3" });
      if (r.pass) text(g, x, (r.b >= 0 ? Y(r.hi) - 12 : Y(r.lo) + 28) - (run % 2 ? 20 : 0), signed(r.b), { "text-anchor": "middle", "font-size": 20, "font-weight": 800, style: "fill:#ffd166" });
      g.addEventListener("click", () => opts.onPick(r.t));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opts.onPick(r.t); } });
    });
  }

  window.Charts = { coefPlot, heatmap, demo, markerSVG, pitch };
})();
