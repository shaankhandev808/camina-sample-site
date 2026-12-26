/* Batting Average (executive pages + TDW company page, 2026-12-25): at each monthly tick,
   the fraction of insider buys that were higher in price 6 months / 1 / 2 / 3 years after the
   buy, using the forward close-to-close returns baked into data/bundle.js. Executive pages:
   only this executive's buys (body data-key). Company page: every insider buy pooled, each
   buy counting equally (user-confirmed 2026-12-25). Rule: a buy scores 1.000 when every one
   of its horizons that has elapsed by the measurement date is positive; buys with no elapsed
   horizon yet are not counted. The batting average is the mean over counted buys at that tick. */
(function () {
  const cv = document.getElementById('batAvgChart'); if (!cv || !window.Chart) return;
  const KEY = document.body.dataset.key || null;
  const D = window.TDW || {};
  const buys = (D.TRADES || []).filter(t => t.kind === 'buy' && (KEY === null || t.name_key === KEY));
  const H = [{ f: 'r6m', m: 6 }, { f: 'r1y', m: 12 }, { f: 'r2y', m: 24 }, { f: 'r3y', m: 36 }];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p2 = n => String(n).padStart(2, '0');
  const addM = (d, m) => { let [y, mn, da] = d.split('-').map(Number); const nm = mn + m, ny = y + Math.floor((nm - 1) / 12); return ny + '-' + p2((nm - 1) % 12 + 1) + '-' + p2(da); };
  const months = years => {
    const now = new Date(); const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;   /* include the 1st of the current month */
    const out = [];
    for (let i = years * 12 - 1; i >= 0; i--) {
      let mm = m - i, yy = y; while (mm < 1) { mm += 12; yy--; }
      out.push({ lab: MON[mm - 1] + ' 1, ' + yy, iso: yy + '-' + p2(mm) + '-01' });
    }
    return out;
  };
  const at = iso => { let w = 0, n = 0;
    buys.forEach(b => { if (b.date >= iso) return;
      const meas = H.filter(h => b[h.f] != null && addM(b.date, h.m) <= iso);
      if (!meas.length) return; n++; if (meas.every(h => b[h.f] > 0)) w++; });
    return n ? { v: w / n, w, n } : null; };
  /* nothing to plot yet (no buy old enough to score): drop the whole section. Counted buys only
     accumulate, so an empty latest tick means every earlier tick is empty too. */
  if (!at(months(1).pop().iso)) { cv.closest('section').remove(); return; }
  let chart = null, refs = [];
  const build = years => {
    const ticks = months(years);
    refs = [ticks.map(t => at(t.iso))];
    const dss = [{ label: 'Batting Average', data: refs[0].map(x => (x ? x.v : null)), borderColor: '#1D4ED8',
      borderWidth: 3, pointRadius: 0, pointHoverRadius: 3, pointBackgroundColor: '#1D4ED8', cubicInterpolationMode: 'monotone', spanGaps: true, fill: false }];
    if (chart) { chart.data.labels = ticks.map(t => t.lab); chart.data.datasets = dss;
      chart.options.scales.x.ticks.maxTicksLimit = ticks.length > 13 ? 9 : 12; chart.update('none'); return; }
    chart = new Chart(cv, {
      type: 'line',
      data: { labels: ticks.map(t => t.lab), datasets: dss },
      options: { responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false, axis: 'x' },
        plugins: { legend: { display: false },
          tooltip: { backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1, titleColor: '#111315', bodyColor: '#4B525A',
            bodyFont: { family: 'Source Code Pro', size: 11 }, titleFont: { family: 'Source Code Pro', size: 11, weight: '700' }, padding: 10, caretPadding: 6,
            filter: i => i.parsed.y != null,
            callbacks: { label: c => { const m = refs[0][c.dataIndex]; return 'Batting Average  ' + c.parsed.y.toFixed(3) + '  (' + m.w + ' of ' + m.n + ' buys)'; } } } },
        scales: {
          x: { ticks: { color: '#4B525A', maxTicksLimit: ticks.length > 13 ? 9 : 12, autoSkipPadding: 30, font: { family: 'Source Code Pro', size: 10 } }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y: { min: 0, max: 1,
               afterBuildTicks: ax => { ax.ticks = []; for (let v = 0; v < 1.0001; v += 0.1) ax.ticks.push({ value: Math.round(v * 10) / 10 }); },
               ticks: { callback: v => (+v).toFixed(3), color: '#4B525A', font: { family: 'Source Code Pro', size: 10 } },
               grid: { color: c => Math.abs(c.tick.value) < 1e-9 ? '#9AA0A6' : 'rgba(212,212,204,0.55)' } } } } });
  };
  const bar = document.querySelector('.range-bar[data-for="batAvgChart"]');
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    build(+b.dataset.y);
  });
  build(3);
})();
