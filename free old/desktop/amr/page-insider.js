/* panels removed from the page; missing KPI ids resolve to a detached element */
(function(){const g=document.getElementById.bind(document);document.getElementById=id=>g(id)||document.createElement("span");})();
/* ============================================================================
   page-insider.js — shared renderer for the generic TDW insider pages.
   Each page sets <body data-key="HUDSON DANIEL" data-name="..." data-until="...">.
   data-key   : first two words of the Form 4 name_key (merges name variants)
   data-until : optional — last filing date of an insider who no longer files;
                the holdings line stops there and the value KPI uses that week's close.
   All figures are computed here from data/bundle.js (window.TDW).
   ========================================================================== */
const D = window.TDW, U = window.TDWUI;
const B = document.body.dataset;
const key2 = t => t.name_key.split(' ').slice(0, 2).join(' ');
const mine = D.TRADES.filter(t => key2(t) === B.key);
const myBuys = mine.filter(t => t.kind === 'buy'), mySells = mine.filter(t => t.kind === 'sell');
const buyStats = U.perfStats(myBuys), sellStats = U.perfStats(mySells);

/* latest reported holding (a same-day 0 row from another share class never wins) */
const filed = mine.filter(t => t.owned_after != null).sort((a, b) => a.date.localeCompare(b.date));
const lastDate = filed[filed.length - 1].date;
const sameDay = filed.filter(t => t.date === lastDate && t.owned_after > 0);
const lastOwn = (sameDay.length ? sameDay[sameDay.length - 1] : filed[filed.length - 1]).owned_after;

/* weekly close on or before a date */
const closeOn = d => { let c = null; D.PRICE.forEach(p => { if (p.date <= d) c = p.close; }); return c; };
const sum = (arr, f) => arr.reduce((a, t) => a + (f(t) || 0), 0);

/* KPIs */
document.getElementById('k-hold').textContent = U.fmtShares(lastOwn);
document.getElementById('k-hold-note').textContent = (D.UNIT_WORD || 'shares') + ' after last filing, ' + lastDate;
document.getElementById('k-buys').textContent = myBuys.length;
document.getElementById('k-sells').textContent = mySells.length;
document.getElementById('k-bs').textContent = `${U.fmtCompact(sum(myBuys, t => t.value))} bought · ${U.fmtCompact(sum(mySells, t => t.value))} sold`;
const perfEl = document.getElementById('k-sellperf');
if (sellStats.r1y_n) {
  perfEl.innerHTML = U.pctCell(sellStats.r1y_avg);
  document.getElementById('k-sellperf-note').textContent = `${sellStats.r1y_n} of ${mySells.length} sales with 1 yr elapsed · see table below`;
} else {
  perfEl.innerHTML = '<span class="na">N/A</span>';
  document.getElementById('k-sellperf-note').textContent = mySells.length ? 'sales too recent for a 1-yr return' : 'no open-market sales in the window';
}
const valClose = B.until ? closeOn(B.until) : D.STATS.tdw_last_close;
document.getElementById('k-value').textContent = U.fmtCompact(lastOwn * valClose);
document.getElementById('k-value-note').textContent = B.until
  ? `last holding × $${valClose.toFixed(2)} week close at last filing`
  : `latest holding × $${valClose.toFixed(2)} close, ${D.STATS.tdw_last_date}`;

/* price vs his/her buy and sell levels */
window.__CHART_FROM = D.CHART_FROM || '2022-01-01';
U.priceChart('priceChart', { rollingLevels: true, markers: myBuys.concat(mySells).map(t => ({ date: t.date, kind: t.kind, shares: t.shares, price: t.price != null ? t.price : t.close })) });

/* forward-return table */
U.cohortTable('execPerf', myBuys, mySells);

/* transactions — market moves first, then newest first */
const ordered = mine.slice().sort((a, b) => {
  const mA = (a.kind === 'buy' || a.kind === 'sell') ? 0 : 1;
  const mB = (b.kind === 'buy' || b.kind === 'sell') ? 0 : 1;
  return mA - mB || b.date.localeCompare(a.date);
});
const mkTx = f => {
  const all = mine.slice().sort((a, b) => b.date.localeCompare(a.date));
  const list = f === 'disc' ? all.filter(t => t.kind === 'buy' || t.kind === 'sell') : f === 'buy' ? all.filter(t => t.kind === 'buy') : f === 'sell' ? all.filter(t => t.kind === 'sell') : f === 'other' ? all.filter(t => t.kind !== 'buy' && t.kind !== 'sell') : all;
  U.tradesTable('txTable', list, { names: false, dollars: true });
};
mkTx('disc');
document.getElementById('txFilters').addEventListener('click', e => {
  const b = e.target.closest('.fbtn'); if (!b) return;
  document.getElementById('txFilters').querySelectorAll('.fbtn').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); mkTx(b.dataset.f);
});
U.txChart('txChart', mine);


/* holdings vs price */
U.holdingsChart('holdingsChart', mine, B.until ? { split: 'holdingsValueChart', until: B.until } : { split: 'holdingsValueChart' });

/* compensation (optional: pages with a #compTable and D.COMP[data-key]) */
const compEl = document.getElementById('compTable');
if (compEl && D.COMP && D.COMP[B.key]) {
  const cell = v => v ? U.fmtUSD(v, 0) : '<span class="na">—</span>';
  const cols = D.COMP_COLS || ['salary', 'stock_awards', 'option_awards', 'other', 'total'];
  compEl.innerHTML = D.COMP[B.key].map(c => `<tr><td class="num">${c.year}</td>` + cols.map(k => `<td class="num"${k === 'total' ? ' style="font-weight:650"' : ''}>${cell(c[k])}</td>`).join('') + '</tr>').join('');
}

/* upvotes */
document.querySelectorAll('.upvote').forEach(btn => btn.addEventListener('click', () => {
  const n = btn.querySelector('span');
  const voted = btn.classList.toggle('voted');
  n.textContent = (+n.textContent) + (voted ? 1 : -1);
}));
