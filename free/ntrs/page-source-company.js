/* page-source-company.js: "Source of Insider Holdings Over Time" on the TDW company page, below the first AI Read and above the price chart.
   Same layers, colors, smoothing and hover as the insider pages, summed across every insider. */
(function () {
  const D = window.TDW;
  if (!D || !window.Chart) return;
  const INS = [["BELLOWS CLIVE", null], ["CHERECWICH PETER", null], ["DHANDAPANI CHANDRA", null], ["FOX DAVID", null], ["FRADKIN STEVEN", null], ["GIBSON GUY", null], ["HALLINAN AENGUS", null], ["HARRISON DEAN", null], ["HENDERSON JAY", null], ["HUNSTAD MICHAEL", null], ["KLEVORN MARCY", null], ["LANDERS JOHN", null], ["LEVY SUSAN", null], ["MEHTA SIDDHARTH", null], ["MORITZ ROBERT", null], ["O'GRADY MICHAEL", null], ["PETRINO RICHARD", null], ["QURESHI RIMA", null], ["SLARK MARTIN", null], ["SMITH DAVID", null], ["SOUTH THOMAS", null], ["TAYLOR ALEXANDRIA", null], ["THOMPSON DONALD", null], ["TRIBBETT CHARLES", null], ["TYLER JASON", null]];
  const key2 = t => t.name_key.split(' ').slice(0, 2).join(' ');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtD = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);
  const fmtUSD = v => v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : v >= 1e7 ? '$' + (v / 1e6).toFixed(0) + 'M' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(0) + 'K' : '$' + Math.round(v);
  const fmtFull = v => '$' + Math.round(v).toLocaleString('en-US');
  const smooth = (a, r) => (window.TDWUI && window.TDWUI.smooth) ? window.TDWUI.smooth(a, r) : a;
  const SRC = [
    { name: 'Shares Held at Start', color: '#CDD1D6' },
    { name: 'Awards', color: '#8A9199' },
    { name: 'Option Exercises', color: '#B9C7DC' },
    { name: 'Buys', color: '#1D4ED8' },
  ];
  const KIND = { 'award': 1, 'option-exercise': 2, 'buy': 3 };

  let ready = false, all = [], axis = [], closeAx = [];
  function one(key, until) {
    const mine = D.TRADES.filter(t => key2(t) === key);
    const filed = mine.filter(t => t.owned_after != null).sort((a, b) => a.date.localeCompare(b.date));
    const hByDate = {};
    filed.forEach(t => { if (!(t.owned_after === 0 && hByDate[t.date])) hByDate[t.date] = t.owned_after; });
    const hDates = Object.keys(hByDate).sort();
    if (!hDates.length) return null;
    const start = hDates[0];
    const set = new Set(D.PRICE.filter(p => p.date >= start).map(p => p.date));
    mine.forEach(t => { if (t.date >= start) set.add(t.date); });
    hDates.forEach(d => set.add(d));
    const labels = Array.from(set).sort();
    const acqOn = {};
    mine.forEach(t => { const k = KIND[t.kind]; if (k && t.shares > 0) { const a = (acqOn[t.date] = acqOn[t.date] || [0, 0, 0, 0]); a[k] += t.shares; } });
    const baseRow = (D.BASE || []).filter(b => key2(b) === key)[0];
    function run(cutDate) {
      let cut = 0;
      if (cutDate) { cut = labels.findIndex(l => l >= cutDate); if (cut < 0) cut = labels.length; }
      const L = [0, 0, 0, 0];
      const first = hByDate[start], a0 = acqOn[start] || [0, 0, 0, 0];
      L[0] = baseRow ? baseRow.owned_after : Math.max(0, first - (a0[1] + a0[2] + a0[3]));
      const out = labels.map(() => null);
      labels.forEach((d, i) => {
        if (i === cut && cut > 0) { const s = L[0] + L[1] + L[2] + L[3]; L[0] = s; L[1] = L[2] = L[3] = 0; }
        if (hByDate[d] != null) {
          const a = acqOn[d] || [0, 0, 0, 0];
          for (let k = 1; k < 4; k++) L[k] += a[k];
          const newH = hByDate[d], sum = L[0] + L[1] + L[2] + L[3];
          if (newH > sum) {
            let k = 0, best = 0; for (let j = 1; j < 4; j++) if (a[j] > best) { best = a[j]; k = j; }
            L[k] += newH - sum;
          } else if (newH < sum) {
            let rem = sum - newH;
            while (rem > 1e-6) {
              const live = [0, 1, 2, 3].filter(j => L[j] > 1e-9);
              if (!live.length) break;
              const part = rem / live.length; let took = 0;
              live.forEach(j => { const t = Math.min(L[j], part); L[j] -= t; took += t; });
              rem -= took;
            }
          }
        }
        if (i >= cut) out[i] = (until && d > until) ? null : L.slice();
      });
      return out;
    }
    return { labels, run, start };
  }
  function prep() {
    if (ready) return; ready = true;
    INS.forEach(x => { const o = one(x[0], x[1]); if (o) all.push(o); });
    const set = new Set(D.PRICE.map(p => p.date));
    all.forEach(o => o.labels.forEach(l => set.add(l)));
    const first = all.reduce((m, o) => (m == null || o.start < m) ? o.start : m, null);
    axis = Array.from(set).filter(d => d >= first).sort();
    const closeBy = {}; D.PRICE.forEach(p => { closeBy[p.date] = p.close; });
    let lc = null; D.PRICE.forEach(p => { if (p.date < axis[0]) lc = p.close; });
    closeAx = axis.map(d => { if (closeBy[d] != null) lc = closeBy[d]; return lc; });
  }
  function series(years) {
    const last = axis[axis.length - 1];
    const dd = new Date(last + 'T00:00:00Z'); dd.setUTCFullYear(dd.getUTCFullYear() - years);
    const cutDate = dd.toISOString().slice(0, 10);
    let cut = axis.findIndex(l => l >= cutDate); if (cut < 0) cut = 0;
    const lb = axis.slice(cut), px = closeAx.slice(cut);
    const sh = SRC.map(() => lb.map(() => 0));
    all.forEach(o => {
      const rows = o.run(cut > 0 ? cutDate : null);
      let j = -1;
      lb.forEach((d, i) => {
        while (j + 1 < o.labels.length && o.labels[j + 1] <= d) j++;
        const r = j >= 0 ? rows[j] : null;
        if (r) for (let k = 0; k < 4; k++) sh[k][i] += r[k];
      });
    });
    return { lb, px, sh };
  }

  const parent = document.querySelector('section').parentNode;
  const sec = document.createElement('section');
  sec.id = 'sourceSec';
  sec.innerHTML = '<div class="sec-head"><h2>Source of Insider Holdings Over Time</h2>' +
    '<span class="hint">Dollar value of shares held by all Northern Trust insiders over time, by source.</span>' +
    '<button class="upvote" data-testid="button-upvote-source" aria-label="upvote source of shares">▲ <span>0</span></button></div>' +
    '<div class="chart-box rise split"><div class="legend">' +
    SRC.map(s => '<span><i style="background:' + s.color + ';height:10px;width:10px"></i>' + s.name + '</span>').join('') +
    '</div><div class="pane" style="height:320px"><canvas id="sourceChart"></canvas></div></div>';
  const priceSec = () => Array.from(parent.querySelectorAll(':scope > section')).find(x => { const h = x.querySelector('h2'); return h && /^Insider Overview/.test(h.textContent); });
  const keep = () => { const p = priceSec(); if (p) { if (p.previousElementSibling !== sec) p.insertAdjacentElement('beforebegin', sec); } else if (!sec.parentNode) parent.appendChild(sec); };
  keep();
  const mo = new MutationObserver(keep); mo.observe(parent, { childList: true });
  setTimeout(() => { mo.disconnect(); keep(); }, 6000);
  const btn = sec.querySelector('.upvote');
  btn.addEventListener('click', () => { const n = btn.querySelector('span'); const v = btn.classList.toggle('voted'); n.textContent = (+n.textContent) + (v ? 1 : -1); });

  let chart = null, years = 5;
  function draw() {
    prep();
    const { lb, px, sh } = series(years);
    const raw = sh.map(a => a.map((v, i) => v * px[i]));
    const data = sh.map(a => smooth(smooth(a, 2).map((h, i) => (h != null && px[i] != null) ? h * px[i] : null), 2));
    if (chart) { chart.data.labels = lb; chart.data.datasets.forEach((ds, k) => { ds.data = data[k]; ds.raw = raw[k]; ds.sh = sh[k]; }); chart.update('none'); return; }
    chart = new Chart(document.getElementById('sourceChart'), {
      type: 'line',
      data: { labels: lb, datasets: SRC.map((s, k) => ({ order: 0, label: s.name, data: data[k], raw: raw[k], sh: sh[k], backgroundColor: s.color, borderColor: s.color, borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: k === 0 ? 'origin' : '-1', cubicInterpolationMode: 'monotone', spanGaps: false })) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: {
          backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1, titleColor: '#111315', bodyColor: '#6B727A', footerColor: '#111315',
          bodyFont: { family: 'Source Code Pro', size: 11 }, footerFont: { family: 'Source Code Pro', size: 11, weight: '600' },
          itemSort: (a, b) => a.datasetIndex - b.datasetIndex,
          filter: item => item.parsed.y != null && item.dataset.sh[item.dataIndex] > 0.5,
          callbacks: {
            title: i => fmtD(String(i[0].label)),
            label: c => { const i = c.dataIndex, v = c.dataset.raw[i], n = c.dataset.sh[i], t = c.chart.data.datasets.reduce((s, ds) => s + (ds.raw[i] || 0), 0); return c.dataset.label + '  ' + fmtFull(v) + '  ' + Math.round(n).toLocaleString('en-US') + ' shares  ' + (t ? (v / t * 100).toFixed(1) : '0.0') + '%'; },
            footer: items => { const i = items[0].dataIndex, ds = items[0].chart.data.datasets, v = ds.reduce((s, d) => s + (d.raw[i] || 0), 0), n = ds.reduce((s, d) => s + (d.sh[i] || 0), 0); return 'Total  ' + fmtFull(v) + '  ' + Math.round(n).toLocaleString('en-US') + ' shares'; },
          } } },
        scales: {
          x: { type: 'category', ticks: { color: '#6B727A', maxTicksLimit: 8, font: { family: 'Source Code Pro', size: 10 }, autoSkipPadding: 30 }, grid: { color: 'rgba(212,212,204,0.55)' } },
          y: { stacked: true, min: 0, position: 'left', ticks: { color: '#6B727A', font: { family: 'Source Code Pro', size: 10 }, callback: fmtUSD }, grid: { color: 'rgba(212,212,204,0.55)' } },
        },
        layout: { padding: { bottom: 6 } },
      },
    });
  }
  const pane = sec.querySelector('.pane');
  const bar = document.createElement('div'); bar.className = 'range-bar'; bar.dataset.for = 'sourceChart';
  bar.innerHTML = [1, 3, 5].map(y => '<button class="fbtn' + (y === 5 ? ' on' : '') + '" data-years="' + y + '" data-testid="button-range-sourceChart-' + y + '">' + y + (y === 1 ? ' Year' : ' Years') + '</button>').join('');
  pane.insertAdjacentElement('afterend', bar);
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    years = +b.dataset.years; bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (chart) window.__fadeSwap([document.getElementById('sourceChart')], draw);
  });
  let done = false; const go = () => { if (done) return; done = true; if (io) io.disconnect(); draw(); };
  let io = null;
  if (sec.getBoundingClientRect().top < innerHeight + 400) go();
  else { io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) go(); }, { rootMargin: '500px 0px' }); io.observe(sec); }
})();
