/* panels removed from the page; missing KPI ids resolve to a detached element */
(function(){const g=document.getElementById.bind(document);document.getElementById=id=>g(id)||document.createElement("span");})();

const D = window.TDW, U = window.TDWUI;
const B = document.body.dataset;
const key2 = t => t.name_key.split(' ').slice(0, 2).join(' ');
const mine = D.TRADES.filter(t => key2(t) === B.key);
const myBuys = mine.filter(t => t.kind === 'buy'), mySells = mine.filter(t => t.kind === 'sell');

const lazy = (id, fn) => {
  const el = document.querySelector('#' + id);
  if (!el || !('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '400px 0px' });
  io.observe(el);
};
/* chart */
window.__CHART_FROM = D.CHART_FROM || "2022-01-01";
lazy("priceChart", () => U.priceChart("priceChart", { rollingLevels: true, markers: myBuys.concat(mySells).map(t => ({ date: t.date, kind: t.kind, shares: t.shares, price: t.price != null ? t.price : t.close })) }));

U.txChart('txChart', mine);
/* performance table */
U.cohortTable('execPerf', myBuys, mySells);

/* transactions — market moves first */
const ordered = mine.slice().sort((a, b) => {
  const mA = (a.kind === 'buy' || a.kind === 'sell') ? 0 : 1;
  const mB = (b.kind === 'buy' || b.kind === 'sell') ? 0 : 1;
  return mA - mB || b.date.localeCompare(a.date);
});
const mkTx = f => {
  const all = mine.slice().sort((a, b) => b.date.localeCompare(a.date));
  const list = f === 'disc' ? all.filter(t => t.kind === 'buy' || t.kind === 'sell') : f === 'buy' ? all.filter(t => t.kind === 'buy') : f === 'sell' ? all.filter(t => t.kind === 'sell') : f === 'other' ? all.filter(t => t.kind !== 'buy' && t.kind !== 'sell') : all;
  U.tradesTable('txTable', list, { names: false, dollars: true, stack: true });
};
mkTx('disc');
document.getElementById('txFilters').addEventListener('click', e => {
  const b = e.target.closest('.fbtn'); if (!b) return;
  document.getElementById('txFilters').querySelectorAll('.fbtn').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); mkTx(b.dataset.f);
});

/* Transactions Record: 5 rows visible at a time; the rest scroll.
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

/* upvotes */
document.querySelectorAll('.upvote').forEach(btn => btn.addEventListener('click', () => {
  const n = btn.querySelector('span');
  const voted = btn.classList.toggle('voted');
  n.textContent = (+n.textContent) + (voted ? 1 : -1);
}));

/* holdings vs price */
lazy("holdingsChart", () => U.holdingsChart("holdingsChart", mine, B.until ? { split: "holdingsValueChart", until: B.until } : { split: "holdingsValueChart" }));

/* each chart is built when it is within about one screen of the viewport */

/* return after each trade: one bar per trade, sorted low to high, average marked. Four charts: buys +1y, buys +3y, sells +1y, sells +3y */
(function () {
  let anchor = document.getElementById('execPerf').closest('section');
  const fmt = v => (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  const make = (id, trades, kind, key, hz) => {
    const list = trades.filter(t => t[key] != null).map(t => ({ v: t[key] * 100, who: t.insider, date: t.date }))
      .sort((p, q) => p.v - q.v);
    if (list.length < 1) return;
    const sec = document.createElement('section');
    sec.innerHTML = `<div class="sec-head"><h2>How did the price move ${hz === '1-year' ? '1 year' : '3 years'} after each ${B.short} ${kind}?</h2>
      <span class="hint">${hz} % change after each ${kind}, sorted low to high. ${list.length} ${kind}${list.length === 1 ? "" : "s"} old enough to measure.</span>
      <button class="upvote" data-testid="button-upvote-${id}" aria-label="upvote ${id}">▲ <span>0</span></button></div>
      <div class="chart-box"><div class="legend plain"><span><i style="background:#1D4ED8"></i>Price rose</span><span><i style="background:#DC2626"></i>Price fell</span><span><i style="background:#111315"></i>Average</span></div>
      <canvas id="${id}" height="260"></canvas></div>`;
    anchor.parentNode.insertBefore(sec, anchor.nextSibling); anchor = sec;
    if (list.length < 1) { sec.querySelector('.chart-box').remove(); sec.querySelector('.hint').textContent = `0 ${kind}s old enough to measure.`; sec.querySelector('.upvote').remove(); return; }
    const vals = list.map(d => d.v), mean = vals.reduce((x, y) => x + y, 0) / vals.length;
    const meanLine = { id: 'meanLine', afterDatasetsDraw(c) {
      const { ctx, chartArea: a, scales: { y } } = c, py = y.getPixelForValue(mean);
      ctx.save(); ctx.strokeStyle = '#111315'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
      ctx.fillStyle = '#111315'; ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.textAlign = 'left';
      const lab = 'Average ' + fmt(mean), w = ctx.measureText(lab).width; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(a.left + 4, py - 22, w + 10, 18); ctx.fillStyle = '#111315'; ctx.fillText(lab, a.left + 9, py - 8); ctx.restore(); } };
    lazy(id, () => new Chart(document.getElementById(id), {
      type: 'bar',
      data: { labels: list.map((d, i) => i + 1), datasets: [{ data: vals, backgroundColor: vals.map(v => v >= 0 ? '#1D4ED8' : '#DC2626'), borderWidth: 0, barThickness: 6, categoryPercentage: 1, barPercentage: 1 }] },
      options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false, axis: 'x' },
        plugins: { legend: { display: false }, tooltip: { callbacks: { title: i => list[i[0].dataIndex].who + ' · ' + list[i[0].dataIndex].date, label: c => hz + ' later: ' + fmt(c.parsed.y) } } },
        scales: { x: { ticks: { display: false }, grid: { display: false } },
                  y: { ticks: { callback: v => (v > 0 ? '+' : '') + v.toFixed(0) + '%' }, grid: { color: c => Math.abs(c.tick.value) < 1e-9 ? '#9AA0A6' : 'rgba(0,0,0,.06)' } } } },
      plugins: [meanLine] }));
  };
  make('distBuy1y', myBuys, 'buy', 'r1y', '1-year');
  make('distBuy3y', myBuys, 'buy', 'r3y', '3-year');
  make('distSell1y', mySells, 'sell', 'r1y', '1-year');
  make('distSell3y', mySells, 'sell', 'r3y', '3-year');
})();

/* inflections: same detection as the company page, applied to Robotti's own holdings */
lazy('inflectionChart', () => U.holdingsChart('inflectionChart', mine, { aggregate: true, noPrice: true, inflections: true }));

/* weakness table: weakness buys grouped by insider, with each insider's average % change over all of his trades */
(function () {
  const el = document.getElementById("weakCards"); if (!el) return;
  const keyOf = t => t.name_key.split(' ').slice(0, 2).join(' ');
  const order = [];
  const weakBuys = myBuys.filter(t => t.buying_weakness).sort((a, b) => a.date < b.date ? 1 : -1);   /* most recent first */
  const groups = {};
  weakBuys.forEach(t => (groups[keyOf(t)] = groups[keyOf(t)] || []).push(t));
  const kinds = k => mine.filter(t => keyOf(t) === k && (t.kind === 'buy' || t.kind === 'sell'));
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
  if (!weakBuys.length) { el.innerHTML = '<div class="table-scroll"><div style="padding:16px 24px;color:var(--text-dim);font-size:14px">No valid weakness buys took place.</div></div>'; el.className = ''; return; }
  let html = '<div class="table-scroll"><table class="weak-table"><thead><tr><th>Date</th><th>Price</th><th>Value</th><th>Measure</th><th>+6 mo</th><th>+1 yr</th><th>+2 yr</th><th>+3 yr</th></tr></thead><tbody>';
  Object.keys(groups).sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((k, gi) => {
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
  const order = [];
  const sells_ = mySells; const strongOf = t => { const c = []; if (t.rsi14 != null && t.rsi14 >= 65) c.push('RSI ' + Math.round(t.rsi14)); return c; };
  sells_.forEach(t => { t.strong_context = strongOf(t); });
  const weakBuys = sells_.filter(t => t.strong_context.length).sort((a, b) => a.date < b.date ? 1 : -1);   /* most recent first */
  const groups = {};
  weakBuys.forEach(t => (groups[keyOf(t)] = groups[keyOf(t)] || []).push(t));
  const kinds = k => mine.filter(t => keyOf(t) === k && (t.kind === 'buy' || t.kind === 'sell'));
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



/* compensation (pages whose table body is #compTable and whose company bundle holds D.COMP[data-key]) */
(function () {
  const compEl = document.getElementById('compTable');
  if (!compEl || !D.COMP || !D.COMP[B.key]) return;
  const cell = v => v ? U.fmtUSD(v, 0) : '<span class="na">—</span>';
  const cols = D.COMP_COLS || ['salary', 'stock_awards', 'option_awards', 'other', 'total'];
  compEl.innerHTML = D.COMP[B.key].map(c => `<tr><td class="num">${c.year}</td>` + cols.map(k => `<td class="num"${k === 'total' ? ' style="font-weight:650"' : ''}>${cell(c[k])}</td>`).join('') + '</tr>').join('');
})();

/* collapsible sections: every section can be opened or closed by clicking its heading.
   On load everything starts expanded (user's call 2026-12-19); he folds sections away as he likes.
   The observer also picks up the distribution-chart sections this script inserts after execPerf,
   and any section page-source.js adds. */
(function () {
  const setup = () => {
    document.querySelectorAll('section').forEach(sec => {
      const h2 = sec.querySelector('.sec-head h2'); if (!h2) return;
      if (!h2.querySelector('.coll-ind')) {
        const ind = document.createElement('span');
        ind.className = 'coll-ind';
        ind.textContent = sec.classList.contains('is-collapsed') ? '\u25B8' : '\u25BE';
        h2.appendChild(ind);
      }
      if (sec.dataset.collapseDone) return;
      sec.dataset.collapseDone = '1';
      sec.classList.add('can-collapse');
      const head = sec.querySelector('.sec-head');
      head.title = 'Hide this section';
      head.addEventListener('click', e => {
        if (e.target.closest('.upvote') || e.target.closest('.info-i')) return;
        const nowOpen = !sec.classList.toggle('is-collapsed');
        const ind = h2.querySelector('.coll-ind'); if (ind) ind.textContent = nowOpen ? '\u25BE' : '\u25B8';
        head.title = nowOpen ? 'Hide this section' : 'Show this section';
        setTimeout(() => sec.querySelectorAll('canvas').forEach(cv => { const ch = Chart.getChart(cv); if (ch) ch.resize(); }), 80);
      });
    });
  };
  setup();
  new MutationObserver(setup).observe(document.body, { childList: true, subtree: true });
})();
