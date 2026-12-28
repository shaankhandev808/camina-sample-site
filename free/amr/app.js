/* chart switches repaint instantly: no transition (user 2026-12-21) */
window.__fadeSwap = function (cvs, fn) { fn(); };
window.weakText = c => { const m = [], o = []; (c || []).forEach(x => { const k = /^below (\d+)-DMA$/.exec(x); if (k) m.push(k[1] + 'DMA'); else if (!/^VIX/.test(x)) o.push(x); }); return [m.length ? 'Below ' + m.join(', ') : '', ...o].filter(Boolean).join(' · '); };
/* ============================================================================
   app.js — shared rendering for the TDW sample company & insider pages.
   Reads window.TDW from data/bundle.js. Uses Chart.js for the charts
   (Chart.js is pre-bundled as window.Chart in this environment; a plain-SVG
   fallback renders the price chart if it is absent).
   ========================================================================== */
(function () {
  'use strict';

  const D = window.TDW;

  /* every chart: ISO dates on the axis and in hover titles are shown as "Mon D, YYYY" */
  if (window.Chart) {
    const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
    const dmy = str => typeof str === 'string' ? str.replace(ISO, (m, y, mo, d) => MONS[+mo - 1] + ' ' + (+d) + ', ' + y) : str;
    Chart.defaults.animation = false; Chart.defaults.animations = { colors: false, numbers: false }; Chart.defaults.transitions.active.animation.duration = 0;
    Chart.defaults.scales.category.ticks.callback = function (v) { const l = this.getLabelForValue(v); return dmy(String(l)); };
    Chart.register({
      id: 'dmyDates',
      beforeInit(chart) {
        const o = chart.config.options = chart.config.options || {};
        const x = ((o.scales = o.scales || {}).x = o.scales.x || {});
        const tt = (((o.plugins = o.plugins || {}).tooltip = o.plugins.tooltip || {}).callbacks = o.plugins.tooltip.callbacks || {});
        const prev = tt.title;
        tt.title = function (items) { const r = prev ? prev.apply(this, arguments) : (items && items.length ? items[0].label : ''); return Array.isArray(r) ? r.map(dmy) : dmy(r); };
      },
    });
  }

  /* ----------------------------- formatters ------------------------------- */
  const fmtUSD = (v, dp) => v == null ? null : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: dp ?? 2, maximumFractionDigits: dp ?? 2 });
  const fmtCompact = v => {
    if (v == null) return null;
    const a = Math.abs(v);
    if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (a >= 1e3 && Math.round(a / 1e3) < 1000) return '$' + (v / 1e3).toFixed(0) + 'K';
    if (a >= 1e3) return '$' + (v / 1e6).toFixed(1) + 'M';
    return '$' + v.toFixed(0);
  };
  const fmtShares = v => v == null ? null : Number(v).toLocaleString('en-US');
  const pctCell = v => {
    if (v == null) return '<span class="na">N/A</span>';
    const p = (v * 100);
    const cls = p >= 0 ? 'pos' : 'neg';
    return `<span class="${cls}">${p >= 0 ? '+' : ''}${p.toFixed(1)}%</span>`;
  };
  const pctText = v => v == null ? 'N/A' : (v * 100 >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%';

  /* ----------------------- price + DMA line chart ------------------------- */
  /* ---- P/E view: trailing-12-month GAAP EPS known on each date (data/eps.js) ---- */
  const ttmAt = d => { let v = null; for (const s of (D.EPS_TTM || [])) if (s.from <= d) v = s.ttm; return v; };
  const toPE = (d, px) => { const e = ttmAt(d); return (e != null && e > 0 && px != null) ? px / e : null; };
  const firstPositivePE = () => { const s = (D.EPS_TTM || []).find(s => s.ttm > 0); return s ? s.from : null; };

  /* Price / P/E switch beside the chart; re-renders the same chart in the chosen units */
  function addModeSwitch(el, canvasId, opts) {
    const box = el.closest('.chart-box'); if (!box || box.querySelector('.chart-mode')) return;
    const legend = box.querySelector('.legend');
    const closeLbl = legend && [...legend.querySelectorAll('span')].find(s => /close/i.test(s.textContent));
    const priceTxt = closeLbl ? closeLbl.lastChild.textContent : '';
    const sw = document.createElement('div'); sw.className = 'chart-mode';
    sw.innerHTML = '<button class="fbtn on" data-mode="price" data-testid="button-mode-price">Price</button><button class="fbtn" data-mode="pe" data-testid="button-mode-pe">P/E</button>' + (el.dataset.vix ? '<button class="fbtn" data-mode="vix" data-testid="button-mode-vix">VIX</button>' : '');
    (legend || box).appendChild(sw);
    sw.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      sw.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const pe = b.dataset.mode === 'pe', vx = b.dataset.mode === 'vix';
      if (closeLbl) closeLbl.lastChild.textContent = pe ? (D.TICKER || 'TDW') + ' P/E' : (vx ? 'VIX close' : priceTxt);
      if (legend) legend.querySelectorAll('span').forEach(s => { if (/level/i.test(s.textContent)) s.style.display = vx ? 'none' : ''; });
      box.classList.toggle('pe-mode', pe || vx);
      window.__fadeSwap([document.getElementById(canvasId)], function () { priceChart(canvasId, Object.assign({}, opts, { mode: b.dataset.mode })); });
    });
  }

  /* trade marker whose tip sits exactly on the plotted point: up-pointing buy, down-pointing sell */
  function tipMarker(color, up) {
    const c = document.createElement('canvas'); c.width = 28; c.height = 28;
    const x = c.getContext('2d'); const h = 11, w = 6.5;
    x.beginPath();
    if (up) { x.moveTo(14, 14); x.lineTo(14 - w, 14 + h); x.lineTo(14 + w, 14 + h); }
    else { x.moveTo(14, 14); x.lineTo(14 - w, 14 - h); x.lineTo(14 + w, 14 - h); }
    x.closePath(); x.fillStyle = color; x.fill(); x.lineWidth = 1; x.strokeStyle = '#FFFFFF'; x.stroke();
    return c;
  }
  function priceChart(canvasId, opts) {
    const el = document.getElementById(canvasId);
    if (!el) return;
    const isPE = !!(opts && opts.mode === 'pe'), isVIX = !!(opts && opts.mode === 'vix');
    if (D.EPS_TTM && !(opts && opts.mode)) addModeSwitch(el, canvasId, opts);
    const P0 = (window.__CHART_FROM) ? D.PRICE.filter(p => p.date >= window.__CHART_FROM) : D.PRICE;
    const P = isVIX ? (D.RSI || []).filter(p => p.vix != null && (!window.__CHART_FROM || p.date >= window.__CHART_FROM)).map(p => ({ date: p.date, close: p.vix })) : isPE ? P0.map(p => ({ date: p.date, close: toPE(p.date, p.close) })) : P0;
    const markers = ((opts && opts.markers) || []).filter(m => !isVIX || m.vix != null).map(m => isVIX ? Object.assign({}, m, { price: m.vix, close: m.vix }) : isPE ? Object.assign({}, m, { price: toPE(m.date, m.price), close: null }) : m);
    const vixAt = {}; if (isVIX) markers.forEach(m => vixAt[m.date] = m.vix);
    const fmtY = v => isVIX ? v.toFixed(2) : isPE ? v.toFixed(1) + '×' : '$' + v.toFixed(2);
    const labelSet = new Set(P.map(p => p.date));
    markers.forEach(m => labelSet.add(m.date));
    const labels = Array.from(labelSet).sort();
    const dateToIdx = {}; labels.forEach((d, i) => dateToIdx[d] = i);
    const closeByDate = {}; P.forEach(p => closeByDate[p.date] = p.close);
    const series = [
      { key: 'close',  color: '#111315', width: 2.2 },
    ];
    const buys  = markers.filter(m => m.kind === 'buy');
    const sells = markers.filter(m => m.kind === 'sell');

    /* sliding-window average trade level (1 Year: 2 years, 3 Years: 2 years, 5 Years: 3 years) at every label date (per-trade, unweighted) */
    const labelT = labels.map(d => Date.parse(d));
    const rollingLevel = (trades, years) => {
      const tt = trades.filter(t => t.price != null).map(t => ({ t: Date.parse(t.date), p: t.price, d: t.date }));
      const first = trades.reduce((a, t) => t.date < a ? t.date : a, '9999-99-99');
      const span = (365 * years + 2) * 864e5;
      return labels.map((d, i) => {
        if (d < first) return null;
        const t1 = labelT[i]; let sum = 0, n = 0;
        for (let k = 0; k < tt.length; k++) { const dd = t1 - tt[k].t; if (dd >= 0 && dd <= span) { sum += tt[k].p; n++; } }
        return n ? sum / n : null;
      });
    };
    /* each date reaches back 1 year for trades of its kind; if none, 2 years, then 3, then 4, then 5 (per-trade, unweighted average) */
    const adaptiveLevel = trades => {
      const tt = trades.filter(t => t.price != null).map(t => ({ t: Date.parse(t.date), p: t.price }));
      const first = trades.reduce((a, t) => t.date < a ? t.date : a, '9999-99-99');
      return labels.map((d, i) => {
        if (d < first) return null;
        const t1 = labelT[i];
        for (let y = 1; y <= 5; y++) {
          const span = (365 * y + 2) * 864e5; let sum = 0, n = 0;
          for (let k = 0; k < tt.length; k++) { const dd = t1 - tt[k].t; if (dd >= 0 && dd <= span) { sum += tt[k].p; n++; } }
          if (n) return sum / n;
        }
        return null;
      });
    };
    /* every buy and every sell counts toward its level */
    const lvBuys = buys;
    const lvSells = sells;
    window.__levelCalc = window.__levelCalc || {};
    if (opts && opts.rollingLevels) { const memo = {}; window.__levelCalc[canvasId] = w => memo[w] || (memo[w] = (() => { const rb = adaptiveLevel(lvBuys), rs = adaptiveLevel(lvSells); return { buy: smooth(rb, 2), sell: smooth(rs, 2), rawBuy: rb, rawSell: rs }; })()); }
    else delete window.__levelCalc[canvasId];
    const levelDatasets = (opts && opts.rollingLevels && !isVIX) ? [
      { label: 'buy level',  data: smooth(adaptiveLevel(lvBuys), 2), raw: adaptiveLevel(lvBuys),  borderColor: "#1D4ED8", borderDash: [6, 3], borderWidth: 2,    pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: false, fill: false },
      { label: 'sell level', data: smooth(adaptiveLevel(lvSells), 2), raw: adaptiveLevel(lvSells), borderColor: "#DC2626", borderDash: [5, 4], borderWidth: 1.75,    pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: false, fill: false },
    ] : [];

    /* overlay: place trade price in a sparse array so the chart renders a single point at each trade */
    const buyData = labels.map(() => null), sellData = labels.map(() => null);
    const lineAt = d => { let lo = null, hi = null; for (let k = 0; k < P.length; k++) { if (P[k].date <= d) lo = P[k]; else { hi = P[k]; break; } } if (lo && lo.date === d) return lo.close; if (lo && hi && lo.close != null && hi.close != null) { const t0 = Date.parse(lo.date), t1 = Date.parse(hi.date), t = Date.parse(d); return lo.close + (hi.close - lo.close) * (t - t0) / (t1 - t0); } return lo ? lo.close : (hi ? hi.close : null); };
    const markerDates = new Set(markers.map(m => m.date));
    buys.forEach(m => { const i = dateToIdx[m.date]; const v = isVIX ? m.vix : lineAt(m.date); buyData[i] = v != null ? v : (m.price != null ? m.price : m.close); });
    sells.forEach(m => { const i = dateToIdx[m.date]; const v = isVIX ? m.vix : lineAt(m.date); sellData[i] = v != null ? v : (m.price != null ? m.price : m.close); });
    

    if (window.Chart) {
      const prev = Chart.getChart(el); if (prev) prev.destroy();
      new Chart(el, {
        type: 'line',
        data: {
          labels,
          datasets: series.map(s => ({
            label: s.key,
            data: labels.map(d => { if (isVIX && vixAt[d] != null) return vixAt[d]; const p = P.find(pt => pt.date === d); if (p) return p[s.key]; return (s.key === 'close' && markerDates.has(d)) ? lineAt(d) : null; }),
            borderColor: s.color, borderWidth: s.width, pointRadius: 0,
            cubicInterpolationMode: 'monotone', spanGaps: true,
          })).concat([
            { label: 'buy',  data: buyData,  pointRadius: buyData.map(v => v ? 6 : 0),  pointStyle: tipMarker('#1D4ED8', true),   backgroundColor: '#1D4ED8', borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
            { label: 'sell', data: sellData, pointRadius: sellData.map(v => v ? 6 : 0), pointStyle: tipMarker('#DC2626', false), backgroundColor: '#DC2626', borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
          ].concat(levelDatasets)),
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false },
            tooltip: {
              backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1,
              titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: 'Source Code Pro', size: 11 },
              filter: item => item.parsed.y != null,
              callbacks: { label: c => (c.dataset.label === 'close' && isPE ? 'P/E' : c.dataset.label === 'close' && isVIX ? 'VIX' : c.dataset.label) + '  ' + fmtY((c.dataset.raw ? c.dataset.raw[c.dataIndex] : c.parsed.y) ?? 0) },
            } },
          scales: {
            x: { type: 'category', ticks: { color: '#4B525A', maxTicksLimit: 9, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
            y: { ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: v => isVIX ? v : isPE ? v + '×' : '$' + v }, grid: { color: 'rgba(212,212,204,0.55)' } },
          },
          layout: { padding: { bottom: 6 } },
        },
      });
    } else {
      svgFallback(el, P, series);
    }
  }

  /* plain-SVG fallback (no Chart.js) */
  function svgFallback(el, P, series) {
    const w = 1000, h = 340, pad = { l: 48, r: 12, t: 10, b: 22 };
    const xs = P.map((_, i) => pad.l + i * (w - pad.l - pad.r) / (P.length - 1));
    const vals = P.flatMap(p => series.map(s => p[s.key]).filter(v => v != null));
    const lo = Math.min(...vals) * 0.95, hi = Math.max(...vals) * 1.05;
    const y = v => pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b);
    let svg = `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">`;
    series.forEach(s => {
      let d = '', started = false;
      P.forEach((p, i) => {
        const v = p[s.key];
        if (v == null) { started = false; return; }
        d += (started ? 'L' : 'M') + xs[i].toFixed(1) + ',' + y(v).toFixed(1);
        started = true;
      });
      svg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width}"/>`;
    });
    svg += '</svg>';
    el.replaceWith(Object.assign(document.createElement('div'), { innerHTML: svg }));
  }

  /* ------------- display smoothing (tooltips still show exact values) ------------- */
  /* Gaussian-weighted centered average over neighbouring points; nulls are skipped. */
  function smooth(arr, radius) {
    const sig = radius / 2;
    return arr.map((v, i) => {
      if (v == null) return null;
      let num = 0, den = 0;
      for (let k = Math.max(0, i - radius); k <= Math.min(arr.length - 1, i + radius); k++) {
        if (arr[k] == null) continue;
        const w = Math.exp(-((k - i) * (k - i)) / (2 * sig * sig));
        num += w * arr[k]; den += w;
      }
      return num / den;
    });
  }


  /* -------- inflection detection: label each point Rising / Falling / Flat, drop small moves, join short pauses -------- */
  function detectCore(labels, hs, wide) {
    const P = []; labels.forEach((l, i) => { if (hs[i] != null) P.push([new Date(l + 'T00:00:00Z').getTime() / 864e5, hs[i], l]); });
    const n = P.length, lab = [];
    /* range of the series, so a small % move on a very large holding is judged by how it looks on the chart's own scale */
    let mxv = -Infinity, mnv = Infinity; P.forEach(p => { mxv = Math.max(mxv, p[1]); mnv = Math.min(mnv, p[1]); }); const RG = Math.max(mxv - mnv, 1e-9);
    for (let t = 0; t < n; t++) {
      let k = t; while (k > 0 && P[t][0] - P[k][0] < 14) k--;
      const w = Math.max((P[t][0] - P[k][0]) / 7, 1);
      const sl = (P[t][1] - P[k][1]) / w / P[t][1] * 100;
      const sr = (P[t][1] - P[k][1]) / w / RG * 100;
      lab.push((sl > 0.4 || (wide && sr > 0.3)) ? 'R' : (sl < -0.4 || (wide && sr < -0.3)) ? 'F' : 'S');
    }
    const runs = a => { const r = []; a.forEach((l, i) => { if (r.length && r[r.length - 1][0] === l) r[r.length - 1][2] = i; else r.push([l, i, i]); }); return r; };
    const net = r => (P[r[2]][1] - P[r[1]][1]) / P[r[1]][1] * 100, netR = r => (P[r[2]][1] - P[r[1]][1]) / RG * 100;
    const lab2 = lab.slice();
    runs(lab).forEach(r => { if (r[0] !== 'S' && Math.abs(net(r)) < 3 && (!wide || Math.abs(netR(r)) < 6)) for (let i = r[1]; i <= r[2]; i++) lab2[i] = 'S'; });
    const R = runs(lab2);
    for (let k = 1; k < R.length - 1;) {
      const a = R[k - 1], b = R[k], c = R[k + 1];
      if (b[0] === 'S' && a[0] === c[0] && a[0] !== 'S' && P[b[2]][0] - P[b[1]][0] < 56) { a[2] = c[2]; R.splice(k, 2); k = Math.max(k - 1, 1); } else k++;
    }
    const NM = { R: 'Rising', F: 'Falling', S: 'Flat' };
    const out = [];
    const st = labels.map(() => null), idxOf = {}; labels.forEach((l, i) => { idxOf[l] = i; });
    R.forEach(r => { for (let i = r[1]; i <= r[2]; i++) st[idxOf[P[i][2]]] = r[0]; });
    out.state = st;
    const mv = R.filter(r => r[0] !== 'S');
    for (let k = 0; k < mv.length - 1; k++) if (mv[k][0] !== mv[k + 1][0]) out.push({ date: P[mv[k + 1][1]][2], kind: (mv[k][0] === 'F' && mv[k + 1][0] === 'R') ? 'Upturn' : (mv[k][0] === 'R' && mv[k + 1][0] === 'F') ? 'Downturn' : NM[mv[k][0]] + ' to ' + NM[mv[k + 1][0]], shares: P[mv[k + 1][1]][1] });
    return out;
  }

  /* Inflections: the standard pass (slope and net change measured against the holding itself) is kept as is.
     A second pass also measures slope and net change against the size of the chart's own range, so reversals
     that are small next to a very large holding but clear on the chart are listed too. A second-pass inflection
     is added only when no standard one falls within 45 days of it. */
  function detectInflections(labels, hs) {
    const A = detectCore(labels, hs, false), B = detectCore(labels, hs, true);
    const day = d => new Date(d + 'T00:00:00Z').getTime() / 864e5;
    const extra = B.filter(b => !A.some(a => Math.abs(day(a.date) - day(b.date)) <= 45));
    if (!extra.length) return A;
    const out = A.concat(extra).sort((x, y) => x.date.localeCompare(y.date));
    out.state = B.state;
    return out;
  }

  /* -------------------- holdings vs price, with trade arrows ------------------- */
  /* Daily axis from the first reported holding: price on every trading day,
     shares held forward-filled from each filing, arrows on the exact trade dates. */
  const fmtDMY = d => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  function holdingsChart(canvasId, trades, opts) {
    const el = document.getElementById(canvasId);
    if (!el || !window.Chart) return;
    const closeBy = {}; D.PRICE.forEach(p => { closeBy[p.date] = p.close; });
    const filed = trades.filter(t => t.owned_after != null).sort((x, y) => x.date.localeCompare(y.date));
    if (!filed.length) return;
    let labels, held;
    if (opts && opts.aggregate) {
      /* sum of every insider's last-reported holding on each date (one key per person;
         middle initials dropped so name variants merge; holdings carried forward after last filing) */
      const key = t => t.name_key.split(' ').slice(0, 2).join(' ');
      const per = {};
      filed.forEach(t => { const m = (per[key(t)] = per[key(t)] || {}); if (!(t.owned_after === 0 && m[t.date])) m[t.date] = t.owned_after; });
      const start = opts.from || filed[0].date;
      const set = new Set(D.PRICE.filter(p => p.date >= start).map(p => p.date));
      filed.forEach(t => { if (t.date >= start) set.add(t.date); });
      labels = Array.from(set).sort();
      const cur = {};
      (D.BASE || []).forEach(b => { if (per[key(b)]) cur[key(b)] = b.owned_after; });
      filed.filter(t => t.date < start).forEach(t => { cur[key(t)] = t.owned_after; });
      held = labels.map(d => {
        for (const k in per) if (per[k][d] != null) cur[k] = per[k][d];
        return (opts.until && d > opts.until) ? null : Object.values(cur).reduce((a, b) => a + b, 0);
      });
    } else {
      const hByDate = {};
      filed.forEach(t => { if (!(t.owned_after === 0 && hByDate[t.date])) hByDate[t.date] = t.owned_after; });  /* a same-day 0 row (other share class) never overrides a real holding */
      const hDates = Object.keys(hByDate).sort();
      const start = hDates[0];
      const set = new Set(D.PRICE.filter(p => p.date >= start).map(p => p.date));
      trades.forEach(t => { if (t.date >= start) set.add(t.date); });
      hDates.forEach(d => set.add(d));
      labels = Array.from(set).sort();
      let cur = null;
      held = labels.map(d => { if (hByDate[d] != null) cur = hByDate[d]; return (opts && opts.until && d > opts.until) ? null : cur; });  /* opts.until: stop the line at a departed insider's last filing */
    }
    let lastClose = null;
    D.PRICE.forEach(p => { if (p.date < labels[0]) lastClose = p.close; });
    const price = labels.map(d => { if (closeBy[d] != null) lastClose = closeBy[d]; return lastClose; });
    const idx = {}; labels.forEach((d, i) => { idx[d] = i; });
    const mk = kind => {
      const arr = labels.map(() => null);
      trades.filter(t => t.kind === kind && idx[t.date] != null).forEach(t => { arr[idx[t.date]] = price[idx[t.date]] != null ? price[idx[t.date]] : (t.price != null ? t.price : t.close); });
      return arr;
    };
    const noMk = !!(opts && opts.aggregate);
    const buyArr = noMk ? labels.map(() => null) : mk('buy'), sellArr = noMk ? labels.map(() => null) : mk('sell');
    const value = held.map((h, i) => (h != null && price[i] != null) ? h * price[i] : null);
    const W = 6, nH = held.length, hs = smooth(held, 6);
    const slopeAt = i => { const lo = Math.max(0, i - W), hi = Math.min(nH - 1, i + W); let sx = 0, sy = 0, c = 0; for (let k = lo; k <= hi; k++) { sx += k; sy += hs[k]; c++; } const mx = sx / c, my = sy / c; let num = 0, den = 0; for (let k = lo; k <= hi; k++) { num += (k - mx) * (hs[k] - my); den += (k - mx) * (k - mx); } return my ? num / den / my * 100 : 0; };
    const d1 = held.map((_, i) => slopeAt(i));
    const d2 = held.map((_, i) => (i - W >= 0 && i + W < nH) ? (d1[i + W] - d1[i - W]) / (2 * W) : null);
    const derivSets = [
      { label: '1st derivative', yAxisID: 'y3', data: d1, raw: d1, borderColor: '#DC2626', borderWidth: 1.75, borderDash: [6, 4], pointRadius: 0, spanGaps: false },
      { label: '2nd derivative', yAxisID: 'y4', data: d2, raw: d2, borderColor: '#1D4ED8', borderWidth: 1.75, borderDash: [6, 4], pointRadius: 0, spanGaps: false },
    ];
    const fmtSh = v => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : (v / 1e3).toFixed(0) + 'K';
    const infl = (opts && opts.inflections) ? detectInflections(labels, hs) : null;
    const stCol = { R: '#1D4ED8', F: '#DC2626', S: '#9AA0A6' };
    const hChart = new Chart(el, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: '# ' + (D.UNIT_WORD || 'shares') + ' held', yAxisID: 'y', data: smooth(held, 2), raw: held, borderColor: '#111315', borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true, state: infl ? infl.state : undefined },
          { label: 'Holdings Value', yAxisID: 'y2', data: smooth(smooth(held, 2).map((h, i) => (h != null && price[i] != null) ? h * price[i] : null), 2), raw: value, hidden: !!infl, borderColor: '#1D4ED8', borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
          { label: (D.TICKER || 'TDW') + ' close', yAxisID: 'y1', data: price, borderColor: infl ? '#B8BDC3' : '#15803D', borderWidth: 1.6, borderDash: [6, 4], pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
          { label: 'buy',  yAxisID: 'y1', data: buyArr,  pointRadius: buyArr.map(v => v != null ? 6 : 0),  pointStyle: tipMarker('#1D4ED8', true),   backgroundColor: '#1D4ED8', borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
          { label: 'sell', yAxisID: 'y1', data: sellArr, pointRadius: sellArr.map(v => v != null ? 6 : 0), pointStyle: tipMarker('#DC2626', false), backgroundColor: '#DC2626', borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
        ].filter((d, k) => (opts && opts.split) ? k === 0 : (!(opts && opts.noPrice) || k < 2 || (opts.inflections && k === 2))).concat((opts && opts.derivs) ? derivSets : []),
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false },
          tooltip: {
            backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1,
            titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: 'Source Code Pro', size: 11 },
            filter: item => item.parsed.y != null,
            callbacks: { label: c => { const y = c.dataset.raw ? c.dataset.raw[c.dataIndex] : c.parsed.y; if (c.dataset.yAxisID === 'y3') return c.dataset.label + '  ' + y.toFixed(2) + '% per week'; if (c.dataset.yAxisID === 'y4') return c.dataset.label + '  ' + y.toFixed(3) + '% per week per week'; if (c.dataset.yAxisID === 'y') return Math.round(y).toLocaleString('en-US'); return c.dataset.label + '  ' + (c.dataset.yAxisID === 'y2' ? fmtCompact(y) : '$' + y.toFixed(2)); } },
          } },
        scales: {
          x: { type: 'category', ticks: { display: !(opts && opts.split && !document.getElementById('holdingsToggle')), color: '#4B525A', maxTicksLimit: 8, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y: { position: 'left', afterFit: (opts && opts.split) ? (sc => { sc.width = 72; }) : undefined, ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: fmtSh }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y1: { display: false }, y3: { display: false }, y4: { display: false },
          y2: { display: !infl && !(opts && opts.split), position: 'right', ticks: { color: '#1D4ED8', font: { family: 'Source Code Pro', size: 10 }, callback: v => v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : v >= 1e7 ? '$' + (v / 1e6).toFixed(0) + 'M' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + (v / 1e3).toFixed(0) + 'K' }, grid: { drawOnChartArea: false } },
        },
        layout: { padding: { bottom: 6, right: (opts && opts.split) ? 72 : 0 } },
      },
    });
    if (opts && opts.split) { try {
      const el2 = document.getElementById(opts.split);
      if (el2 && el2.getContext) {
        const fmtD = v => v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : v >= 1e7 ? '$' + (v / 1e6).toFixed(0) + 'M' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + (v / 1e3).toFixed(0) + 'K';
        const mono = { family: 'Source Code Pro', size: 10 };
        const vChart = new Chart(el2, {
          type: 'line',
          data: { labels, datasets: [
            { label: 'Holdings Value', yAxisID: 'y', data: smooth(smooth(held, 2).map((h, i) => (h != null && price[i] != null) ? h * price[i] : null), 2), raw: value, borderColor: '#1D4ED8', borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
            { label: (D.TICKER || 'TDW') + ' close', yAxisID: 'y1', data: price, borderColor: '#9AA0A6', borderWidth: 1.25, borderDash: [6, 4], pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
          ] },
          options: {
            responsive: true, maintainAspectRatio: false, animation: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: false }, tooltip: { backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1, titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: 'Source Code Pro', size: 11 },
              filter: item => item.parsed.y != null,
              callbacks: { label: c => { const y = c.dataset.raw ? c.dataset.raw[c.dataIndex] : c.parsed.y; return c.dataset.label + '  ' + (c.dataset.yAxisID === 'y' ? fmtD(y) : '$' + y.toFixed(2)); } } } },
            scales: {
              x: { type: 'category', ticks: { color: '#4B525A', maxTicksLimit: 8, font: mono, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
              y: { position: 'left', afterFit: sc => { sc.width = 72; }, ticks: { color: '#4B525A', font: mono, callback: fmtD }, grid: { color: 'rgba(212,212,204,0.55)' } },
              y1: { position: 'right', afterFit: sc => { sc.width = 72; }, ticks: { color: '#9AA0A6', font: mono, callback: v => '$' + v.toFixed(0) }, grid: { drawOnChartArea: false } },
            },
            layout: { padding: { bottom: 6 } },
          },
        });
        hChart.$partner = vChart;
        /* hover on either panel shows the same date in both */
        const link = (a, b) => {
          a.canvas.addEventListener('mousemove', e => {
            const hit = a.getElementsAtEventForMode(e, 'index', { intersect: false }, false); if (!hit.length) return;
            const i = hit[0].index, act = [{ datasetIndex: 0, index: i }];
            b.setActiveElements(act); b.tooltip.setActiveElements(act, { x: b.scales.x.getPixelForValue(i), y: b.chartArea.top + 20 }); b.update('none');
          });
          a.canvas.addEventListener('mouseleave', () => { b.setActiveElements([]); b.tooltip.setActiveElements([], { x: 0, y: 0 }); b.update('none'); });
        };
        link(hChart, vChart); link(vChart, hChart);
      }
    } catch (e) { document.title = 'ERR ' + e.message; } }
    if (infl) { try {
      hChart.$infl = infl;
      hChart.update('none');
      let tb = document.querySelector('#inflectionTable');
      if (!tb) { tb = document.createElement('div'); tb.id = 'inflectionTable'; el.closest('section').appendChild(tb); }
      const PR = D.PRICE, lastD = PR[PR.length - 1].date;
      const closeOn = d => { for (let q = 0; q < PR.length; q++) if (PR[q].date >= d) return PR[q].close; return null; };
      const addM = (d, m) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() + m); return t.toISOString().slice(0, 10); };
      const fwd = (d, m) => { const e = addM(d, m); if (e > lastD) return null; const a = closeOn(d), b = closeOn(e); return (a && b) ? b / a - 1 : null; };
      const cell = v => v == null ? '<span class="too-new">Too new.</span>' : pctCell(v);
      if (!infl.length) { tb.style.background = 'var(--panel)'; tb.style.borderRadius = '4px'; tb.innerHTML = '<div style="padding:20px 24px;font-size:13px;color:var(--text-dim)">No inflections were detected in this period.</div>'; }
      else tb.innerHTML = '<table><thead><tr><th>No.</th><th>Date</th><th>Type</th><th>+6 mo</th><th>+1 yr</th><th>+2 yr</th><th>+3 yr</th></tr></thead><tbody>' +
        infl.map((x, n) => ({ x: x, n: n })).sort((a, b) => b.x.date.localeCompare(a.x.date)).map(o => '<tr><td>' + (o.n + 1) + '</td><td>' + fmtDMY(o.x.date) + '</td><td>' + (/^Upturn$|to Rising$|^Falling to Flat$/.test(o.x.kind) ? 'Upturn' : 'Downturn') + '</td>' + [6, 12, 24, 36].map(m => '<td>' + cell(fwd(o.x.date, m)) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
      /* Inflections table: 4 rows visible at a time; the rest scroll (user 2026-12-21) */
      (function () {
        const cap = () => {
          const rs = tb.querySelectorAll('tbody tr'); if (!rs.length) return;
          const th = tb.querySelector('thead');
          let h = 3 + (th ? th.offsetHeight : 0);
          for (let i = 0; i < Math.min(4, rs.length); i++) h += rs[i].offsetHeight;
          tb.style.maxHeight = h + 'px'; tb.style.overflowY = 'auto'; tb.style.display = 'block';
        };
        setTimeout(cap, 0);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(cap);
      })();
    } catch (e) { document.title = 'ERR ' + e.message; } }
    if (!(opts && opts.aggregate) && canvasId === 'holdingsChart') cashoutChart(trades, opts);
  }


  /* -------- cumulative cash-out vs holdings value (person pages), 1/3/5 year ranges -------- */
  /* Transactions Record chart: daily close with every transaction (blue up = buy, red down = sell, gray = awards, exercises, tax withholding, gifts and other) */
  function txChart(canvasId, trades) {
    const el = document.getElementById(canvasId); if (!el || !window.Chart) return;
    const from = D.CHART_FROM || '2022-01-01';
    const P = D.PRICE.filter(p => p.date >= from);
    const labels = P.map(p => p.date), close = P.map(p => p.close);
    const snap = d => { let lo = 0, hi = labels.length - 1; if (d > labels[hi]) return hi; while (lo < hi) { const m = (lo + hi) >> 1; if (labels[m] >= d) hi = m; else lo = m + 1; } return lo; };
    const down = t => t.kind === 'sell' || /^(F|G)-/.test(t.type || '') || t.kind === 'tax-withhold';
    const mk = f => { const a = labels.map(() => null), n = labels.map(() => null); trades.forEach(t => { if (t.date < from || !f(t)) return; const i = snap(t.date); a[i] = close[i]; (n[i] = n[i] || []).push(t); }); return { a, n }; };
    const B = mk(t => t.kind === 'buy'), S = mk(t => t.kind === 'sell');
    const OU = mk(t => t.kind !== 'buy' && t.kind !== 'sell' && !down(t)), OD = mk(t => t.kind !== 'buy' && t.kind !== 'sell' && down(t));
    const prev = Chart.getChart(el); if (prev) prev.destroy();
    const set = (label, M, up, color, hideUnder) => ({ label, data: M.a, raw: M.a, count: M.n, pointRadius: M.a.map((v, i) => v != null && !(hideUnder && hideUnder.a[i] != null) ? 6 : 0), pointStyle: tipMarker(color, up), backgroundColor: color, borderColor: '#FFFFFF', borderWidth: 1, showLine: false });
    new Chart(el, {
      type: 'line',
      data: { labels, datasets: [
        { label: 'close', data: close, raw: close, borderColor: '#111315', borderWidth: 1.8, pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
        set('other (shares added)', OU, true, '#9AA0A6', S), set('other (shares removed)', OD, false, '#9AA0A6', S),
        set('buy', B, true, '#1D4ED8'), set('sell', S, false, '#DC2626'),
      ] },
      options: { responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1, titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: 'Source Code Pro', size: 11 },
          filter: item => item.parsed.y != null,
          callbacks: { label: c => {
            if (c.dataset.label === 'close') return 'close  $' + c.parsed.y.toFixed(2);
            const L = c.dataset.count[c.dataIndex] || [], kind = { buy: 'Buy', sell: 'Sell', award: 'Award', 'option-exercise': 'Exercise', 'tax-withhold': 'Taxes withheld' };
            const lines = L.slice(0, 8).map(t => t.insider + '  ' + fmtDMY(t.date) + '  ' + (kind[t.kind] || (t.type === 'G-GIFT' ? 'Gift' : 'Other')) + '  ' + Number(t.shares).toLocaleString('en-US') + ' ' + (D.UNIT_WORD || 'shares') + ((t.kind === 'buy' || t.kind === 'sell') && t.value != null ? '  $' + Math.round(t.value).toLocaleString('en-US') : ''));
            if (L.length > 8) lines.push('+' + (L.length - 8) + ' more');
            return lines; } } } },
        scales: { x: { type: 'category', ticks: { color: '#4B525A', maxTicksLimit: 9, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
                  y: { ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: v => '$' + v }, grid: { color: 'rgba(212,212,204,0.55)' } } },
        layout: { padding: { bottom: 6 } } },
    });
  }
  function cashoutChart(trades, opts) {
    const grp = !!(opts && opts.group), cid = grp ? 'groupCashoutChart' : 'cashoutChart';
    if ((!grp && document.querySelector('#cashoutChart')) || !window.Chart) return;
    const hEl = grp ? document.getElementById(cid) : document.querySelector('#holdingsChart'); if (!hEl) return;
    const hSec = hEl.closest('section'); if (!hSec) return;
    const h2 = hSec.querySelector('h2');
    const lead = h2 ? h2.textContent.trim().split(' ')[0] : 'His';
    const pr = lead === 'Her' ? 'she' : lead === 'His' ? 'he' : 'they';
    const unit = D.UNIT_WORD || 'shares';
    const nm = (lead !== 'His' && /^[A-Z][A-Za-z'\u2019-]*(\u2019|')s$/.test(lead)) ? lead.replace(/(\u2019|')s$/, '') : null;
    const who = nm || 'insiders', whoPoss = nm ? nm + '\u2019s' : 'insider';
    const sec = grp ? hSec : document.createElement('section');
    if (!grp) sec.innerHTML = '<div class="sec-head"><h2>' + lead + (lead === 'Insider' ? ' Holdings\' Value' : ' Holdings Value') + ' vs. Cumulative Cash-Out</h2>' +
      '<span class="hint"><em>Cumulative Cash-Out</em> measures net dollars received by ' + who + ' from share transactions. Each sale adds its dollar value, and each purchase subtracts its dollar value. The total is drawn against the value of ' + whoPoss + ' holdings. Every range begins at $0 on its first day.</span></div>' +
      '<div class="chart-box rise"><div class="legend"><span><i style="background:#1D4ED8"></i>Holdings Value ($)</span><span><i style="background:#DC2626"></i>Cumulative Cash-Out ($)</span></div>' +
      '<canvas id="cashoutChart" height="330"></canvas></div>';
    const aEl = opts && opts.cashAfter && document.getElementById(opts.cashAfter), aSec = aEl && aEl.closest && aEl.closest('section');
    if (!grp) (aSec || hSec).insertAdjacentElement('afterend', sec);
    const el = sec.querySelector('canvas');
    const closeBy = {}; D.PRICE.forEach(p => { closeBy[p.date] = p.close; });
    const filed = trades.filter(t => t.owned_after != null).sort((x, y) => x.date.localeCompare(y.date));
    if (!filed.length) { sec.remove(); return; }
    const hBy = {}; filed.forEach(t => { if (!(t.owned_after === 0 && hBy[t.date])) hBy[t.date] = t.owned_after; });
    const pk = t => t.name_key.split(' ').slice(0, 2).join(' ');
    const perP = {}; if (grp) filed.forEach(t => { const m = (perP[pk(t)] = perP[pk(t)] || {}); if (!(t.owned_after === 0 && m[t.date])) m[t.date] = t.owned_after; });
    if (grp) { Object.keys(hBy).forEach(k => delete hBy[k]); Object.keys(perP).forEach(p => Object.keys(perP[p]).forEach(dt => { hBy[dt] = 1; })); }
    const amt = t => (t.shares && t.price != null) ? t.shares * t.price : (t.shares && t.close != null ? t.shares * t.close : (t.value || 0));
    const mk = trades.filter(t => t.kind === 'buy' || t.kind === 'sell');
    const endDate = (opts && opts.until) || D.PRICE[D.PRICE.length - 1].date;
    const fmt = v => { const a = Math.abs(v), s = v < 0 ? '-' : ''; return a >= 1e9 ? s + '$' + (a / 1e9).toFixed(1) + 'B' : a >= 1e6 ? s + '$' + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M' : a >= 1e3 ? s + '$' + (a / 1e3).toFixed(0) + 'K' : s + '$' + a.toFixed(0); };
    function build(years) {
      const d = new Date(endDate + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - years);
      const cut = d.toISOString().slice(0, 10);
      const set = new Set(D.PRICE.filter(p => p.date >= cut && p.date <= endDate).map(p => p.date));
      mk.forEach(t => { if (t.date >= cut && t.date <= endDate) set.add(t.date); });
      Object.keys(hBy).forEach(dt => { if (dt >= cut && dt <= endDate) set.add(dt); });
      const labels = Array.from(set).sort();
      let held = null; const cur = {};
      if (grp) { (D.BASE || []).forEach(b => { if (perP[pk(b)]) cur[pk(b)] = b.owned_after; }); filed.forEach(t => { if (t.date < cut) cur[pk(t)] = perP[pk(t)][t.date]; }); held = Object.values(cur).reduce((a, b) => a + b, 0); }
      else filed.forEach(t => { if (t.date < cut) held = hBy[t.date] != null ? hBy[t.date] : held; });
      let lastClose = null; D.PRICE.forEach(p => { if (p.date < labels[0]) lastClose = p.close; });
      let cash = 0; const value = [], cashOut = [], pxs = [];
      labels.forEach(l => {
        if (grp) { if (hBy[l] != null) { for (const p in perP) if (perP[p][l] != null) cur[p] = perP[p][l]; held = Object.values(cur).reduce((a, b) => a + b, 0); } }
        else if (hBy[l] != null) held = hBy[l];
        if (closeBy[l] != null) lastClose = closeBy[l];
        mk.forEach(t => { if (t.date === l) cash += (t.kind === 'sell' ? 1 : -1) * amt(t); });
        value.push(held != null && lastClose != null ? held * lastClose : null);
        cashOut.push(cash); pxs.push(lastClose);
      });
      return { labels, value: smooth(value, 2), cashOut: smooth(cashOut, 2), px: pxs };
    }
    const first = build(5);
    const showPx = grp && window.__CASH_PRICE;
    const chart = new Chart(el, {
      type: 'line',
      data: { labels: first.labels, datasets: [
        { label: 'Holdings Value', data: first.value, yAxisID: 'y', borderColor: '#1D4ED8', borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
        { label: 'Cumulative Cash-Out', data: first.cashOut, yAxisID: 'y', borderColor: '#DC2626', borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone' },
      ].concat(showPx ? [{ label: 'Price', data: first.px, borderColor: '#9AA0A6', borderWidth: 1.5, borderDash: [5, 4], pointRadius: 0, yAxisID: 'y1', spanGaps: true }] : []) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: {
          backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1, titleColor: '#111315', bodyColor: '#4B525A',
          bodyFont: { family: 'Source Code Pro', size: 11 }, filter: i => i.parsed.y != null,
          callbacks: { label: c => c.dataset.label + '  ' + (c.dataset.yAxisID === 'y1' ? '$' + c.parsed.y.toFixed(2) : fmt(c.parsed.y)) } } },
        scales: {
          ...(showPx ? { y1: { position: 'right', grid: { drawOnChartArea: false }, ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: v => '$' + v } } } : {}),
          x: { type: 'category', ticks: { color: '#4B525A', maxTicksLimit: 8, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y: { ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: fmt }, grid: { color: 'rgba(212,212,204,0.55)', lineWidth: c => c.tick && c.tick.value === 0 ? 6 : 1 } },
        },
        layout: { padding: { bottom: 6 } },
      },
    });
    const bar = document.createElement('div'); bar.className = 'range-bar'; bar.dataset.for = cid;
    bar.innerHTML = [1, 3, 5].map(y => '<button class="fbtn' + (y === 5 ? ' on' : '') + '" data-years="' + y + '" data-testid="button-range-' + cid + '-' + y + '">' + y + (y === 1 ? ' Year' : ' Years') + '</button>').join('');
    el.insertAdjacentElement('afterend', bar);
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      window.__fadeSwap([el], function () {
      const r = build(+b.dataset.years);
      chart.data.labels = r.labels; chart.data.datasets[0].data = r.value; chart.data.datasets[1].data = r.cashOut; if (showPx) chart.data.datasets[2].data = r.px;
      chart.update();
      });
    });
  }

  /* --------- holdings mix: before tracking vs grants vs buys --------- */
  /* Three buckets, nothing expires:
       before tracking = the holding already in place before the first filed transaction
       grants          = awards and option exercises (compensation-derived)
       buys
     Sells, tax withholding, gifts given and other reductions shrink all three
     pro-rata. After each filing the buckets are rescaled to the reported
     holding, so the total always matches what was filed (a same-day 0 row from
     another share class is ignored). Plotted as each bucket's % of the total. */
  const ADD_GRANT = { award: 1, grant: 1, 'option-exercise': 1 };
  function mixSeries(trades) {
    const ev = trades.slice().sort((a, b) => a.date.localeCompare(b.date));
    const pos = {}; ev.forEach(t => { if (t.owned_after > 0) pos[t.date] = 1; });
    const first = ev.find(t => t.owned_after != null);
    let pre = 0, grant = 0, buy = 0;
    if (first) {
      const sh = first.shares || 0;
      const adds = first.kind === 'buy' || ADD_GRANT[first.kind];
      pre = Math.max(0, first.owned_after + (adds ? -sh : (first.kind === 'other' ? 0 : sh)));
    }
    const out = { labels: [], pre: [], grant: [], buy: [] };
    ev.forEach(t => {
      const sh = t.shares || 0;
      if (t.kind === 'buy') buy += sh;
      else if (ADD_GRANT[t.kind]) grant += sh;
      else {
        const tot = pre + grant + buy;
        const f = tot > 0 ? Math.max(0, 1 - sh / tot) : 0;
        pre *= f; grant *= f; buy *= f;
      }
      if (t.owned_after != null && !(t.owned_after === 0 && pos[t.date])) {
        const tot = pre + grant + buy;
        if (tot > 0) { const k = t.owned_after / tot; pre *= k; grant *= k; buy *= k; }
      }
      const tot = pre + grant + buy;
      if (tot > 0) {
        if (out.labels[out.labels.length - 1] === t.date) { out.labels.pop(); out.pre.pop(); out.grant.pop(); out.buy.pop(); }
        out.labels.push(t.date); out.pre.push(pre / tot * 100); out.grant.push(grant / tot * 100); out.buy.push(buy / tot * 100);
      }
    });
    return out;
  }
  function mixChart(canvasId, trades) {
    const el = document.getElementById(canvasId);
    if (!el || !window.Chart) return;
    const m = mixSeries(trades);
    const line = (label, arr, color) => ({ label, data: smooth(arr, 2), raw: arr, borderColor: color, borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone' });
    new Chart(el, {
      type: 'line',
      data: { labels: m.labels, datasets: [
        line('% held before tracking', m.pre, '#111315'),
        line('% from grants/awards', m.grant, '#78808A'),
        line('% from buys', m.buy, '#1D4ED8'),
      ] },
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false },
          tooltip: {
            backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1,
            titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: 'Source Code Pro', size: 11 },
            callbacks: { label: c => c.dataset.label + '  ' + (c.dataset.raw[c.dataIndex] ?? 0).toFixed(1) + '%' },
          } },
        scales: {
          x: { type: 'category', ticks: { color: '#4B525A', maxTicksLimit: 8, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y: { min: 0, max: 100, ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: v => v + '%' }, grid: { color: 'rgba(212,212,204,0.55)' } },
        },
        layout: { padding: { bottom: 6 } },
      },
    });
  }

  /* --------------------------- trades table render ------------------------- */
  /* share counts of 100,000 or more: 100K ... 999K; 1M and above with one decimal (1.2M) */
  const abbrN = v => { const x = Math.abs(v), s = v < 0 ? '-' : ''; if (x >= 1e6) return s + (Math.round(x / 1e5) / 10).toString().replace(/\.0$/, '') + 'M'; return s + Math.round(x / 1e3) + 'K'; };
  function tradesTable(tbodyId, trades, opts) {
    const tb = document.getElementById(tbodyId);
    if (!tb) return;
    const fsh = v => (opts && opts.abbrShares && v != null && Math.abs(v) >= 1e5) ? abbrN(v) : fmtShares(v);
    const rowHtml = t => {
      const pill = t.kind === 'buy' ? '<span class="pill buy">Buy</span>'
                 : t.kind === 'sell' ? '<span class="pill sell">Sell</span>'
                 : `<span class="pill hold">${label(t.type).replace('Taxes withheld', 'Taxes<br>withheld').replace('Option exercise', 'Option<br>exercise')}</span>`;
      const weak = '';
      const star = opts && opts.starKey === t.name_key ? 'star' : (t.kind !== 'buy' && t.kind !== 'sell' ? 'dim-row' : '');
      const ctx = `${t.close ? '$' + t.close.toFixed(2) : '—'}`
        + ` <span class="na">${t.rsi14 != null ? 'RSI ' + t.rsi14.toFixed(0) : ''}${t.vix != null ? ' · VIX ' + t.vix.toFixed(0) : ''}</span>`;
      return `<tr class="${star}">
        <td class="name">${opts && opts.names ? t.insider + `<span class="role">${t.role}</span>` : fmtDMY(t.date)}</td>
        ${opts && opts.names ? `<td class="num">${fmtDMY(t.date)}</td>` : ''}
        <td>${pill}${weak}</td>
        <td class="num">${fsh(t.shares)}</td>
        <td class="num">${(t.kind === 'award' || t.type === 'M-EXEMPT' || t.type === 'F-INKIND') ? '<span class="na">—</span>' : (fmtUSD(t.price) ?? '<span class="na">—</span>')}</td>
        <td class="num">${t.kind === 'award' || t.type === 'M-EXEMPT' || t.type === 'F-INKIND' || (t.kind !== 'buy' && t.kind !== 'sell' && !t.value) ? '<span class="na">—</span>' : (fmtCompact(t.value) ?? '<span class="na">—</span>')}</td>
        <td class="num">${t.owned_after != null && opts && opts.stack ? fsh(t.owned_after) + ((t.price || t.close) ? '<br><span class="na">(' + fmtCompact(t.owned_after * (t.price || t.close)) + ')</span>' : '') : t.owned_after != null ? (opts && (opts.names || opts.dollars) ? ((t.price && (t.kind === 'buy' || t.kind === 'sell')) ? fmtCompact(t.owned_after * t.price) : '<span class="na">—</span>') : fmtShares(t.owned_after)) : '<span class="na">—</span>'}</td>
        ${(t.kind === 'buy' || t.kind === 'sell') ? [t.r6m, t.r1y, t.r2y, t.r3y].map(v => v == null ? '<td><span class="na">' + (t.close == null ? '—' : 'Too new.') + '</span></td>' : `<td>${pctCell(v)}</td>`).join('') : '<td><span class="na">—</span></td>'.repeat(4)}
      </tr>`;
    };
    tb.innerHTML = trades.map(rowHtml).join('');
    if (tbodyId === 'txTable') {
      const size = () => {
        const sc = tb.closest('.table-scroll');
        if (!sc) return;
        const rows = tb.querySelectorAll('tr');
        const th = tb.closest('table') && tb.closest('table').querySelector('thead');
        let h = 3 + (th ? th.offsetHeight : 0);
        for (let i = 0; i < Math.min(5, rows.length); i++) h += rows[i].offsetHeight;
        sc.style.maxHeight = h + 'px';
        sc.style.overflowY = 'auto';
      };
      const rows = tb.querySelectorAll('tr');
      if (rows.length) {
        size();
        if (!tb.__txSizeInit) {
          tb.__txSizeInit = true;
          if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
          window.addEventListener('load', size, { once: true });
        }
      }
    }
  }
  const label = ty => ({ 'F-INKIND': 'Taxes withheld', 'A-AWARD': 'Award', 'M-EXEMPT': 'Option exercise', 'G-GIFT': 'Gift', 'J-OTHER': 'Other', 'J-PLACEMENT': 'Subscription', 'J-DRIP': 'Reinvestment', 'C-CONVERSION': 'B→A convert' }[ty] || ty);

  /* --------------------- performance summary table render ------------------ */
  /* overview cell: dash when no trades of that kind, "Too new." when trades exist but none is old enough to measure */
  const ovCell = (st, h) => st[h + '_avg'] != null ? `<td style="white-space:nowrap">${pctCell(st[h + '_avg'])} <span class="cohort-n">(${st[h + '_n']})</span></td>` : (st.n ? `<td><span class="na">${st.nd === st.n ? '—' : 'Too new.'}</span></td>` : '<td><span class="na">—</span></td>');
  function perfTable(tbodyId, rows, mode) {
    const tb = document.getElementById(tbodyId);
    if (!tb) return;
    /* fixed column grid so the buys block and the sells block are exactly the same width */
    const tbl = tb.closest('table');
    if (tbl && !tbl.querySelector('colgroup')) tbl.insertAdjacentHTML('afterbegin', '<colgroup><col style="width:250px">' + '<col style="width:56px"><col><col><col><col>'.repeat(2) + '</colgroup>');
    tb.innerHTML = rows.map(r => {
      const b = r.buy, s = r.sell;
      return `<tr>
        <td class="name">${mode === 'insider' ? r.name + `<span class="role">${r.role}</span>` : r.name}</td>
        <td class="num">${b.n}</td>${['r6m','r1y','r2y','r3y'].map(h => ovCell(b, h)).join('')}
        <td class="num">${s.n}</td>${['r6m','r1y','r2y','r3y'].map(h => ovCell(s, h)).join('')}
      </tr>`;
    }).join('');
  }

  /* average forward close-to-close returns for a set of trades of one kind */

  /* Returns grouped by the year of the trade: each cell is the average raw close-to-close
     return over that horizon, with (n) = trades old enough to have it. "too new" = the
     year has trades but none has reached that horizon yet. */
  function cohortTable(tbodyId, buys, sells) {
    const tb = document.getElementById(tbodyId); if (!tb) return;
    const H = ['r6m', 'r1y', 'r2y', 'r3y'];
    tb.closest('table').querySelector('thead').innerHTML =
      '<tr><th rowspan="2">Trade year</th><th colspan="5" style="text-align:center">After buys</th><th colspan="5" style="text-align:center">After sells</th></tr>' +
      '<tr class="group-head"><td>Buys</td><td>+6 mo</td><td>+1 yr</td><td>+2 yr</td><td>+3 yr</td><td>Sells</td><td>+6 mo</td><td>+1 yr</td><td>+2 yr</td><td>+3 yr</td></tr>';
    tb.closest('table').classList.add('cohort-table');
    const cell = (st, h) => {
      if (!st.n) return '<td class="muted">—</td>';
      if (!st[h + '_n']) return '<td class="muted">' + (st.nd === st.n ? '—' : 'Too new.') + '</td>';
      return `<td style="white-space:nowrap">${pctCell(st[h + '_avg'])} <span class="cohort-n">(${st[h + '_n']})</span></td>`;
    };
    const block = st => `<td class="num">${st.n || '—'}</td>` + H.map(h => cell(st, h)).join('');
    const have = [...new Set(buys.concat(sells).map(t => t.date.slice(0, 4)))].sort();
    /* every calendar year between the first and last trade year gets a row, including years with no trades */
    const years = []; if (have.length) for (let y = +have[have.length - 1]; y >= +have[0]; y--) years.push(String(y));
    const row = (label, b, s, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td class="name">${label}</td>${block(perfStats(b))}${block(perfStats(s))}</tr>`;
    tb.innerHTML = years.length
      ? years.map(y => row(y, buys.filter(t => t.date.startsWith(y)), sells.filter(t => t.date.startsWith(y)))).join('') + (years.length > 1 ? row('All years', buys, sells, 'cohort-total') : '')
      : '<tr><td class="muted" colspan="11">No buys or sales in the window.</td></tr>';
  }
  function perfStats(trades) {
    const o = { n: trades.length, nd: trades.filter(t => t.close == null).length };
    ['r6m', 'r1y', 'r2y', 'r3y'].forEach(h => {
      const v = trades.map(t => t[h]).filter(x => x != null);
      o[h + '_avg'] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
      o[h + '_n'] = v.length;
    });
    return o;
  }

  /* a chart is drawn the first time its canvas is within about half a screen of the viewport */
  const idleQ = []; let pumping = false;
  const pump = () => { if (pumping) return; pumping = true;
    const step = () => { const t = idleQ.shift(); if (!t) { pumping = false; return; } t();
      (window.requestIdleCallback ? requestIdleCallback(step, { timeout: 600 }) : setTimeout(step, 80)); };
    (window.requestIdleCallback ? requestIdleCallback(step, { timeout: 600 }) : setTimeout(step, 80)); };
  const deferred = fn => { const seen = {}; return function () {
    const a = arguments, self = this, id = typeof a[0] === 'string' ? a[0] : null, el = id && document.getElementById(id);
    if (!el || seen[id] || !('IntersectionObserver' in window)) { if (id) seen[id] = 1; return fn.apply(self, a); }
    seen[id] = 1;
    const tg = el.tagName === 'TBODY' ? (el.closest('section') || el) : el;
    if (tg.getBoundingClientRect().top < innerHeight + 400) return fn.apply(self, a);
    let done = false; const run = () => { if (done) return; done = true; io.disconnect(); fn.apply(self, a); };
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) run(); }, { rootMargin: '1500px 0px' });
    io.observe(tg);
    /* remaining charts are drawn one at a time while the page is idle, so scrolling never waits on a chart */
    idleQ.push(run); pump();
  }; };
  window.TDWUI = { abbrN, cashoutChart, smooth, mixSeries, perfStats, fmtUSD, fmtCompact, fmtShares, pctCell, pctText, priceChart: deferred(priceChart), txChart: deferred(txChart), holdingsChart: deferred(holdingsChart), mixChart: deferred(mixChart), tradesTable: deferred(tradesTable), perfTable: deferred(perfTable), cohortTable: deferred(cohortTable), label };
})();

/* Time-range selector (1 year, 3 years, 5 years) beneath each price and holdings chart */
(function () {
  if (!window.Chart) return;
  const IDS = { recordChart: 1, priceChart: 1, holdingsChart: 1, groupHoldingsChart: 1, groupValueChart: 1, holdingsValueChart: 1, clusterChart: 1, inflectionChart: 1, txChart: 1, sellChart: 1 };
  const chosen = { txChart: 1, recordChart: 1, priceChart: 1 };            /* canvas id to years */
  const SPAN = [1, 3, 5];
  function cutIndex(labels, years) {
    const last = labels[labels.length - 1]; if (!last) return 0;
    const d = new Date(last + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - years);
    const cut = d.toISOString().slice(0, 10);
    for (let i = 0; i < labels.length; i++) if (labels[i] >= cut) return i;
    return 0;
  }
  function apply(chart, years) {
    const full = chart.$full; if (!full) return;
    const cut = cutIndex(full.labels, years);
    const calc = window.__levelCalc && window.__levelCalc[chart.canvas.id];
    if (calc) {
      /* start at a 1-year window and add a year at a time (up to 4) until the level spans the whole visible chart; if none does, keep the first window with the widest coverage */
      const pick = kind => {
        let best = null;
        for (let w = 1; w <= 4; w++) {
          const L = calc(w), raw = kind === 'buy' ? L.rawBuy : L.rawSell;
          let n = 0; for (let i = cut; i < raw.length; i++) if (raw[i] != null) n++;
          if (!best || n > best.n) best = { n, L, w };
          if (n === raw.length - cut) break;
        }
        best.L.w = best.w; return best.L;
      };
      chart.$pick = chart.$pick || {};
      const fixPick = () => ({ LB: pick('buy'), LS: pick('sell') });
      const pk = chart.$pick[years] || (chart.$pick[years] = fixPick());
      const LB = pk.LB, LS = pk.LS;
      chart.data.datasets.forEach((ds, k) => {
        if (ds.label === 'buy level') { full.sets[k].data = LB.buy; full.sets[k].raw = LB.rawBuy; }
        if (ds.label === 'sell level') { full.sets[k].data = LS.sell; full.sets[k].raw = LS.rawSell; }
      });
    }
    chart.data.labels = full.labels.slice(cut);
    chart.data.datasets.forEach((ds, k) => {
      const f = full.sets[k];
      Object.keys(f).forEach(key => { ds[key] = Array.isArray(f[key]) ? f[key].slice(cut) : f[key]; });
    });
    chart.stop();
    chart.update();
  }
  /* left-axis tick labels are drawn left-aligned at the chart's left edge, so axis text lines up with titles, legends and tables */
  Chart.register({
    id: 'leftAxisText',
    beforeInit(chart) {
      const sc = chart.config.options && chart.config.options.scales; if (!sc) return;
      Object.keys(sc).forEach(k => { const o = sc[k]; if (o && o.axis !== 'x' && k.charAt(0) === 'y' && (o.position || 'left') === 'left' && o.ticks) { o.ticks.color = 'rgba(0,0,0,0)'; chart.$lat = chart.$lat || {}; chart.$lat[k] = o.ticks.font || { family: 'Source Code Pro', size: 10 }; } });
    },
    afterDraw(chart) {
      if (!chart.$lat) return;
      const { ctx } = chart;
      Object.keys(chart.$lat).forEach(k => {
        const s = chart.scales[k]; if (!s || s.options.display === false) return;
        ctx.save(); const f = chart.$lat[k]; ctx.font = (f.size || 10) + 'px "' + (f.family || 'Source Code Pro') + '", monospace'; ctx.fillStyle = '#4B525A'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const T = s.options.title, tsz = (T && T.font && T.font.size) || 12, pad = (T && T.padding != null && typeof T.padding === 'number') ? T.padding * 2 : 8; const off = (T && T.display) ? Math.ceil(tsz * 1.2 + pad) + 2 : 0;
        s.ticks.forEach((t, i) => { const y = s.getPixelForTick(i); if (y < s.top - 1 || y > s.bottom + 1) return; ctx.fillText(Array.isArray(t.label) ? t.label[0] : t.label, s.left + off, y); });
        ctx.restore();
      });
    },
  });
  Chart.register({
    id: 'inflMarks',
    afterDatasetsDraw(chart) {
      const L = chart.$infl; if (!L) return;
      const { ctx, chartArea, scales } = chart, lb = chart.data.labels;
      ctx.save(); ctx.font = '600 11px "Source Code Pro", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      L.forEach((x, n) => {
        const i = lb.indexOf(x.date); if (i < 0) return;
        const px = scales.x.getPixelForValue(i);
        ctx.strokeStyle = '#1D4ED8'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(px, chartArea.top + 16); ctx.lineTo(px, chartArea.bottom); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#1D4ED8'; ctx.fillRect(px - 8, chartArea.top, 16, 15);
        ctx.fillStyle = '#FFFFFF'; ctx.fillText(String(n + 1), px, chartArea.top + 2);
      });
      ctx.restore();
    },
  });
  Chart.register({
    id: 'rangeSelector',
    afterInit(chart) {
      const el = chart.canvas; if (!IDS[el.id]) return;
      chart.$full = { labels: chart.data.labels.slice(), sets: chart.data.datasets.map(ds => {
        const o = {}; ['data', 'raw', 'pointRadius', 'state', 'count'].forEach(k => { if (Array.isArray(ds[k])) o[k] = ds[k].slice(); }); return o; }) };
      if (el.dataset.noBar) { apply(chart, chosen[el.id] || 5); return; }
      const anchor = el.dataset.barAfter ? document.querySelector('#' + el.dataset.barAfter) : el;
      let bar = el.parentNode.querySelector('.range-bar[data-for="' + el.id + '"]');
      if (!bar) {
        bar = document.createElement('div'); bar.className = 'range-bar'; bar.dataset.for = el.id;
        bar.innerHTML = SPAN.map(y => '<button class="fbtn' + (y === 5 ? ' on' : '') + '" data-years="' + y + '" data-testid="button-range-' + el.id + '-' + y + '">' + y + (y === 1 ? ' Year' : ' Years') + '</button>').join('');
        anchor.insertAdjacentElement('afterend', bar);
        bar.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b) return;
          const y = +b.dataset.years; chosen[el.id] = y;
          bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
          const ch = Chart.getChart(el); if (ch) { window.__fadeSwap([ch.canvas, ch.$partner && ch.$partner.canvas], function () { apply(ch, y); if (ch.$partner) apply(ch.$partner, y); }); }
        });
      }
      const y = chosen[el.id] || 5;
      bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.dataset.years === y));
      apply(chart, y);
    },
  });
})();

/* charts far from the viewport are hidden from the compositor (layout unchanged) so scrolling only composites the charts near the screen */
(function () {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => { e.target.style.visibility = e.isIntersecting ? 'visible' : 'hidden'; }), { rootMargin: '600px 0px' });
  const seen = new WeakSet();
  const add = () => document.querySelectorAll('canvas').forEach(c => { if (!seen.has(c)) { seen.add(c); io.observe(c); } });
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  add();
})();
