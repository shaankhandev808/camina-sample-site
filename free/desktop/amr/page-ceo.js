/* panels removed from the page; missing KPI ids resolve to a detached element */
(function(){const g=document.getElementById.bind(document);document.getElementById=id=>g(id)||document.createElement("span");})();

const D = window.TDW, U = window.TDWUI;
const S = D.STATS;
const mine = D.TRADES.filter(t => t.name_key.startsWith('KNEEN'));
const myBuys = mine.filter(t => t.kind === 'buy'), mySells = mine.filter(t => t.kind === 'sell');

/* KPIs */
document.getElementById("k-hold").textContent = U.fmtShares(S.kneen_holdings);
document.getElementById("k-buys").textContent = myBuys.length; document.getElementById("k-sells").textContent = mySells.length;
document.getElementById("k-bs").textContent = `${U.fmtCompact(S.kneen_bought_value)} bought · ${U.fmtCompact(S.kneen_sold_value)} sold`;
document.getElementById("k-sellperf").innerHTML = U.pctCell(S.kneen_sell_perf.r1y_avg);
const c25 = D.KNEEN_COMP.find(c => c.year === 2025);
document.getElementById("k-comp").textContent = U.fmtCompact(c25.total);

/* chart */
window.__CHART_FROM="2022-01-01"; U.priceChart("priceChart", { rollingLevels: true, markers: myBuys.concat(mySells).map(t => ({ date: t.date, kind: t.kind, shares: t.shares, price: t.price != null ? t.price : t.close })) });

/* performance table */
U.cohortTable('ceoPerf', myBuys, mySells);

/* transactions — market moves first */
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



/* upvotes */
document.querySelectorAll('.upvote').forEach(btn => btn.addEventListener('click', () => {
  const n = btn.querySelector('span');
  const voted = btn.classList.toggle('voted');
  n.textContent = (+n.textContent) + (voted ? 1 : -1);
}));

/* holdings vs price */
U.holdingsChart("holdingsChart", mine, { split: "holdingsValueChart" });


