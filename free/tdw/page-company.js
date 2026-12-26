/* panels removed from the page; missing KPI ids resolve to a detached element */
(function(){const g=document.getElementById.bind(document);document.getElementById=id=>g(id)||document.createElement("span");})();

const D = window.TDW, U = window.TDWUI;
const S = D.STATS;
document.getElementById("kpi-date").textContent = new Date(S.tdw_last_date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
document.getElementById("kpi-close").textContent = '$' + S.tdw_last_close.toFixed(2);

/* transactions table + filters */
const allTx = D.TRADES.slice().sort((a, b) => b.date.localeCompare(a.date));
const mkTx = f => {
  let list = allTx;
  if (f === 'disc') list = allTx.filter(t => t.kind === 'buy' || t.kind === 'sell');
  else if (f === 'buy') list = allTx.filter(t => t.kind === 'buy');
  else if (f === 'sell') list = allTx.filter(t => t.kind === 'sell');
  else if (f === 'kneen' || f === 'ceo') list = allTx.filter(t => t.name_key.startsWith(D.CEO_KEY || 'KNEEN'));
  else if (f === 'other') list = allTx.filter(t => t.kind !== 'buy' && t.kind !== 'sell');
  else list = allTx;
  U.tradesTable('txTable', list, { names: true, stack: true, abbrShares: true });
  window.__txList = list; if (window.__annotateTx) window.__annotateTx();
};

/* TDW only: a band above each run of cluster rows in the Transactions Record, with the cluster type, its dates and its average % change */
window.__annotateTx = function () { annOne('txTable', window.__txList); annOne('sellTable', window.__sellList); };
function annOne(tbId, list) {
  const K = window.__clusters, tb = document.getElementById(tbId);
  if (!K || !list || !tb) return;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fd = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  const owner = new Map();
  K.cb.forEach(c => c.rows.forEach(t => owner.set(t, { c, buy: true })));
  K.cs.forEach(c => c.rows.forEach(t => owner.set(t, { c, buy: false })));
  const trs = Array.from(tb.querySelectorAll(':scope > tr:not(.cl-band)'));
  trs.forEach((tr, i) => { if (!tr.__t) tr.__t = list[i]; });
  /* keep the rows of each cluster together: the first time a cluster row appears, all of that cluster's rows follow it;
     rows from other transactions that fell between them are moved below the cluster */
  const done = new Set(), order = [];
  trs.forEach(tr => {
    const o = owner.get(tr.__t);
    if (!o) { order.push(tr); return; }
    if (done.has(o.c)) return;
    done.add(o.c);
    trs.forEach(x => { const q = owner.get(x.__t); if (q && q.c === o.c) order.push(x); });
  });
  order.forEach(tr => tb.appendChild(tr));
  trs.splice(0, trs.length, ...order);
  const ol = order.map(tr => tr.__t);
  tb.querySelectorAll('tr.cl-band').forEach(r => r.remove());
  trs.forEach(r => r.classList.remove('cl-first', 'cl-last', 'cl-buy', 'cl-sell'));
  const pc = (st, h) => st[h + '_n'] ? U.pctCell(st[h + '_avg']) : '<span class="na">' + (st.nd === st.n ? '—' : 'Too new.') + '</span>';
  trs.forEach((tr, i) => {
    const o = owner.get(ol[i]), prev = i > 0 ? owner.get(ol[i - 1]) : null, next = i < trs.length - 1 ? owner.get(ol[i + 1]) : null;
    if (!o) return;
    tr.classList.add(o.buy ? 'cl-buy' : 'cl-sell');
    if ((!prev || prev.c !== o.c) && tbId !== 'txTable') {   /* the Insider Transactions table keeps only the row highlights */
      tr.classList.add('cl-first');
      const c = o.c, st = U.perfStats(c.rows);
      const name = (c.strong ? 'Strong cluster ' : 'Cluster ') + (o.buy ? 'buy' : 'sell');
      const dates = c.s === c.e ? fd(c.s) : fd(c.s) + ' - ' + fd(c.e);
      const band = document.createElement('tr');
      band.className = 'cl-band ' + (o.buy ? 'cl-buy' : 'cl-sell');
      band.innerHTML = '<td><div class="cl-type">' + (c.strong ? '<b>Strong cluster</b><b>' + (o.buy ? 'Buy' : 'Sell') + '</b>' : '<b>Cluster ' + (o.buy ? 'buy' : 'sell') + '</b>') + '</div></td><td class="num"><div class="cl-when"><span>' + fd(c.s) + (c.e === c.s ? '' : ' -') + '</span>' + (c.e === c.s ? '' : '<span>' + fd(c.e) + '</span>') + '</div></td><td></td>' +
        '<td class="num">' + (c.shares >= 1e5 ? U.abbrN(c.shares) : U.fmtShares(c.shares)) + '</td><td class="num">' + U.fmtUSD(c.value / c.shares) + '</td><td class="num">' + U.fmtCompact(c.value) + '</td><td></td>' + ['r6m', 'r1y', 'r2y', 'r3y'].map(h => '<td>' + pc(st, h) + '</td>').join('');
      tr.before(band);
    }
    if (!next || next.c !== o.c) tr.classList.add('cl-last');
  });
}

/* the table builder may fill a table after this point (it builds tables as they scroll into view); annotate as soon as rows appear */
['txTable', 'sellTable'].forEach(id => { const tb = document.getElementById(id); if (!tb) return;
  new MutationObserver(() => { const r = tb.querySelector('tr:not(.cl-band)'); if (r && !r.__t && window.__clusters) window.__annotateTx(); }).observe(tb, { childList: true }); });
mkTx('disc');
document.getElementById("txFilters").addEventListener('click', e => {
  const b = e.target.closest('.fbtn'); if (!b) return;
  document.getElementById("txFilters").querySelectorAll('.fbtn').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); mkTx(b.dataset.f);
});


/* charts and the remaining sections are built after the table has painted */
setTimeout(function () {
/* KPIs */
document.getElementById("kpi-date").textContent = new Date(S.tdw_last_date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
document.getElementById("kpi-close").textContent = '$' + S.tdw_last_close.toFixed(2);
var _d=document.getElementById("kpi-dma"); if(_d) _d.textContent = `50-DMA $${S.tdw_sma50.toFixed(2)} · 200-DMA $${S.tdw_sma200.toFixed(2)}`;
document.getElementById("kpi-rsi").textContent = S.tdw_rsi14.toFixed(0); document.getElementById("kpi-vix").textContent = S.vix_last.toFixed(0);
const buys = D.TRADES.filter(t => t.kind === 'buy'), sells = D.TRADES.filter(t => t.kind === 'sell');
{ const e = new Date(S.tdw_last_date + 'T00:00:00'); e.setFullYear(e.getFullYear() - 2); const cut = e.toISOString().slice(0,10);
  const rb = buys.filter(t => t.date > cut), rs = sells.filter(t => t.date > cut);
  const amt = a => a.reduce((x,t) => x + (t.value || 0), 0);
  document.getElementById("kpi-buys2").textContent = rb.length; document.getElementById("kpi-sells2").textContent = rs.length;
  document.getElementById("kpi-buys2-note").textContent = U.fmtCompact(amt(rb)) + ' bought since ' + cut;
  document.getElementById("kpi-sells2-note").textContent = U.fmtCompact(amt(rs)) + ' sold since ' + cut; }

/* each chart is built when it is within about one screen of the viewport */
const lazy = (id, fn) => {
  const el = document.querySelector('#' + id);
  if (!el || !('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); (window.__chartQ = window.__chartQ || []).push(fn); if (!window.__chartRun) { window.__chartRun = true; const next = () => { const f = window.__chartQ.shift(); if (!f) { window.__chartRun = false; return; } f(); setTimeout(next, 30); }; setTimeout(next, 0); } } }, { rootMargin: '1200px 0px' });
  io.observe(el);
};


/* TDW only: periods of anomalous selling for the Selling Context chart. A cluster sell period is anomalous when both hold:
   (1) the day falls inside a cluster sell period (3 or more insiders selling within 6 weeks);
   (2) on that day, 3 or more insiders each disposed of 20% or more of their holdings through sells or gifts in the previous 6 months
       (182 days), where holdings are the count before the insider's first sell or gift in that 6-month window.
   The whole cluster sell period is shaded pink when any day in it passes; other cluster sell periods are shaded gray (routine). */
window.__anomCompute = function () {
  if (window.__anomCache) return window.__anomCache;
  if (!window.__clusters) return [];
  const DAY = 864e5, by = {};
  D.TRADES.forEach(t => { if ((t.kind === 'sell' || t.type === 'G-GIFT') && t.owned_after != null) { const k = t.name_key.split(' ').slice(0, 2).join(' '); (by[k] = by[k] || []).push(t); } });
  const L = Object.keys(by).map(k => by[k].map(t => ({ ms: Date.parse(t.date), sh: t.shares, st: t.owned_after + t.shares })).sort((a, b) => a.ms - b.ms));
  return (window.__anomCache = window.__clusters.cs.map(c => {
    let hit = false;
    for (let d = Date.parse(c.s); d <= Date.parse(c.e) && !hit; d += DAY) {
      let n = 0;
      L.forEach(a => { const w = a.filter(x => x.ms >= d - 182 * DAY && x.ms <= d); if (w.length && w[0].st > 0 && w.reduce((q, x) => q + x.sh, 0) / w[0].st >= 0.20) n++; });
      if (n >= 3) hit = true;
    }
    return { s: c.s, e: c.e, anom: hit };
  }));
};
if (window.Chart) Chart.register({
  id: 'anomSelling',
  beforeDatasetsDraw(ch) {
    if (!ch.canvas || ch.canvas.id !== 'sellChart') return;
    const P = window.__anomCompute(), Lb = ch.data.labels, x = ch.scales.x, a = ch.chartArea, c = ch.ctx;
    P.forEach(p => {
      if (p.e < Lb[0] || p.s > Lb[Lb.length - 1]) return;
      let i0 = Lb.findIndex(d => d >= p.s); if (i0 < 0) return;
      let i1 = -1; for (let i = Lb.length - 1; i >= 0; i--) if (Lb[i] <= p.e) { i1 = i; break; }
      if (i1 < i0) i1 = i0;
      const xa = Math.max(x.getPixelForValue(i0), a.left), xb = Math.min(x.getPixelForValue(i1), a.right);
      c.save(); c.fillStyle = p.anom ? 'rgba(220,38,38,0.13)' : 'rgba(138,145,153,0.22)'; c.fillRect(xa, a.top, Math.max(xb - xa, 2), a.bottom - a.top); c.restore();
    });
  }
});

/* TDW only: circles around cluster buys and cluster sells on the Transactions Record chart (same style as the Cluster Buys and Sells chart) */
if (window.Chart) Chart.register({
  id: 'txClusterCircles',
  afterDatasetsDraw(ch) {
    const K = window.__clusters; const cid = ch.canvas && ch.canvas.id; if (!K || (cid !== 'txChart' && cid !== 'sellChart')) return;
    const x = ch.scales.x, y = ch.scales.y, c = ch.ctx, L = ch.data.labels, ln = ch.data.datasets[0].data;
    if (!L || !L.length) return;
    const draw = (list, color) => list.forEach(k => {
      if (k.e < L[0] || k.s > L[L.length - 1]) return;
      let i0 = L.findIndex(d => d >= k.s); if (i0 < 0) i0 = L.length - 1;
      let i1 = L.findIndex(d => d >= k.e); if (i1 < 0) i1 = L.length - 1;  /* markers sit on the first weekly point on or after the trade date, so the circle ends there too */
      if (i1 < i0) i1 = i0;
      let lo = Infinity, hi = -Infinity; for (let i = i0; i <= i1; i++) { if (ln[i] != null) { lo = Math.min(lo, ln[i]); hi = Math.max(hi, ln[i]); } }
      if (lo === Infinity) return;
      const xa = x.getPixelForValue(i0), xb = x.getPixelForValue(i1), ya = y.getPixelForValue(hi), yb = y.getPixelForValue(lo);
      const rx = Math.max((xb - xa) / 2 + 16, 18), ry = Math.max((yb - ya) / 2 + 20, 20);
      c.save(); c.beginPath(); c.ellipse((xa + xb) / 2, (ya + yb) / 2, rx, ry, 0, 0, Math.PI * 2);
      c.lineWidth = k.strong ? 3.5 : 2; c.strokeStyle = color; c.stroke(); c.restore();
    });
    if (cid === 'txChart') draw(K.cb, '#1D4ED8'); draw(K.cs, '#DC2626');
  }
});
lazy('txChart', () => U.txChart('txChart', D.TRADES));
/* chart with trade markers */
window.__CHART_FROM=D.CHART_FROM || "2022-01-01";
const __mk = buys.concat(sells).map(t => ({ date: t.date, kind: t.kind, shares: t.shares, price: t.price != null ? t.price : t.close, vix: t.vix }));
/* Transactions Record: plain price chart with buy/sell markers, no levels, no mode switch (user 2026-12-22) */
lazy("recordChart", () => U.priceChart("recordChart", { mode: 'price', markers: __mk }));
/* Buy/Sell Levels chart: same chart the merged first section had, now its own section right below (user 2026-12-22) */
lazy("priceChart", () => U.priceChart("priceChart", { rollingLevels: true, markers: __mk }));

/* company-wide avg performance */
/* returns grouped by trade year (shared with the insider pages) */
U.cohortTable('companyPerf', buys, sells);

/* % change after each trade, one section with radio buttons for the horizon (6 mo, 1 yr, 2 yr, 3 yr)
   and the transaction type (buy, sell). Bars re-sort with a smooth animation when the user picks. */
(function () {
  const anchor = document.getElementById('companyPerf').closest('section');
  const fmt = v => (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  const H = { r6m: '6 Months', r1y: '1 Year', r2y: '2 Years', r3y: '3 Years' };
  const sec = document.createElement('section');
  sec.innerHTML = `<div class="sec-head"><h2><span class="dist-line">How did ${D.TICKER || 'TDW'}'s price move
      <span class="dist-pick" id="distHz" role="radiogroup" aria-label="Time after the trade">${Object.keys(H).map(k => `<button class="fbtn${k === 'r1y' ? ' on' : ''}" data-hz="${k}" role="radio" aria-checked="${k === 'r1y'}">${H[k]}</button>`).join('')}</span></span>
      <span class="dist-line">after each insider
      <span class="dist-pick" id="distKind" role="radiogroup" aria-label="Transaction type"><button class="fbtn on" data-kind="buy" role="radio" aria-checked="true">Buy</button><button class="fbtn" data-kind="sell" role="radio" aria-checked="false">Sell</button></span>?</span></h2>
    <span class="hint" id="distHint"></span>
    <button class="upvote" data-testid="button-upvote-dist" aria-label="upvote distribution">▲ <span>0</span></button></div>
    <div class="chart-box"><div class="legend plain"><span><i style="background:#1D4ED8"></i>Price Rose</span><span><i style="background:#DC2626"></i>Price Fell</span></div>
    <canvas id="distChart" height="260"></canvas></div>`;
  /* Company Batting Average sits above this section (user 2026-12-25) */
  const bat = document.querySelector('canvas#batAvgChart'), after = bat ? bat.closest('section') : anchor;
  after.parentNode.insertBefore(sec, after.nextSibling);
  const TR = { buy: buys, sell: sells };
  const listOf = (kind, hz) => TR[kind].filter(t => t[hz] != null).map(t => ({ v: t[hz] * 100, who: t.insider, date: t.date })).sort((p, q) => p.v - q.v);
  const state = { list: [], hz: 'r1y', kind: 'buy', mean: null };
  const meanLine = { id: 'meanLine', afterDatasetsDraw(c) {
    if (state.mean == null) return;
    const { ctx, chartArea: a, scales: { y } } = c, py = y.getPixelForValue(state.mean);
    const mc = state.mean > 0 ? '#1D4ED8' : state.mean < 0 ? '#DC2626' : '#111315';   /* average line: blue on a gain, red on a loss (user 2026-12-19) */
    ctx.save(); ctx.strokeStyle = mc; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);   /* dashed, like the Buy/Sell Levels (user 2026-12-19) */ ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.textAlign = 'left';
    const t = 'Average ' + fmt(state.mean), w = ctx.measureText(t).width; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(a.left + 4, py - 22, w + 10, 18); ctx.fillStyle = mc; ctx.fillText(t, a.left + 9, py - 8); ctx.restore(); } };
  const allN = Math.max(1, ...['buy', 'sell'].flatMap(k => Object.keys(H).map(h => listOf(k, h).length)));
  /* one y-axis shared by every horizon and kind: the full range of every combination, rounded to a 50% step */
  /* y-range per selection: -100..+100 by default; extend upward in 100-point
     steps only when values in the visible selection need more room */
  /* y-axis fits the data (a little padding, snapped to a nice step), and 0% is always in the
     range (user 2026-12-19). Empty selections keep the standard +/-100 blank chart. Returns
     [min, max, step]. */
  const yRange = vs => {
    if (!vs.length) return [-100, 100, 50];
    const lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), span = hi - lo;
    const st = [5, 10, 25, 50, 100, 200, 400].find(x => span <= x * 3.2) || 800;
    return [Math.floor((lo - st * .5) / st) * st, Math.ceil((hi + st * .5) / st) * st, st];
  };
  const pad = a => a;   /* bars spread across the full width, same as the executive pages (user 2026-12-20) */
  const draw = () => {
    const hz = state.hz, kind = state.kind, lab = H[hz];
    const list = listOf(kind, hz), vals = list.map(d => d.v);
    state.list = list; state.mean = list.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null;
    document.getElementById('distHint').textContent = `${lab} % change after each ${kind}, sorted low to high. ${list.length} ${kind}${list.length === 1 ? '' : 's'} old enough to measure.`;
    const cv = document.getElementById('distChart'), ch = Chart.getChart(cv);
    const colors = pad(vals.map(v => v >= 0 ? '#1D4ED8' : '#DC2626'));
    if (ch) {
      ch.data.labels = vals.map((_, i) => i + 1);
      ch.data.datasets[0].data = pad(vals); ch.data.datasets[0].backgroundColor = colors;
      const yv = yRange(vals); state.step = yv[2];
      ch.options.scales.y.min = yv[0]; ch.options.scales.y.max = yv[1];
      ch.update(); return;
    }
    const yv0 = yRange(vals); state.step = yv0[2];
    new Chart(cv, {
      type: 'bar',
      data: { labels: vals.map((_, i) => i + 1), datasets: [{ data: pad(vals), backgroundColor: colors, borderWidth: 0, barThickness: 6, categoryPercentage: 1, barPercentage: 1 }] },
      options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false, axis: 'x' },
        plugins: { legend: { display: false }, tooltip: { filter: i => state.list[i.dataIndex] != null, callbacks: { title: i => (state.list[i[0].dataIndex] || {}).who + ' · ' + (state.list[i[0].dataIndex] || {}).date, label: c => H[state.hz] + ' later: ' + fmt(c.parsed.y) } } },
        scales: { x: { ticks: { display: false }, grid: { display: false } },
                  y: { min: yv0[0], max: yv0[1], afterBuildTicks: ax => { ax.ticks = []; for (let v = ax.min; v <= ax.max; v += (state.step || 50)) ax.ticks.push({ value: v }); }, ticks: { callback: v => (v > 0 ? '+' : '') + v.toFixed(0) + '%' }, grid: { color: c => Math.abs(c.tick.value) < 1e-9 ? '#9AA0A6' : 'rgba(0,0,0,.06)' } } } },
      plugins: [meanLine] });
  };
  [['distHz', 'hz'], ['distKind', 'kind']].forEach(([id, prop]) => {
    document.getElementById(id).addEventListener('click', e => {
      const b = e.target.closest('.fbtn'); if (!b) return;
      document.getElementById(id).querySelectorAll('.fbtn').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-checked', 'true');
      state[prop] = (prop === 'hz') ? b.dataset.hz : b.dataset.kind; window.__fadeSwap([document.getElementById('distChart')], draw); });
  });
  lazy('distChart', draw);
})();
/* per-insider roll-up */
/* computed from the trades, one row per person (name variants merged), linked to each page */
const PAGES = D.PAGES || { 'ROBOTTI ROBERT': 'robotti', 'KNEEN QUINTIN': 'index', 'TRAUB KENNETH': 'traub', 'HUDSON DANIEL': 'hudson',
  'RUBIO SAMUEL': 'rubio', 'RASPINO LOUIS': 'raspino', 'COUGLE MELISSA': 'cougle', 'ZABROCKY LOIS': 'zabrocky',
  'FAGERSTAL DICK': 'fagerstal', 'MIDDLETON PIERS': 'middleton', 'ANDERSON DARRON': 'anderson', 'DARLING DAVID': 'darling', 'RIGDON LARRY': 'rigdon' };
const byKey = {};
D.TRADES.forEach(t => { const k = t.name_key.split(' ').slice(0, 2).join(' '); (byKey[k] = byKey[k] || []).push(t); });
const rows = Object.entries(byKey).map(([k, ts]) => {
  const latest = ts.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const b = ts.filter(t => t.kind === 'buy'), s = ts.filter(t => t.kind === 'sell');
  const name = PAGES[k] ? `<a href="${PAGES[k]}.html">${latest.insider}</a>` : latest.insider;
  return { key: k, who: latest.insider, name, role: latest.role, buys: b.length, sells: s.length, buy: U.perfStats(b), sell: U.perfStats(s) };
}).sort((a, b) => (b.buy.r6m_avg == null ? -Infinity : b.buy.r6m_avg) - (a.buy.r6m_avg == null ? -Infinity : a.buy.r6m_avg) || b.buys - a.buys);
U.perfTable('insiderPerf', rows, 'insider');

/* sortable Insider Overview (user 2026-12-23): every column sorts; the default is the
   +6-month gain after their buys, best first. Clicking a sorted column flips its
   direction; rows with no data for a column always sit at the bottom. Re-rendering
   re-uses U.perfTable, and the observers below re-attach the expand-on-click rows. */
(function () {
  const tb = document.getElementById('insiderPerf'); if (!tb) return;
  const tbl = tb.closest('table'); if (!tbl) return;
  const gh = [...tbl.querySelectorAll('thead tr.group-head td')];
  const cells = [tbl.querySelector('thead tr th[rowspan="2"]'), ...gh];
  if (cells.some(c => !c) || cells.length !== 11) return;
  const kf = [r => (r.who || '').toLowerCase(), r => r.buy.n, r => r.buy.r6m_avg, r => r.buy.r1y_avg, r => r.buy.r2y_avg, r => r.buy.r3y_avg,
              r => r.sell.n, r => r.sell.r6m_avg, r => r.sell.r1y_avg, r => r.sell.r2y_avg, r => r.sell.r3y_avg];
  const num = v => (v == null ? null : v);
  let cur = 2, dir = -1;                          /* +6 mo after buys, best first */
  const mark = () => cells.forEach((c, i) => {
    let m = c.querySelector('.sort-dir');
    if (!m) { m = document.createElement('span'); m.className = 'sort-dir'; c.appendChild(m); }
    m.textContent = i === cur ? (dir === 1 ? '\u25B2' : '\u25BC') : '';
  });
  const click = ci => () => {
    if (ci === cur) dir = -dir; else { cur = ci; dir = ci === 0 ? 1 : -1; }
    const f = kf[ci];
    rows.sort((a, b) => {
      const va = num(f(a)), vb = num(f(b));
      if (va == null || vb == null) return (va == null) - (vb == null);
      if (typeof va === 'string') return dir * (va < vb ? -1 : va > vb ? 1 : 0);
      return dir * (va - vb) || (a.who < b.who ? -1 : a.who > b.who ? 1 : 0);
    });
    U.perfTable('insiderPerf', rows, 'insider');
    mark();
  };
  cells.forEach((c, i) => { c.classList.add('sortable'); c.title = 'Sort by this column'; c.addEventListener('click', click(i)); });
  mark();
})();

/* Insider Overview: 5 insider rows visible at a time; the rest scroll within the table.
   Sizing counts only the insider head rows, so opening a row's transactions does not change
   the window height. The tbody is filled after this script runs, so the sizing also watches for rows. */
(function () {
  const tb = document.getElementById('insiderPerf'); if (!tb) return;
  const size = () => {
    const sc = tb.closest('.table-scroll'); if (!sc) return;
    const hs = tb.querySelectorAll('tr.io-head');
    const rs = hs.length ? hs : tb.querySelectorAll('tr'); if (!rs.length) return;
    const th = tb.closest('table') && tb.closest('table').querySelector('thead');
    let h = 3 + (th ? th.offsetHeight : 0);
    for (let i = 0; i < Math.min(5, rs.length); i++) h += rs[i].offsetHeight;
    sc.style.maxHeight = h + 'px';
    sc.style.overflowY = 'auto';
  };
  new MutationObserver(() => { if (tb.querySelectorAll('tr').length) size(); }).observe(tb, { childList: true });
  size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  window.addEventListener('load', size, { once: true });
})();

/* Insider Overview: clicking an insider's row opens his transactions right under it — buys first,
   then sells, each most recent first, with each trade's % change under the matching column group.
   Clicking the name link still goes to the insider's page (TDW experiment; review before generalizing). */
(function () {
  const tb = document.getElementById('insiderPerf'); if (!tb) return;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fd = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  const pc = v => v == null ? '<td><span class="na">Too new.</span></td>' : '<td>' + U.pctCell(v) + '</td>';
  const dash5 = '<td colspan="5"></td>';
  const tRow = t => {
    /* date only: the column group already says whether each row is a buy or a sell */
    const cell5 = k5 => t.kind === k5 ? '<td class="num"><span class="na">—</span></td>' + pc(t.r6m) + pc(t.r1y) + pc(t.r2y) + pc(t.r3y) : dash5;
    return '<tr class="io-d"><td class="io-d-date">' + fd(t.date) + '</td>' + cell5('buy') + cell5('sell') + '</tr>';
  };
  const enhance = () => {
    const heads = [...tb.querySelectorAll('tr:not(.io-d)')];
    if (!heads.length || heads[0].classList.contains('io-head')) return true;
    heads.forEach((h, i) => {
      h.classList.add('io-head');
      const mine = byKey[rows[i].key].filter(t => t.kind === 'buy' || t.kind === 'sell');
      const roleEl = h.querySelector('.name .role');
      if (roleEl) roleEl.insertAdjacentHTML('beforebegin', '<span class="io-ind" aria-hidden="true">▸</span>');
      else h.querySelector('.name').insertAdjacentHTML('beforeend', '<span class="io-ind" aria-hidden="true">▸</span>');
      h.title = 'Show this insider\'s transactions';
      h.addEventListener('click', e => {
        if (e.target.closest('a')) return;           /* the name link still goes to the insider's page */
        const open = h.classList.toggle('io-open');
        const ind = h.querySelector('.io-ind'); if (ind) ind.textContent = open ? '▾' : '▸';
        h.title = open ? 'Hide this insider\'s transactions' : 'Show this insider\'s transactions';
        if (!open) { let n = h.nextElementSibling; while (n && n.classList.contains('io-d')) { const x = n; n = n.nextElementSibling; x.remove(); } return; }
        const bs = mine.filter(t => t.kind === 'buy').sort((a, b) => b.date.localeCompare(a.date));
        const ss = mine.filter(t => t.kind === 'sell').sort((a, b) => b.date.localeCompare(a.date));
        const frag = document.createElement('tbody');
        frag.innerHTML = bs.map(tRow).join('') + ss.map(tRow).join('');
        let ref = h;
        [...frag.children].forEach(r => { ref.after(r); ref = r; });
      });
    });
    return true;
  };
  /* the tbody is filled after this script runs; enhance as soon as rows appear (idempotent) */
  new MutationObserver(enhance).observe(tb, { childList: true });
  enhance();
})();

/* Insider Transactions (under the price chart): 5 rows visible at a time; the rest scroll.
   Rows are rebuilt on every filter pick, so the sizing watches for any row changes; the delayed
   re-measure catches rows that finish wrapping a moment after the rebuild. */
(function () {
  const tb = document.getElementById('txTable'); if (!tb) return;
  const size = () => {
    const sc = tb.closest('.table-scroll'); if (!sc) return;
    const rs = tb.querySelectorAll('tr'); if (!rs.length) return;
    const th = tb.closest('table') && tb.closest('table').querySelector('thead');
    let h = 3 + (th ? th.offsetHeight : 0);
    for (let i = 0; i < Math.min(5, rs.length); i++) h += rs[i].offsetHeight;
    sc.style.maxHeight = h + 'px';
    sc.style.overflowY = 'auto';
  };
  new MutationObserver(() => { size(); setTimeout(size, 200); }).observe(tb, { childList: true });
  size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  window.addEventListener('load', size, { once: true });
})();

/* weakness table: weakness buys grouped by insider, with each insider's average % change over all of his trades */
(function () {
  const el = document.getElementById("weakCards"); if (!el) return;
  const keyOf = t => t.name_key.split(' ').slice(0, 2).join(' ');
  const order = rows.map(r => r.key);
  const weakBuys = buys.filter(t => t.buying_weakness).sort((a, b) => a.date < b.date ? 1 : -1);   /* most recent first */
  const groups = {};
  weakBuys.forEach(t => (groups[keyOf(t)] = groups[keyOf(t)] || []).push(t));
  if (!weakBuys.length) { el.innerHTML = '<div class="table-scroll"><div style="padding:16px 24px;color:var(--text-dim);font-size:14px">No valid weakness buys took place.</div></div>'; el.className = ''; return; }
  const kinds = k => D.TRADES.filter(t => keyOf(t) === k && (t.kind === 'buy' || t.kind === 'sell'));
  const kinds_buy = k => kinds(k).filter(t => t.kind === 'buy').length;
  const typeText = t => {
    const m = [], o = [];
    (t.weak_context || []).forEach(x => { const q = /^below (\d+)-DMA$/.exec(x); if (q) { const sm = t['sma' + q[1]]; m.push((sm && t.close ? Math.round((1 - t.close / sm) * 100) : ({ 50: '5', 100: '7', 200: '10' })[q[1]]) + '% below ' + q[1] + 'DMA'); } else if (/^RSI (\d+)/.test(x)) o.push('RSI at ' + /^RSI (\d+)/.exec(x)[1]); });
    const parts = [];
    if (m.length) parts.push(m.join(', '));
    parts.push(...o);
    if (t.vix != null && t.vix > 25) parts.push('VIX at ' + t.vix.toFixed(0));
    return parts.join(' · ');
  };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  const H = ['r6m', 'r1y', 'r2y', 'r3y'];
  const tn = v => v == null ? '<span class="na">Too new.</span>' : U.pctCell(v);
  let html = '<div class="table-scroll"><table class="weak-table"><thead><tr><th>Date</th><th>Price</th><th>Value</th><th>Measure</th><th>+6 mo</th><th>+1 yr</th><th>+2 yr</th><th>+3 yr</th></tr></thead><tbody>';
  const orderedKeys = Object.keys(groups).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  orderedKeys.forEach((k, gi) => {
    const list = groups[k], st = U.perfStats(list), latest = list[0];
    html += `<tr class="weak-head weak-open" data-wg="${gi}"><td colspan="4"><div class="weak-name">${latest.insider}</div><div class="weak-sub">${latest.role} · ${list.length} weakness ${list.length === 1 ? 'buy' : 'buys'} out of ${kinds_buy(k)} ${kinds_buy(k) === 1 ? 'buy' : 'buys'} in total · ${U.fmtCompact(list.reduce((a, b) => a + b.value, 0))} · Average % change of ${list.length === 1 ? 'this buy' : 'these buys'}:</div></td>` +
      H.map(h => `<td>${tn(st[h + '_avg'])}</td>`).join('') + '</tr>';
    list.forEach(t => {
      html += `<tr class="weak-d" data-wg="${gi}"><td>${fmtDate(t.date)}</td><td>${t.price != null ? U.fmtUSD(t.price) : '—'}</td><td>${U.fmtCompact(t.value)}</td><td><em>${typeText(t)}</em></td>` +
        H.map(h => `<td>${tn(t[h])}</td>`).join('') + '</tr>';
    });
  });
  el.innerHTML = html + '</tbody></table></div>';
  el.className = '';
  /* on load only each insider's summary row shows; clicking a row opens or closes that insider's individual buys */
  el.querySelectorAll('.weak-d').forEach(r => { r.style.display = 'none'; });
  el.querySelectorAll('.weak-head').forEach(h => {
    h.style.cursor = 'pointer';
    h.title = 'Show the individual buys';
    h.addEventListener('click', () => {
      const g = h.dataset.wg;
      const ds = el.querySelectorAll('.weak-d[data-wg="' + g + '"]');
      const show = ds.length && ds[0].style.display === 'none';
      ds.forEach(r => { r.style.display = show ? '' : 'none'; });
      h.title = show ? 'Hide the individual buys' : 'Show the individual buys';
    });
  });
})();

/* strength table: sells made well above the moving averages or with a high RSI, grouped by insider */
(function () {
  const el = document.getElementById("strengthCards"); if (!el) return;
  const keyOf = t => t.name_key.split(' ').slice(0, 2).join(' ');
  const order = rows.map(r => r.key);
  const sells_ = D.TRADES.filter(t => t.kind === 'sell'); const strongOf = t => { const c = []; if (t.rsi14 != null && t.rsi14 >= 65) c.push('RSI ' + Math.round(t.rsi14)); return c; };
  sells_.forEach(t => { t.strong_context = strongOf(t); });
  const weakBuys = sells_.filter(t => t.strong_context.length).sort((a, b) => a.date < b.date ? 1 : -1);   /* most recent first */
  const groups = {};
  weakBuys.forEach(t => (groups[keyOf(t)] = groups[keyOf(t)] || []).push(t));
  const kinds = k => D.TRADES.filter(t => keyOf(t) === k && (t.kind === 'buy' || t.kind === 'sell'));
  const kinds_buy = k => kinds(k).filter(t => t.kind === 'sell').length;
  const typeText = t => {
    const m = [], o = [];
    (t.strong_context || []).forEach(x => { const q = /^above (\d+)-DMA$/.exec(x); if (q) m.push('≥10% above ' + q[1] + 'DMA'); else if (/^RSI (\d+)/.test(x)) o.push('RSI at ' + /^RSI (\d+)/.exec(x)[1]); });
    const parts = [];
    if (m.length) parts.push(m.join(', '));
    parts.push(...o);
        return parts.join(' · ');
  };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  const H = ['r6m', 'r1y', 'r2y', 'r3y'];
  const tn = v => v == null ? '<span class="na">Too new.</span>' : U.pctCell(v);
  if (!weakBuys.length) { el.innerHTML = '<div class="table-scroll"><div style="padding:16px 24px;color:var(--text-dim);font-size:14px">No valid strength sells took place.</div></div>'; el.className = ''; return; }
  let html = '<div class="table-scroll"><table class="weak-table"><thead><tr><th>Date</th><th>Price</th><th>Value</th><th>Measure</th><th>+6 mo</th><th>+1 yr</th><th>+2 yr</th><th>+3 yr</th></tr></thead><tbody>';
  Object.keys(groups).sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((k, gi) => {
    const list = groups[k], st = U.perfStats(list), latest = list[0];
    html += `<tr class="weak-head weak-open" data-wg="${gi}"><td colspan="4"><div class="weak-name">${latest.insider}</div><div class="weak-sub">${latest.role} · ${list.length} strength ${list.length === 1 ? 'sell' : 'sells'} out of ${kinds_buy(k)} ${kinds_buy(k) === 1 ? 'sell' : 'sells'} in total · ${U.fmtCompact(list.reduce((a, b) => a + b.value, 0))} · Average % change of ${list.length === 1 ? 'this sell' : 'these sells'}:</div></td>` +
      H.map(h => `<td>${tn(st[h + '_avg'])}</td>`).join('') + '</tr>';
    list.forEach(t => {
      html += `<tr class="weak-d" data-wg="${gi}"><td>${fmtDate(t.date)}</td><td>${t.price != null ? U.fmtUSD(t.price) : '—'}</td><td>${U.fmtCompact(t.value)}</td><td><em>${typeText(t)}</em></td>` +
        H.map(h => `<td>${tn(t[h])}</td>`).join('') + '</tr>';
    });
  });
  el.innerHTML = html + '</tbody></table></div>';
  el.className = '';
  /* on load only each insider's summary row shows; clicking a row opens or closes that insider's individual sells */
  el.querySelectorAll('.weak-d').forEach(r => { r.style.display = 'none'; });
  el.querySelectorAll('.weak-head').forEach(h => {
    h.style.cursor = 'pointer';
    h.title = 'Show the individual sells';
    h.addEventListener('click', () => {
      const g = h.dataset.wg;
      const ds = el.querySelectorAll('.weak-d[data-wg="' + g + '"]');
      const show = ds.length && ds[0].style.display === 'none';
      ds.forEach(r => { r.style.display = show ? '' : 'none'; });
      h.title = show ? 'Hide the individual sells' : 'Show the individual sells';
    });
  });
})();

/* combined insider holdings: two views (shares, dollar value + price). Both are drawn once when the section
   first comes into view; the two buttons then switch which one is shown. */
lazy("groupHoldingsChart", () => U.holdingsChart("groupHoldingsChart", D.TRADES.filter(t => !(D.GROUP_EXCLUDE || []).includes(t.name_key)), { aggregate: true, from: D.GROUP_FROM || "2022-06-14", split: document.querySelector("#groupValueChart") ? "groupValueChart" : null }));
const tog = document.getElementById("holdingsToggle"); if (tog) tog.addEventListener("click", e => {
  const b = e.target.closest("[data-hv]"); if (!b) return;
  const hv = b.dataset.hv, box = document.getElementById("holdingsToggle").parentNode.querySelector(".chart-box");
  document.getElementById("holdingsToggle").querySelectorAll("[data-hv]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b ? "true" : "false"); });
  window.__fadeSwap(Array.from(box.querySelectorAll("canvas")), function () {
    box.querySelectorAll("[data-hv]").forEach(p => { p.hidden = p.dataset.hv !== hv; });
    const ch = Chart.getChart(box.querySelector("[data-hv]:not([hidden]) canvas")); if (ch) ch.resize();
  });
});
lazy("inflectionChart", () => U.holdingsChart("inflectionChart", D.TRADES.filter(t => !(D.GROUP_EXCLUDE || []).includes(t.name_key)), { aggregate: true, noPrice: true, inflections: true, from: D.GROUP_FROM || "2022-06-14" }));

lazy("groupCashoutChart", () => U.cashoutChart(D.TRADES.filter(t => !(D.GROUP_EXCLUDE || []).includes(t.name_key)), { group: true }));

/* upvote micro-interaction */
document.querySelectorAll('.upvote').forEach(btn => btn.addEventListener('click', () => {
  const n = btn.querySelector('span');
  const voted = btn.classList.toggle('voted');
  n.textContent = (+n.textContent) + (voted ? 1 : -1);
}));

/* ---- cluster buys and cluster sells ---- */
(function () {
  const buyEl = document.querySelector('#clusterBuys'), sellEl = document.querySelector('#clusterSells');
  if (!buyEl || !sellEl) return;
  const clSec = buyEl.closest('section');
  const DAY = 864e5;
  const key = t => t.name_key.split(' ').slice(0, 2).join(' ');
  const csuite = r => { r = r || ''; return /\b(chief|CEO|CFO|COO|CLO|CTO|CIO)\b/i.test(r) || /\bpresident\b/i.test(r.replace(/vice\s+president/ig, '')); };
  const nm = t => t.insider ? t.insider : key(t);
  const all = D.TRADES.slice().sort((a, b) => a.date.localeCompare(b.date));
  const period = all[0].date + ' to ' + all[all.length - 1].date;
  function detect(kind, days, minN, strongN) {
    const lastD = D.PRICE[D.PRICE.length - 1].date, cd = new Date(lastD + 'T00:00:00Z'); cd.setUTCFullYear(cd.getUTCFullYear() - 5);
    const from5 = cd.toISOString().slice(0, 10);
    const tr = all.filter(t => t.kind === kind && t.date >= from5);
    const dates = Array.from(new Set(tr.map(t => t.date)));
    /* A cluster spans at most `days` days (6 weeks). Scanning forward in date order, the first qualifying window
       becomes a cluster; the next cluster can only start from trades dated after that cluster's last trade, so
       a long run of trades is split into consecutive clusters of at most 6 weeks each. */
    const eps = [];
    let prevEnd = '';
    dates.forEach(s => {
      if (s <= prevEnd) return;
      const end = new Date(Date.parse(s) + days * DAY).toISOString().slice(0, 10);
      const w = tr.filter(t => t.date >= s && t.date <= end);
      const who = new Set(w.map(key));
      if (who.size >= minN) {
        const e = w[w.length - 1].date;
        eps.push({ s, e, set: new Set(w), strong: who.size >= strongN && w.some(t => csuite(t.role)) });
        prevEnd = e;
      }
    });
    return eps.map(ep => {
      const rows = Array.from(ep.set);
      const people = {};
      rows.forEach(t => { const k = key(t); const p = people[k] = people[k] || { role: t.role, n: 0, sh: 0, val: 0 }; p.n++; p.sh += t.shares || 0; p.val += t.value || 0; p.name = t.insider || k; });
      return { rows, s: ep.s, e: ep.e, strong: ep.strong, people: Object.values(people).sort((a, b) => b.val - a.val), trades: rows.length, shares: rows.reduce((a, t) => a + (t.shares || 0), 0), value: rows.reduce((a, t) => a + (t.value || 0), 0) };
    });
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fd = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  const fm = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10));
  const fw = c => c.e === c.s ? fd(c.s) : (c.s.slice(0, 4) === c.e.slice(0, 4) ? fm(c.s) + ' - ' + fd(c.e) : fd(c.s) + ' - ' + fd(c.e));
  function render(el, label, eps, rule) {
    if (!eps.length) { el.innerHTML = ''; return; }   /* no clusters of this kind in the last 5 years: show nothing */
    const cap = '<div class="cluster-cap" style="font-family:var(--mono);font-size:11px;font-weight:600;letter-spacing:.55px;text-transform:uppercase;color:var(--text-dim);padding:12px 24px 10px;border-bottom:1px solid var(--border)">Cluster ' + label + '</div>';
    el.style.marginTop = (el === buyEl ? '32px' : '16px');
    const H = ['r6m', 'r1y', 'r2y', 'r3y'];
    const pc = (st, h) => st[h + '_n'] ? U.pctCell(st[h + '_avg']) : '<span class="too-new">' + (st.nd === st.n ? '—' : 'Too new.') + '</span>';
    el.innerHTML = cap + '<table><thead><tr><th>Transaction dates</th><th>Type</th><th style="text-align:left">Participants</th><th class="num">Trades</th><th class="num">Avg price</th><th class="num">Total value</th><th class="num">+6 mo</th><th class="num">+1 yr</th><th class="num">+2 yr</th><th class="num">+3 yr</th></tr></thead><tbody>' +
      eps.slice().reverse().map(c => { const st = U.perfStats(c.rows); return '<tr><td class="name" style="white-space:nowrap;">' + fw(c) + '</td>' +
        '<td><span class="pill ' + (label === 'buys' ? 'buy' : 'sell') + '">' + ((c.strong ? 'Strong cluster ' : 'Cluster ') + (label === 'buys' ? 'buy' : 'sell')) + '</span></td>' +
        '<td style="white-space:normal;text-align:left;min-width:120px">' + '<span style="text-decoration:underline">' + c.people.length + ' executives</span><br>' +
        c.people.map(p => '<span style="color:var(--text-dim)">' + p.name + '</span>').join('<br>') + '</td>' +
        '<td class="num">' + c.trades + '</td><td class="num">$' + (c.value / c.shares).toFixed(2) + '</td><td class="num">' + U.fmtCompact(c.value) + '</td>' +
        H.map(h => '<td class="num">' + pc(st, h) + '</td>').join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  render(buyEl, 'buys', detect('buy', 42, 3, 4), 'Threshold: 3 or more executives buying within 6 weeks.');
  render(sellEl, 'sells', detect('sell', 42, 3, 4), 'Threshold: 3 or more executives selling within 6 weeks.');

  /* cluster tables: 3 cluster rows visible at a time; the rest scroll within the table,
     like the Insider Overview sizing above */
  [buyEl, sellEl].forEach(el => {
    const tb = el.querySelector('tbody'); if (!tb) return;
    const size = () => {
      const rs = tb.querySelectorAll('tr'); if (!rs.length) return;
      const thead = el.querySelector('thead'), cap = el.querySelector('.cluster-cap');
      let h = 3 + (thead ? thead.offsetHeight : 0) + (cap ? cap.offsetHeight : 0);
      for (let i = 0; i < Math.min(3, rs.length); i++) h += rs[i].offsetHeight;
      el.style.maxHeight = h + 'px';
      el.style.overflowY = 'auto';
    };
    size();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    window.addEventListener('load', size, { once: true });
  });

  /* collapsible sections: every section can be opened or closed by clicking its heading.
     On load everything starts expanded (user's call 2026-12-19); he folds sections away as he likes.
     Charts drawn while a section is closed resize when it reopens. */
  (function () {
    const setup = () => {
      document.querySelectorAll('section').forEach(sec => {
        const h2 = sec.querySelector('.sec-head h2'); if (!h2) return;
        if (!h2.querySelector('.coll-ind')) {
          /* (re)append the indicator — the cluster-title rewrite below can wipe it out */
          const ind = document.createElement('span');
          ind.className = 'coll-ind';
          ind.textContent = sec.classList.contains('is-collapsed') ? '\u25B8' : '\u25BE';
          h2.appendChild(ind);
        }
        if (sec.dataset.collapseDone) return;
        sec.dataset.collapseDone = '1';
        sec.classList.add('can-collapse');
        if (h2.querySelector('.dist-pick')) sec.classList.add('arrow-only-head');
        const head = sec.querySelector('.sec-head');
        head.title = 'Hide this section';
        head.addEventListener('click', e => {
          if (e.target.closest('button, a, input, select, textarea')) return;   /* buttons inside a heading (horizon/kind pickers, upvotes) must not toggle the section */
          if (h2.querySelector('.dist-pick') && !e.target.closest('.coll-ind')) return;   /* headings holding pickers: only the arrow toggles (user 2026-12-19) */
          const nowOpen = !sec.classList.toggle('is-collapsed');
          const ind = h2.querySelector('.coll-ind'); if (ind) ind.textContent = nowOpen ? '\u25BE' : '\u25B8';
          head.title = nowOpen ? 'Hide this section' : 'Show this section';
          /* give the lazy chart loader a tick; then resize any charts drawn while hidden */
          setTimeout(() => sec.querySelectorAll('canvas').forEach(cv => { const ch = Chart.getChart(cv); if (ch) ch.resize(); }), 80);
        });
      });
    };
    setup();
    /* the Source section is inserted by page-source-company.js after this script runs; the observer also re-adds a wiped indicator */
    new MutationObserver(setup).observe(document.body, { childList: true, subtree: true });
  })();

  /* ---- chart above the tables: price, individual buys and sells, circles around clusters ---- */
  (function () {
    const cb = detect('buy', 42, 3, 4), cs = detect('sell', 42, 3, 4);
    /* the section heading and its explanatory text name only the kinds that occur; absent kinds have no subsection */
    (function () {
      const h = clSec.querySelector('h2'), hint = clSec.querySelector('.sec-head .hint');
      if (!h || !hint) return;
      /* keep the collapse indicator when the title is rewritten to name only the kind that occurs */
      const setTitle = txt => { const ind = h.querySelector('.coll-ind'); h.textContent = txt; if (ind) h.appendChild(ind); };
      if (cb.length && cs.length) return;                    /* both kinds: leave the full "Cluster Buys and Sells" text */
      if (cs.length && !cb.length) { setTitle('Cluster Sells'); hint.innerHTML = 'A <em>cluster sell</em> consists of 3 or more executives selling within the same 6 week period. A <em>strong cluster sell</em> consists of 4 or more executives selling within the same 6 week period, including at least one C-suite officer (such as the CEO or CFO). Cluster sells are circled in red and strong cluster sells are circled in bold red, when present.'; }
      if (cb.length && !cs.length) { setTitle('Cluster Buys'); hint.innerHTML = 'A <em>cluster buy</em> consists of 3 or more executives buying within the same 6 week period. A <em>strong cluster buy</em> consists of 4 or more executives buying within the same 6 week period, including at least one C-suite officer (such as the CEO or CFO). Cluster buys are circled in blue and strong cluster buys are circled in bold blue, when present.'; }
      if (!cb.length && !cs.length) clSec.style.display = 'none';
    })();
    window.__clusters = { cb, cs }; { const sc = window.Chart && Chart.getChart('sellChart'); if (sc) sc.update('none'); } if (window.__annotateTx) window.__annotateTx(); { const tc = window.Chart && Chart.getChart('txChart'); if (tc) tc.update('none'); }
    if (!(cb.length + cs.length) || !window.Chart) return;
    const from = D.CHART_FROM || '2022-01-01';
    const P = D.PRICE.filter(p => p.date >= from);
    const trades = all.filter(t => (t.kind === 'buy' || t.kind === 'sell') && t.date >= from);
    const set = new Set(P.map(p => p.date)); trades.forEach(t => set.add(t.date));
    const labels = Array.from(set).sort(), idx = {}; labels.forEach((d, i) => idx[d] = i);
    const cl = {}; P.forEach(p => cl[p.date] = p.close);
    let last = null; const line = labels.map(d => { if (cl[d] != null) last = cl[d]; return last; });
    const mk = kind => { const a = labels.map(() => null); trades.filter(t => t.kind === kind).forEach(t => { a[idx[t.date]] = line[idx[t.date]]; }); return a; };
    const tip = (color, up) => { const c = document.createElement('canvas'); c.width = 28; c.height = 28; const x = c.getContext('2d'), h = 11, w = 6.5; x.beginPath();
      if (up) { x.moveTo(14, 14); x.lineTo(14 - w, 14 + h); x.lineTo(14 + w, 14 + h); } else { x.moveTo(14, 14); x.lineTo(14 - w, 14 - h); x.lineTo(14 + w, 14 - h); }
      x.closePath(); x.fillStyle = color; x.fill(); x.lineWidth = 1; x.strokeStyle = '#FFFFFF'; x.stroke(); return c; };
    const bArr = mk('buy'), sArr = mk('sell');
    const box = document.createElement('div'); box.className = 'chart-box';
    box.innerHTML = '<div class="legend"><span><i style="background:#111315"></i>' + (D.TICKER || 'TDW') + ' close</span>' +
      '<span><b style="color:#1D4ED8;font-size:10px">▲</b>buy</span><span><b style="color:#DC2626;font-size:10px">▼</b>sell</span>' +
      (cb.length ? '<span><i style="background:none;border:2px solid #1D4ED8;border-radius:50%;width:14px;height:10px"></i>cluster buys</span>' +
      '<span><i style="background:none;border:3.5px solid #1D4ED8;border-radius:50%;width:14px;height:10px"></i>strong cluster buys</span>' : '') +
      (cs.length ? '<span><i style="background:none;border:2px solid #DC2626;border-radius:50%;width:14px;height:10px"></i>cluster sells</span>' +
      '<span><i style="background:none;border:3.5px solid #DC2626;border-radius:50%;width:14px;height:10px"></i>strong cluster sells</span>' : '') + '</div><canvas id="clusterChart" height="330"></canvas>';
    const head = clSec.querySelector('.sec-head'); head.after(box); box.style.marginBottom = '0';
    const circles = {
      id: 'clusterCircles',
      afterDatasetsDraw(ch) {
        const x = ch.scales.x, y = ch.scales.y, c = ch.ctx;
        const draw = (list, color) => list.forEach(k => {
          const L = ch.data.labels, ln = ch.data.datasets[0].data; let i0 = L.findIndex(d => d >= k.s), i1 = -1; for (let i = L.length - 1; i >= 0; i--) if (L[i] <= k.e) { i1 = i; break; }
          if (i0 < 0 || i1 < i0) return;
          let lo = Infinity, hi = -Infinity; for (let i = i0; i <= i1; i++) { if (ln[i] != null) { lo = Math.min(lo, ln[i]); hi = Math.max(hi, ln[i]); } }
          const xa = x.getPixelForValue(i0), xb = x.getPixelForValue(i1), ya = y.getPixelForValue(hi), yb = y.getPixelForValue(lo);
          const rx = Math.max((xb - xa) / 2 + 16, 18), ry = Math.max((yb - ya) / 2 + 20, 20);
          c.save(); c.beginPath(); c.ellipse((xa + xb) / 2, (ya + yb) / 2, rx, ry, 0, 0, Math.PI * 2);
          c.lineWidth = k.strong ? 3.5 : 2; c.strokeStyle = color; c.stroke(); c.restore();
        });
        draw(cb, '#1D4ED8'); draw(cs, '#DC2626');
      }
    };
    lazy('clusterChart', () => new Chart(document.getElementById('clusterChart'), {
      type: 'line',
      data: { labels, datasets: [
        { label: 'close', data: line, borderColor: '#111315', borderWidth: 2.2, pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: true },
        { label: 'buy', data: bArr, pointRadius: bArr.map(v => v != null ? 6 : 0), pointStyle: tip('#1D4ED8', true), showLine: false },
        { label: 'sell', data: sArr, pointRadius: sArr.map(v => v != null ? 6 : 0), pointStyle: tip('#DC2626', false), showLine: false },
      ] },
      options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1, titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: 'Source Code Pro', size: 11 },
          filter: i => i.parsed.y != null, callbacks: { label: c => c.dataset.label + '  $' + c.parsed.y.toFixed(2) } } },
        scales: { x: { type: 'category', ticks: { color: '#4B525A', maxTicksLimit: 9, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y: { ticks: { color: '#4B525A', font: { family: 'Source Code Pro', size: 10 }, callback: v => '$' + v }, grid: { color: 'rgba(212,212,204,0.55)' } } },
        layout: { padding: { bottom: 6, top: 14 } } },
      plugins: [circles]
    }));
  })();
})();
/* Net Acquisition vs. Disposal by period, with a Monthly / Quarterly / Yearly picker (user 2026-12-21).
   Bars are share counts: awards and exercises often carry a $0 filed value, so shares are the only
   uniform measure. Buys and grants/exercises stack above zero; sales and gifts/transfers-out stack
   below it. The dashed line is the period-end close on the right axis. The share axis is always
   symmetrical about zero. */
lazy("netAcqChart", () => {
  const cv = document.getElementById("netAcqChart");
  if (!cv || !cv.getContext) return;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const KEY = [d => d.slice(0, 7),
               d => d.slice(0, 4) + "-Q" + (1 + (((+d.slice(5, 7) - 1) / 3) | 0)),
               d => d.slice(0, 4)];
  const LBL = [k => MON[+k.slice(5, 7) - 1] + " " + k.slice(0, 4),
               k => "Q" + k.slice(6) + " " + k.slice(0, 4),
               k => k];
  const NEXT = [k => { let y = +k.slice(0, 4), m = +k.slice(5, 7); if (++m === 13) { m = 1; y++; } return y + "-" + ("0" + m).slice(-2); },
                k => { let y = +k.slice(0, 4), q = +k.slice(6); if (++q === 5) { q = 1; y++; } return y + "-Q" + q; },
                k => String(+k + 1)];
  const SPAN = [k => [k + "-01", new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).toISOString().slice(0, 10)],
                k => { const y = +k.slice(0, 4), q = +k.slice(6); return [y + "-" + ("0" + (q * 3 - 2)).slice(-2) + "-01", new Date(Date.UTC(y, q * 3, 0)).toISOString().slice(0, 10)]; },
                k => [k + "-01-01", k + "-12-31"]];
  const fmt = v => { const a = Math.abs(v); return (v < 0 ? "-" : "") + (a >= 1e6 ? (a / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : a >= 1e3 ? Math.round(a / 1e3) + "K" : String(Math.round(a))); };
  const ticker = () => D.TICKER || "TDW";
  let chart = null;

  const build = mode => {
    const agg = new Map();
    D.TRADES.forEach(t => {
      const k = KEY[mode](t.date);
      if (!agg.has(k)) agg.set(k, { b: 0, g: 0, s: 0, x: 0 });
      const r = agg.get(k), n = Math.abs(t.shares || 0);
      if (t.kind === "buy") r.b += n;
      else if (t.kind === "sell") r.s += n;
      else if (t.kind === "award" || t.kind === "option-exercise") r.g += n;
      else if (t.kind === "gift" || t.kind === "other") r.x += n;
    });
    const keys = [...agg.keys()].sort();
    const expand = [];
    for (let k = keys[0], last = keys[keys.length - 1]; k <= last; k = NEXT[mode](k)) expand.push(k);
    const at = k => agg.get(k) || { b: 0, g: 0, s: 0, x: 0 };
    const labels = expand.map(LBL[mode]);
    /* symmetrical share axis about zero: the bound covers the tallest stacked acquisition and the deepest disposal */
    let bound = 1;
    expand.forEach(k => { const r = at(k); bound = Math.max(bound, r.b + r.g, r.s + r.x); });
    bound = Math.ceil(bound / 250e3) * 250e3;
    let step;
    if (bound >= 5e6) { const x = bound / 3, m = Math.pow(10, Math.floor(Math.log10(x))), r = x / m; step = m * (r < 1.5 ? 1 : r < 3.5 ? 2.5 : r < 7.5 ? 5 : 10); bound = Math.ceil(bound / step) * step; }
    else step = bound >= 1e6 ? 500e3 : 250e3;
    cv.height = 360;
    if (chart) chart.destroy();
    chart = new Chart(cv, {
      type: "bar",
      data: { labels, datasets: [
        { label: "Open-Market Buys", data: expand.map(k => at(k).b), backgroundColor: "#1D4ED8", stack: "q", barPercentage: .82, categoryPercentage: .92 },
        { label: "Grants & Option Exercises", data: expand.map(k => at(k).g), backgroundColor: "#B9C7DC", stack: "q", barPercentage: .82, categoryPercentage: .92 },
        { label: "Sales", data: expand.map(k => -at(k).s), backgroundColor: "#DC2626", stack: "q", barPercentage: .82, categoryPercentage: .92 },
        { label: "Gifts & Transfers Out", data: expand.map(k => -at(k).x), backgroundColor: "#F2D5D9", stack: "q", barPercentage: .82, categoryPercentage: .92 },
        { label: ticker() + " Close", type: "line", data: expand.map(k => { const sp = SPAN[mode](k); let v = null; (D.PRICE || []).forEach(p => { if (p.date >= sp[0] && p.date <= sp[1]) v = p.close; }); return v; }),
          borderColor: "#15803D", borderWidth: 3, borderDash: [5, 4], pointRadius: 0, fill: false, yAxisID: "y1", order: -1 },   /* green price line (user 2026-12-22); drawn after the bars so it overlaps them */
      ] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: "index", intersect: false, axis: "x" },
        plugins: { legend: { display: false }, tooltip: { mode: "index", intersect: false,
          callbacks: {
            title: i => labels[i[0].dataIndex],
            label: c => " " + (c.dataset.type === "line" ? c.dataset.label + ": $" + c.parsed.y.toFixed(2) : c.dataset.label + ": " + fmt(Math.abs(c.parsed.y)) + " Shares"),
            footer: i => { const r = at(expand[i[0].dataIndex]), n = r.b + r.g - r.s - r.x; return "Net: " + (n >= 0 ? "+" : "-") + fmt(Math.abs(n)) + " Shares"; },
          } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: "#4B525A", font: { family: "Source Code Pro", size: 10 }, autoSkip: true, autoSkipPadding: 30, maxRotation: 0 } },
          y: { min: -bound, max: bound, afterBuildTicks: ax => { ax.ticks = []; for (let v = -bound; v <= bound; v += step) ax.ticks.push({ value: v }); }, grid: { color: c => c.tick && c.tick.value === 0 ? "#6B7280" : "rgba(212,212,204,0.55)" }, ticks: { color: "#4B525A", font: { family: "Source Code Pro", size: 10 }, callback: v => fmt(v) } },
          y1: { position: "right", grid: { drawOnChartArea: false }, ticks: { color: "#4B525A", font: { family: "Source Code Pro", size: 10 }, callback: v => "$" + v } },
        },
        layout: { padding: { bottom: 6 } },
      },
    });
    chart.$netacq = { at, expand };   /* handy for probes */
  };

  /* period picker under the chart, same look as the 1/3/5-year buttons */
  const bar = document.createElement("div");
  bar.className = "range-bar"; bar.dataset.for = "netAcqChart";
  bar.innerHTML = ["Monthly", "Quarterly", "Yearly"].map((n, i) => '<button class="fbtn' + (i === 1 ? " on" : "") + '" data-mode="' + i + '" data-testid="button-netacq-' + n.toLowerCase() + '">' + n + "</button>").join("");
  (cv.closest(".pane") || cv).insertAdjacentElement("afterend", bar);
  bar.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    bar.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    build(+b.dataset.mode);
  });
  build(1);
});

}, 0);
