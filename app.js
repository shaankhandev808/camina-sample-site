/* ============================================================================
   Camina landing page — interactions and illustrative charts.

   1. Live-feed table: seeded illustrative rows, plus a new row every ~4s so
      the hero's "real time" claim is demonstrated, not just stated.
   2. Charts (Chart.js, same library as the product pages):
      company holdings inflection and dip-buy context.
   3. Scroll reveals.

   All data here is fictional placeholder copy for the landing mock-up; it is
   labeled "illustrative" on the page wherever it appears.
   ========================================================================== */

/* Shared chart arrow. ONE function for every chart so sizes cannot drift apart.
   Chart.js draws a canvas pointStyle at its natural size, centred on the data
   point. So the canvas is 2*SIZE square, the apex sits at the exact centre
   (touching the price line), and the body extends a full SIZE away from it.
   Result: an arrow SIZE px tall and about SIZE px wide. */
var ARROW_SIZE = 14;
function caminaArrow(color, up) {
  var S = ARROW_SIZE, c = document.createElement('canvas');
  c.width = 2 * S; c.height = 2 * S;
  var x = c.getContext('2d'), m = S, hw = S * 0.5, bh = S - 0.75;
  x.beginPath();
  x.moveTo(m, m);
  if (up) { x.lineTo(m - hw, m + bh); x.lineTo(m + hw, m + bh); }
  else    { x.lineTo(m - hw, m - bh); x.lineTo(m + hw, m - bh); }
  x.closePath();
  x.fillStyle = color; x.fill();
  x.lineWidth = 1; x.strokeStyle = '#FFFFFF'; x.stroke();
  return c;
}


(function () {
  'use strict';

  var BLUE = '#1D4ED8', RED = '#DC2626', DIM = '#78808A', BORDER = '#D4D4CC',
      PANEL = '#FFFFFF', FAINT_GRID = 'rgba(17,19,21,0.06)';
  var MONO = "'Source Code Pro', Menlo, monospace";
  var SANS = "'Commissioner', sans-serif";

  /* ------------------------------- 1. feed -------------------------------- */

  function fmtVal(v) {
    var n = v >= 1000000 ? v / 1000000 : v / 1000;
    var s = (Math.round(n * 10) / 10).toString();
    return '$' + s + (v >= 1000000 ? 'M' : 'K');
  }

  var FEED_ROWS = [
    { d: 'Dec 18, 2026', t: '12:08PM', co: 'Coldpoint Energy', tk: 'CLDP', who: 'R. Aldana', role: 'CFO',       type: 'buy',  shares: '25,000',  px: '$16.50', val: 412500,  pill: ['buy',  'Cluster buy'] },
    { d: 'Dec 18, 2026', t: '11:32AM', co: 'Vermilion Grid',   tk: 'VMGD', who: 'T. Sayegh',  role: 'Director',  type: 'buy',  shares: '8,000',   px: '$32.40', val: 259200,  pill: ['buy',  'First-ever buy'] },
    { d: 'Dec 17, 2026', t: '2:15PM',  co: 'Halleck Industrial', tk: 'HALX', who: 'D. Marchetti', role: 'CEO',   type: 'buy',  shares: '40,000',  px: '$30.10', val: 1204000, pill: ['buy',  'Largest in 6 yrs'] },
    { d: 'Dec 16, 2026', t: '10:55AM', co: 'Meridian Basins',  tk: 'MRBN', who: 'K. Osei',    role: 'Director',  type: 'sell', shares: '60,000',  px: '$12.85', val: 771000,  pill: ['dim',  'Routine selling'] },
    { d: 'Dec 15, 2026', t: '1:08PM',  co: 'Northfall Copper', tk: 'NTFC', who: 'A. Vranic',  role: 'COO',       type: 'sell', shares: '120,000', px: '$41.20', val: 4944000, pill: ['sell', 'Downturn'] },
    { d: 'Dec 12, 2026', t: '9:31AM',  co: 'Lucerne Foods',    tk: 'LCFD', who: 'M. Okafor',  role: 'Director',  type: 'buy',  shares: '12,500',  px: '$54.02', val: 675250,  pill: ['buy',  'Buying weakness'] }
  ];

  var feedBody = document.getElementById('feed-body');
  if (feedBody) {
    // The feed is a deque of five trades. The DOM always has exactly five rows;
    // each tick pushes a trade at the front, pops from the back, and re-renders.
    var deque = FEED_ROWS.slice(0, 5);
    deque.forEach(function (r) { feedBody.appendChild(feedRow(r)); });
    // Simulate real time: a fresh buy lands every 5 seconds, ten times, then stops.
    var pool = [
      { co: 'Sable Ridge Materials', tk: 'SBRM', who: 'J. Lindqvist', role: 'Director', type: 'buy', shares: '60,000', px: '$15.80', val: 948000, pill: ['buy', 'Strong cluster buy'] },
      { co: 'Great Harbor Bancshares', tk: 'GHBC', who: 'S. Whitcombe', role: 'CFO', type: 'buy', shares: '10,000', px: '$24.66', val: 246600, pill: ['buy', 'Buying weakness'] },
      { co: 'Marlowe Textiles', tk: 'MLTX', who: 'P. Andersen', role: 'Director', type: 'buy', shares: '15,000', px: '$9.72', val: 145800, pill: ['buy', 'First-ever buy'] },
      { co: 'Beacon Alloy', tk: 'BCAL', who: 'M. Reyes', role: 'CEO', type: 'buy', shares: '25,000', px: '$41.15', val: 1028750, pill: ['buy', 'Largest in 4 yrs'] },
      { co: 'Hartwell Foods', tk: 'HTWF', who: 'K. Dubois', role: 'CFO', type: 'buy', shares: '8,500', px: '$18.34', val: 155890, pill: ['buy', 'Buying weakness'] }
    ];
    var pi = 0;
    var TICK_MS = 4000, MAX_TICKS = 10, ticks = 0;
    function tick() {
      var now = new Date();
      var r = pool[pi++ % pool.length];
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      r.d = months[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear();
      var hh = now.getHours(), ap = hh >= 12 ? 'PM' : 'AM';
      hh = hh % 12 || 12;
      r.t = hh + ':' + ('0' + now.getMinutes()).slice(-2) + ap;
      deque.unshift(r);
      deque.pop();
      var rows = feedBody.children;
      for (var i = 0; i < deque.length; i++) rows[i].innerHTML = feedRow(deque[i]).innerHTML;
      var first = rows[0];
      first.style.transition = 'none';
      first.style.background = r.type === 'buy' ? '#EFF6FF' : '#FEF2F2';
      void first.offsetWidth; // reflow: color lands instantly, not animated in
      first.style.transition = 'background 1.2s';
      first.style.background = '';
      if (++ticks < MAX_TICKS) setTimeout(tick, TICK_MS);
    }
    setTimeout(tick, TICK_MS);
  }

  function feedRow(r) {
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="name">' + r.d + '<span class="role">' + r.t + '</span></td>' +
      '<td class="name">' + r.co + '<span class="role">' + r.tk + '</span></td>' +
      '<td class="name">' + r.who + '<span class="role">' + r.role + '</span></td>' +
      '<td class="l"><span class="pill ' + (r.type === 'buy' ? 'buy' : 'sell') + '">' + r.type + '</span></td>' +
      '<td class="num">' + r.shares + '</td>' +
      '<td class="num">' + r.px + '</td>' +
      '<td class="num">' + fmtVal(r.val) + '</td>' +
      '<td class="why-cell"><span class="pill ' + r.pill[0] + '">' + r.pill[1] + '</span></td>';
    return tr;
  }

  /* ------------------------------ charts ----------------------------------- */

  if (window.Chart) {
    Chart.defaults.font.family = SANS;
    Chart.defaults.font.size = 11;
    Chart.defaults.color = DIM;
    Chart.defaults.borderColor = FAINT_GRID;

    function baseScales(yTitle) {
      return {
        x: { grid: { display: false }, ticks: { font: { family: MONO, size: 10 }, maxTicksLimit: 8 } },
        y: {
          grid: { color: FAINT_GRID }, border: { display: false },
          title: { display: !!yTitle, text: yTitle, font: { family: MONO, size: 10 }, color: DIM },
          ticks: { font: { family: MONO, size: 10 }, maxTicksLimit: 5 }
        }
      };
    }
    var legend = { labels: { boxWidth: 10, boxHeight: 2, font: { family: MONO, size: 10 }, usePointStyle: false } };
    var noTooltip = { enabled: false };

    /* 2a. Kelcy Warren's ET record: REAL data fetched from the live
       camina.io Transactions Record chart (3-year view, discretionary trades),
       so the landing page renders the actual chart, always sharp. */
    draw('chart-record', function (ctx) {
      var labelsF = ["2021-12-19","2021-12-26","2022-01-02","2022-01-09","2022-01-16","2022-01-23","2022-01-30","2022-02-06","2022-02-13","2022-02-20","2022-02-27","2022-03-06","2022-03-13","2022-03-20","2022-03-27","2022-04-03","2022-04-10","2022-04-17","2022-04-24","2022-05-01","2022-05-08","2022-05-15","2022-05-22","2022-05-29","2022-06-05","2022-06-12","2022-06-19","2022-06-26","2022-07-03","2022-07-10","2022-07-17","2022-07-24","2022-07-31","2022-08-07","2022-08-14","2022-08-21","2022-08-28","2022-09-04","2022-09-11","2022-09-18","2022-09-25","2022-10-02","2022-10-09","2022-10-16","2022-10-23","2022-10-30","2022-11-06","2022-11-13","2022-11-20","2022-11-27","2022-12-04","2022-12-11","2022-12-18","2022-12-25","2023-01-01","2023-01-08","2023-01-15","2023-01-22","2023-01-29","2023-02-05","2023-02-12","2023-02-19","2023-02-26","2023-03-05","2023-03-12","2023-03-19","2023-03-26","2023-04-02","2023-04-09","2023-04-16","2023-04-23","2023-04-30","2023-05-07","2023-05-14","2023-05-21","2023-05-28","2023-06-04","2023-06-11","2023-06-18","2023-06-25","2023-07-02","2023-07-09","2023-07-16","2023-07-23","2023-07-30","2023-08-06","2023-08-13","2023-08-20","2023-08-27","2023-09-03","2023-09-10","2023-09-17","2023-09-24","2023-10-01","2023-10-08","2023-10-15","2023-10-22","2023-10-29","2023-11-05","2023-11-12","2023-11-19","2023-11-26","2023-12-03","2023-12-10","2023-12-17","2023-12-24","2023-12-31","2024-01-07","2024-01-14","2024-01-21","2024-01-28","2024-02-04","2024-02-11","2024-02-18","2024-02-25","2024-03-03","2024-03-10","2024-03-17","2024-03-24","2024-03-31","2024-04-07","2024-04-14","2024-04-21","2024-04-28","2024-05-05","2024-05-12","2024-05-19","2024-05-26","2024-06-02","2024-06-09","2024-06-16","2024-06-23","2024-06-30","2024-07-07","2024-07-14","2024-07-21","2024-07-28","2024-08-04","2024-08-11","2024-08-18","2024-08-25","2024-09-01","2024-09-08","2024-09-15","2024-09-22","2024-09-29","2024-10-06","2024-10-13","2024-10-20","2024-10-27","2024-11-03","2024-11-10","2024-11-17","2024-11-24","2024-12-01","2024-12-08","2024-12-15","2024-12-22","2024-12-29","2025-01-05","2025-01-12","2025-01-19","2025-01-26","2025-02-02","2025-02-09","2025-02-16","2025-02-23","2025-03-02","2025-03-09","2025-03-16","2025-03-23","2025-03-30","2025-04-06","2025-04-13","2025-04-20","2025-04-27","2025-05-04","2025-05-11","2025-05-18","2025-05-25","2025-06-01","2025-06-08","2025-06-15","2025-06-22","2025-06-29","2025-07-06","2025-07-13","2025-07-20","2025-07-27","2025-08-03","2025-08-10","2025-08-17","2025-08-24","2025-08-31","2025-09-07","2025-09-14","2025-09-21","2025-09-28","2025-10-05","2025-10-12","2025-10-19","2025-10-26","2025-11-02","2025-11-09","2025-11-16","2025-11-23","2025-11-30","2025-12-07","2025-12-14","2025-12-21","2025-12-28","2026-01-04","2026-01-11","2026-01-18","2026-01-25","2026-02-01","2026-02-08","2026-02-15","2026-02-22","2026-03-01","2026-03-08","2026-03-15","2026-03-22","2026-03-29","2026-04-05","2026-04-12","2026-04-19","2026-04-26","2026-05-03","2026-05-10","2026-05-17","2026-05-24","2026-05-31","2026-06-07","2026-06-14","2026-06-21","2026-06-28","2026-07-05","2026-07-12","2026-07-19","2026-07-26","2026-08-02","2026-08-09","2026-08-16","2026-08-23","2026-08-30","2026-09-06","2026-09-13","2026-09-20","2026-09-27","2026-10-04","2026-10-11","2026-10-18","2026-10-25","2026-11-01","2026-11-08","2026-11-15","2026-11-22","2026-11-29","2026-12-06","2026-12-11"];
      var closeF = [8.4,8.19,8.33,9.31,9.48,9.09,9.53,10.08,10.3,10.12,9.75,10.47,10.05,9.9,10.74,11.42,11.25,11.55,11.2,11.07,11.65,11.24,11.18,11.83,11.94,11.72,9.86,10.09,9.89,10.06,9.63,10.18,11.32,10.69,11.73,11.94,12.11,11.82,11.96,11.66,10.42,11.03,11.58,11.53,12.01,12.64,12.24,12.05,12.16,12.35,12.55,11.35,11.65,11.96,11.76,12.15,12.72,12.83,13.21,13.18,12.78,12.85,12.81,13.21,12.5,12.15,11.63,12.41,12.39,12.9,12.91,12.83,12.39,12.24,12.68,12.73,12.85,12.74,12.75,12.53,12.74,12.66,13.03,13.04,13.19,12.68,12.74,13.02,13.2,13.41,13.78,13.6,13.62,14.02,13.44,14,13.86,13.14,13.69,13.12,13.67,13.72,13.89,13.47,13.74,13.74,13.68,13.74,13.99,13.69,14.65,14.49,13.86,14.43,14.79,14.98,15.14,15.16,15.55,15.82,15.71,15.55,15.72,15.97,15.72,15.94,15.96,15.51,15.69,15.6,15.3,15.82,16.28,16.09,16.21,16.36,16.38,16.13,15.58,16.32,16.08,16.04,15.75,16.1,16.08,15.92,16.15,16.54,16.56,16.29,16.48,17.14,17.15,18.98,20.03,19.18,18.94,18.94,19.14,19.81,19.46,20.22,20.98,20.41,19.82,20.06,19.44,19.27,17.49,18.63,18.62,18.78,16.19,16.46,17.34,17.49,16.91,17.24,17.86,17.82,17.38,17.92,18.48,17.94,18.35,18,17.44,17.38,17.65,17.87,17.48,17.36,17.48,17.83,17.44,17.57,17.14,17.28,17.04,16.23,16.53,16.73,16.98,16.43,16.99,16.47,16.78,16.66,16.45,16.2,16.12,16.4,16.73,17.16,18.16,18.38,18.11,18.82,19.05,18.82,18.84,18.66,18.95,19.48,18.79,19,18.87,19.13,19.87,19.15,20.18,20.08,18.89,19.16,19.18,18.63,19.35,19.46,19.61,20.31,20.14,20.38,19.88,20.9,21.14,21.25,21.5,21.73,20.94,20.16,20.61,20.23,20.43,20.45,21.17,18.92,19.4,18.61,18.81,19.37,18.87];
      var buysF = [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,11.73,null,null,null,null,11.66,null,null,null,null,null,null,null,12.05,null,12.35,null,null,null,null,null,null,null,null,null,null,null,null,12.81,null,null,null,null,null,null,null,null,null,null,12.24,12.68,12.73,null,null,null,null,null,null,null,null,null,null,null,13.02,13.2,null,null,null,null,null,null,null,null,null,null,13.12,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,16.32,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,17.48,null,null,null,null,null,null,null,null,null,null,null,null,16.47,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,21.14,null,null,null,null,null,null,null,null,null,null,null,null,null,18.81,null,null];
      var grantsF = [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,15.82,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,19.15,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null];
      var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      function fmtDate(l) { var p = l.split('-'); return MONTHS[+p[1]-1] + ' ' + (+p[2]) + ', ' + p[0]; }
      var chart = new Chart(ctx, {
        type: 'line',
        data: { labels: labelsF, datasets: [
          { label: 'ET close', data: closeF, borderColor: '#111315', borderWidth: 1.6, pointRadius: 0 },
          { label: 'Buy', data: buysF, showLine: false, pointStyle: caminaArrow(BLUE, true), pointRadius: 6,
            pointBackgroundColor: BLUE, pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 },
          { label: 'Shares added (comp)', data: grantsF, showLine: false, pointStyle: caminaArrow('#9AA0A6', true), pointRadius: 6,
            pointBackgroundColor: '#9AA0A6', pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 }
        ] },
        options: {
          responsive: true, maintainAspectRatio: false,
          layout: { padding: { left: 2, right: 10, top: 4 } },
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false },
            tooltip: {
              backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1,
              titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: MONO, size: 11 },
              filter: function (item) { return item.parsed.y != null; },
              callbacks: {
                title: function (items) { var l = items[0] && items[0].label; return l ? fmtDate(l) : ''; },
                label: function (c) { return c.dataset.label + '  $' + c.parsed.y.toFixed(2); }
              }
            } },
          animation: { duration: 700 },
          scales: {
            x: { grid: { color: FAINT_GRID }, border: { display: false },
                 ticks: { font: { family: MONO, size: 10 }, maxTicksLimit: 9, autoSkip: true,
                          callback: function (v) { var l = this.getLabelForValue(v); return l ? fmtDate(l) : ''; } } },
            y: { grid: { color: FAINT_GRID }, border: { display: false },
                 ticks: { font: { family: MONO, size: 10 }, callback: function (v) { return '$' + v; } } }
          }
        }
      });
      chart.$full = { labels: labelsF.slice(), sets: [closeF.slice(), buysF.slice(), grantsF.slice()] };
      function applyRange(years) {
        var last = chart.$full.labels[chart.$full.labels.length - 1];
        var d = new Date(last + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - years);
        var cut = d.toISOString().slice(0, 10), i = 0;
        for (; i < chart.$full.labels.length; i++) { if (chart.$full.labels[i] >= cut) break; }
        chart.data.labels = chart.$full.labels.slice(i);
        chart.data.datasets.forEach(function (ds, k) { ds.data = chart.$full.sets[k].slice(i); });
        chart.update();
      }
      var rbar = document.getElementById('warren-range');
      if (rbar) rbar.addEventListener('click', function (e) {
        var b = e.target.closest('.fbtn'); if (!b) return;
        rbar.querySelectorAll('.fbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
        applyRange(+b.dataset.years);
      });
      applyRange(3);
      return chart;
    });

    /* 2b. BTU Price vs. Insider Buy / Sell Levels: REAL data from the live
       camina.io BTU company page (3-year view: weekly closes, discretionary
       buy/sell markers, and the adaptive buy/sell level lines the site itself
       computes), so the landing page renders the actual interactive chart. */
    draw('chart-btu-levels', function (ctx) {
      var labels = ["2023-12-17","2023-12-24","2023-12-31","2024-01-07","2024-01-09","2024-01-14","2024-01-21","2024-01-28","2024-02-04","2024-02-11","2024-02-12","2024-02-18","2024-02-23","2024-02-25","2024-02-27","2024-03-03","2024-03-10","2024-03-17","2024-03-24","2024-03-31","2024-04-07","2024-04-14","2024-04-21","2024-04-28","2024-05-05","2024-05-12","2024-05-19","2024-05-26","2024-06-02","2024-06-09","2024-06-16","2024-06-23","2024-06-30","2024-07-07","2024-07-14","2024-07-21","2024-07-28","2024-08-04","2024-08-11","2024-08-18","2024-08-25","2024-09-01","2024-09-08","2024-09-15","2024-09-22","2024-09-29","2024-10-06","2024-10-13","2024-10-20","2024-10-27","2024-11-03","2024-11-06","2024-11-10","2024-11-17","2024-11-24","2024-12-01","2024-12-08","2024-12-15","2024-12-22","2024-12-29","2025-01-05","2025-01-12","2025-01-19","2025-01-26","2025-02-02","2025-02-09","2025-02-16","2025-02-23","2025-02-24","2025-03-02","2025-03-03","2025-03-09","2025-03-16","2025-03-23","2025-03-30","2025-04-06","2025-04-13","2025-04-20","2025-04-27","2025-05-04","2025-05-11","2025-05-18","2025-05-25","2025-06-01","2025-06-08","2025-06-15","2025-06-22","2025-06-29","2025-07-06","2025-07-13","2025-07-20","2025-07-27","2025-08-03","2025-08-10","2025-08-17","2025-08-24","2025-08-31","2025-09-07","2025-09-14","2025-09-21","2025-09-28","2025-10-05","2025-10-12","2025-10-19","2025-10-26","2025-11-02","2025-11-09","2025-11-16","2025-11-23","2025-11-30","2025-12-07","2025-12-14","2025-12-21","2025-12-28","2026-01-04","2026-01-11","2026-01-14","2026-01-18","2026-01-25","2026-02-01","2026-02-08","2026-02-10","2026-02-15","2026-02-22","2026-03-01","2026-03-04","2026-03-08","2026-03-15","2026-03-22","2026-03-29","2026-04-05","2026-04-12","2026-04-19","2026-04-26","2026-05-03","2026-05-07","2026-05-10","2026-05-17","2026-05-24","2026-05-31","2026-06-01","2026-06-07","2026-06-14","2026-06-21","2026-06-28","2026-07-05","2026-07-12","2026-07-19","2026-07-26","2026-08-02","2026-08-09","2026-08-16","2026-08-23","2026-08-30","2026-09-06","2026-09-13","2026-09-20","2026-09-27","2026-10-04","2026-10-11","2026-10-18","2026-10-25","2026-11-01","2026-11-08","2026-11-15","2026-11-20","2026-11-22","2026-11-29","2026-12-06","2026-12-11"];
      var close = [23.43,25,24.3,25.89,25.32,23.88,26.08,26.85,26.6,25.36,25.23,24.43,24.57,24.63,24.71,24.91,27.36,23.77,23.96,24.4,23.48,22.87,24.12,23.74,21.94,21.95,22.53,23.54,24.89,23.79,22.56,21.75,22.1,23.53,22.98,23.17,22.39,22.17,22.37,22.25,23.53,23.39,20.83,22.06,23.87,26.14,26.36,27.08,24.85,24.31,26.17,27.32,28.85,26.83,27.76,23.62,22.51,21.75,20.77,19.75,20.03,18.08,19.36,19.48,18.13,16.11,16.02,14.61,14.48,13.68,13.5,12.43,13.32,14,13.56,10.5,12.69,12.83,12.72,12.76,14.33,14.89,13.8,13.15,13.21,13.7,13.35,12.64,14.35,15.17,15.48,16.69,16.11,17.28,17.64,16.67,17.47,19.3,18.26,22.79,24.49,31.73,30.92,31.66,29.03,27.39,30.29,29.06,26.53,27.19,29.26,28.93,31.02,30.35,30.54,33.54,34.73,36.32,37.54,34.95,37.36,36.5,34.34,33.25,31.8,31.98,32.23,34.51,37.25,39.63,33.38,28.49,25.36,26.48,26.82,25.02,23.67,23.76,24.45,27.22,27.32,27.92,27.3,24.68,23.68,22.01,23.33,22.42,23.07,21.3,23.91,25.36,27.66,29.13,28.67,28.21,25.54,25.43,24.6,24.97,24.1,22.89,22.25,16.03,17.41,16.02,15.47,17.42,16.03,15.15];
      var buys = [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,14.48,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,16.02,null,null,null,null];
      var sells = [null,null,null,null,25.32,null,null,null,null,null,25.23,null,24.57,null,24.71,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,27.32,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,13.5,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,34.73,null,null,null,null,36.5,null,null,null,31.98,null,null,null,null,null,null,null,null,null,25.02,null,null,null,null,27.32,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null];
      var buyLevel = [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,14.97,15.03,15.27,15.69,15.93,15.99,15.99,15.99];
      var sellLevel = [26.27,26.3,26.45,26.64,26.68,26.65,26.64,26.64,26.62,26.52,26.32,25.98,25.56,25.25,25.09,25.02,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.01,25.04,25.2,25.46,25.62,25.65,25.65,25.65,25.65,25.65,25.65,25.66,25.69,25.74,25.77,25.77,25.78,25.81,25.87,26.1,26.57,26.16,23.96,22.29,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.87,21.45,19.59,16.5,14.64,14.22,14.22,14.22,14.22,14.22,14.22,14.77,17.21,21.25,23.69,24.24,24.46,25.45,27.08,28.07,28.39,29.13,31.15,33.73,35.12,35.41,35.41,35.41,35.41,35.41,35.26,34.59,33.49,32.82,32.67,32.62,32.39,32.02,31.79,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74,31.74];
      var MONTHS2 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      function fmtDate2(l) { var p = l.split('-'); return MONTHS2[+p[1]-1] + ' ' + (+p[2]) + ', ' + p[0]; }
      function tri(color, up) { return caminaArrow(color, up); }
      return new Chart(ctx, {
        type: 'line',
        data: { labels: labels, datasets: [
          { label: 'BTU Close', data: close, borderColor: '#111315', borderWidth: 2.2, pointRadius: 0,
            cubicInterpolationMode: 'monotone', spanGaps: true },
          { label: 'Sells', data: sells, pointRadius: sells.map(function (v) { return v ? 8 : 0; }),
            pointStyle: tri(RED, false),  backgroundColor: RED,  borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
          { label: 'Buys',  data: buys,  pointRadius: buys.map(function (v) { return v ? 8 : 0; }),
            pointStyle: tri(BLUE, true),  backgroundColor: BLUE, borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
          { label: 'Buy Level',  data: buyLevel,  borderColor: BLUE, borderDash: [6, 3], borderWidth: 2,
            pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: false, fill: false },
          { label: 'Sell Level', data: sellLevel, borderColor: RED,  borderDash: [5, 4], borderWidth: 1.75,
            pointRadius: 0, cubicInterpolationMode: 'monotone', spanGaps: false, fill: false }
        ] },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false },
            tooltip: {
              backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1,
              titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: MONO, size: 11 },
              filter: function (item) { return item.parsed.y != null; },
              callbacks: { label: function (c) { return c.dataset.label + '  $' + c.parsed.y.toFixed(2); } }
            } },
          scales: {
            x: { type: 'category', grid: { color: FAINT_GRID }, border: { display: false },
                 ticks: { color: '#4B525A', maxTicksLimit: 9, font: { family: MONO, size: 10 }, autoSkipPadding: 30,
                          callback: function (v) { var l = this.getLabelForValue(v); return l ? fmtDate2(l) : ''; } } },
            y: { grid: { color: FAINT_GRID }, border: { display: false },
                 ticks: { color: '#4B525A', font: { family: MONO, size: 10 }, callback: function (v) { return '$' + v; } } }
          },
          layout: { padding: { left: 2, right: 10, top: 4, bottom: 6 } }
        }
      });
    });

    /* 2c. AMR Cluster Sells: REAL data from the live camina.io AMR page
       (weekly closes, individual insider buys/sells, and the cluster circles
       the site's own detector finds: three strong cluster sells in 5 years).
       Range buttons 1/3/5 years, 3-year view on load. */
    draw('chart-amr-clusters', function (ctx) {
      var labelsC = ["2021-12-19","2021-12-26","2022-01-02","2022-01-09","2022-01-16","2022-01-23","2022-01-30","2022-02-06","2022-02-13","2022-02-20","2022-02-27","2022-03-06","2022-03-09","2022-03-10","2022-03-11","2022-03-13","2022-03-20","2022-03-27","2022-04-03","2022-04-10","2022-04-17","2022-04-24","2022-05-01","2022-05-08","2022-05-09","2022-05-15","2022-05-22","2022-05-29","2022-06-05","2022-06-12","2022-06-19","2022-06-26","2022-07-03","2022-07-10","2022-07-17","2022-07-24","2022-07-31","2022-08-07","2022-08-14","2022-08-21","2022-08-24","2022-08-28","2022-09-04","2022-09-11","2022-09-18","2022-09-25","2022-10-02","2022-10-09","2022-10-16","2022-10-23","2022-10-30","2022-11-06","2022-11-13","2022-11-20","2022-11-27","2022-12-04","2022-12-11","2022-12-18","2022-12-25","2023-01-01","2023-01-08","2023-01-15","2023-01-22","2023-01-29","2023-02-05","2023-02-12","2023-02-19","2023-02-26","2023-02-27","2023-03-05","2023-03-07","2023-03-12","2023-03-19","2023-03-26","2023-04-02","2023-04-09","2023-04-16","2023-04-23","2023-04-30","2023-05-07","2023-05-14","2023-05-21","2023-05-28","2023-06-04","2023-06-11","2023-06-18","2023-06-25","2023-07-02","2023-07-09","2023-07-16","2023-07-23","2023-07-30","2023-08-06","2023-08-13","2023-08-20","2023-08-27","2023-08-28","2023-09-03","2023-09-10","2023-09-17","2023-09-24","2023-10-01","2023-10-08","2023-10-15","2023-10-22","2023-10-29","2023-11-05","2023-11-12","2023-11-19","2023-11-26","2023-12-03","2023-12-10","2023-12-17","2023-12-24","2023-12-31","2024-01-07","2024-01-14","2024-01-21","2024-01-28","2024-02-04","2024-02-11","2024-02-18","2024-02-25","2024-02-28","2024-02-29","2024-03-01","2024-03-03","2024-03-06","2024-03-07","2024-03-10","2024-03-12","2024-03-13","2024-03-14","2024-03-15","2024-03-17","2024-03-24","2024-03-31","2024-04-07","2024-04-14","2024-04-21","2024-04-28","2024-05-05","2024-05-12","2024-05-14","2024-05-19","2024-05-26","2024-06-02","2024-06-09","2024-06-16","2024-06-23","2024-06-30","2024-07-07","2024-07-14","2024-07-21","2024-07-28","2024-08-04","2024-08-11","2024-08-18","2024-08-25","2024-09-01","2024-09-08","2024-09-15","2024-09-22","2024-09-29","2024-10-06","2024-10-13","2024-10-20","2024-10-27","2024-11-03","2024-11-10","2024-11-17","2024-11-24","2024-12-01","2024-12-08","2024-12-13","2024-12-15","2024-12-22","2024-12-29","2025-01-05","2025-01-12","2025-01-19","2025-01-26","2025-02-02","2025-02-09","2025-02-16","2025-02-23","2025-03-02","2025-03-09","2025-03-16","2025-03-23","2025-03-30","2025-04-06","2025-04-13","2025-04-20","2025-04-27","2025-05-04","2025-05-11","2025-05-18","2025-05-25","2025-06-01","2025-06-08","2025-06-15","2025-06-22","2025-06-29","2025-07-06","2025-07-13","2025-07-20","2025-07-27","2025-08-03","2025-08-10","2025-08-12","2025-08-17","2025-08-24","2025-08-31","2025-09-07","2025-09-12","2025-09-14","2025-09-15","2025-09-21","2025-09-28","2025-10-05","2025-10-12","2025-10-19","2025-10-26","2025-11-02","2025-11-09","2025-11-16","2025-11-23","2025-11-30","2025-12-07","2025-12-08","2025-12-10","2025-12-11","2025-12-14","2025-12-15","2025-12-21","2025-12-28","2026-01-04","2026-01-11","2026-01-18","2026-01-25","2026-02-01","2026-02-08","2026-02-15","2026-02-22","2026-03-01","2026-03-04","2026-03-05","2026-03-08","2026-03-09","2026-03-10","2026-03-11","2026-03-12","2026-03-15","2026-03-22","2026-03-29","2026-04-05","2026-04-12","2026-04-19","2026-04-26","2026-05-03","2026-05-10","2026-05-12","2026-05-17","2026-05-24","2026-05-31","2026-06-01","2026-06-03","2026-06-07","2026-06-12","2026-06-14","2026-06-21","2026-06-28","2026-07-05","2026-07-12","2026-07-19","2026-07-26","2026-08-02","2026-08-09","2026-08-16","2026-08-20","2026-08-21","2026-08-23","2026-08-25","2026-08-28","2026-08-30","2026-09-06","2026-09-08","2026-09-13","2026-09-20","2026-09-27","2026-10-04","2026-10-11","2026-10-18","2026-10-25","2026-11-01","2026-11-08","2026-11-15","2026-11-22","2026-11-29","2026-12-06","2026-12-11"];
      var closeC = [51.16,56.48,61.53,62.57,70.68,59.47,64.35,76.91,83.64,90.22,94.43,116.32,116.32,116.32,116.32,132.61,119.73,133.37,134.96,133,157.58,129.73,153.55,172.53,172.53,158.69,152.63,179.23,169.42,161.55,146.04,133.84,124.99,118.55,128.51,135.06,136.31,128.48,150.9,154.73,154.73,165.56,148.76,143.21,130.51,120.17,136.25,150.84,152.05,157.3,166.95,177.72,154.48,159.09,168.12,166.98,153.34,146.64,151.89,147.37,150.68,155.65,170.96,164.64,159.37,158.87,169.28,155.5,155.5,182.67,182.67,165.73,146.92,147.7,155.91,153.84,165.6,154.97,145.89,145.79,152.78,145.2,138.28,145.56,151.28,156.31,166.02,162.8,159.19,155.35,163.86,171.58,175.34,184.32,197.01,194.09,194.09,214.86,215.9,248.21,234.85,261.42,244.84,223.13,220.42,221.19,220.99,222.37,259.48,272.6,291.81,296.53,316,340.56,338.59,367.82,368.3,401.25,384.03,400.18,373.47,372.15,388.02,388.02,388.02,388.02,386.5,386.5,386.5,376.33,376.33,376.33,376.33,376.33,306.08,311.23,333.4,309.65,329.42,326.94,344.8,331.59,288.19,288.19,284.17,304.79,318.57,309.93,292.63,286.02,280.31,305.13,316.44,305.83,299.85,262.61,259.71,241.75,225.07,240.78,198.46,209.09,211.08,239.26,231.51,222.49,210.26,206.88,202.07,237.67,233.39,243.46,246.36,224.06,224.06,230.05,202.94,200.28,196.53,178.02,192.39,194.04,181.98,179.26,168.75,152.68,136.41,132.8,131.61,124.36,125.68,107.54,117.76,123.87,127.29,125.94,113.72,125.71,116.31,111.6,109.88,111.75,106.75,103.79,115.64,123.16,124.11,134.4,114.56,149.65,149.65,146.74,140.01,148.64,146.22,146.22,142.87,142.87,164.62,161.63,171.02,160.2,154.23,165.41,171.55,168.01,159.69,155.79,159.38,180.48,180.48,180.48,180.48,184.64,184.64,207.13,203.95,202.4,243.85,241.86,232.69,208.06,207.8,185.14,176.76,162.95,162.95,162.95,169.85,169.85,169.85,169.85,169.85,186.57,194.8,222.65,210.91,192.65,192.74,186.88,184.14,185.26,185.26,180.27,174.23,200.99,200.99,200.99,203.07,203.07,201.11,186.23,166.3,160.09,147.96,142.45,142.45,136.67,153.46,165.77,165.77,165.77,209.08,209.08,209.08,227.59,223.75,223.75,209.04,175.39,173.78,173.02,183.4,168.34,163.6,157.94,147.93,153.86,129.95,147.01,139.57,130.97];
      var buysC = [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,376.33,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,146.22,null,142.87,null,null,null,null,null,null,null,null,null,null,null,null,180.48,180.48,180.48,null,184.64,null,null,null,null,null,null,null,null,null,null,null,null,null,null,169.85,169.85,169.85,169.85,null,null,null,null,null,null,null,null,null,185.26,null,null,null,null,200.99,null,203.07,null,null,null,null,null,null,null,null,null,null,165.77,165.77,null,209.08,209.08,null,null,223.75,null,null,null,null,null,null,null,null,null,null,null,null,null,null];
      var sellsC = [null,null,null,null,null,null,null,null,null,null,null,null,116.32,116.32,116.32,null,null,null,null,null,null,null,null,null,172.53,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,154.73,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,155.5,null,182.67,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,194.09,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,388.02,388.02,388.02,null,386.5,386.5,null,376.33,376.33,376.33,376.33,null,null,null,null,null,null,null,null,null,288.19,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,224.06,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,149.65,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,180.48,null,null,null,null,null,null,null,null,null,null,null,null,null,162.95,162.95,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,200.99,200.99,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null];
      var CLUSTERS = [{"s": "2022-03-09", "e": "2022-03-11", "strong": true}, {"s": "2023-02-27", "e": "2023-03-07", "strong": true}, {"s": "2024-02-28", "e": "2024-03-15", "strong": true}];
      var MONTHS4 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      function fmtDate4(l) { var p = l.split('-'); return MONTHS4[+p[1]-1] + ' ' + (+p[2]) + ', ' + p[0]; }
      function triC(color, up) { return caminaArrow(color, up); }
      var circlePlugin = {
        id: 'clusterCircles',
        afterDatasetsDraw: function (ch) {
          var x = ch.scales.x, y = ch.scales.y, c = ch.ctx;
          CLUSTERS.forEach(function (k) {
            var L = ch.data.labels, ln = ch.data.datasets[0].data;
            var i0 = -1, i1 = -1, i;
            for (i = 0; i < L.length; i++) { if (L[i] >= k.s) { i0 = i; break; } }
            for (i = L.length - 1; i >= 0; i--) { if (L[i] <= k.e) { i1 = i; break; } }
            if (i0 < 0 || i1 < i0) return;
            var lo = Infinity, hi = -Infinity;
            for (i = i0; i <= i1; i++) { if (ln[i] != null) { lo = Math.min(lo, ln[i]); hi = Math.max(hi, ln[i]); } }
            var xa = x.getPixelForValue(i0), xb = x.getPixelForValue(i1), ya = y.getPixelForValue(hi), yb = y.getPixelForValue(lo);
            var rx = Math.max((xb - xa) / 2 + 28, 26), ry = Math.max((yb - ya) / 2 + 32, 30);
            c.save(); c.beginPath(); c.ellipse((xa + xb) / 2, (ya + yb) / 2, rx, ry, 0, 0, Math.PI * 2);
            c.lineWidth = k.strong ? 3.5 : 2; c.strokeStyle = '#DC2626'; c.stroke(); c.restore();
          });
        }
      };
      var chart = new Chart(ctx, {
        type: 'line',
        data: { labels: labelsC, datasets: [
          { label: 'AMR Close', data: closeC, borderColor: '#111315', borderWidth: 2.2, pointRadius: 0,
            cubicInterpolationMode: 'monotone', spanGaps: true },
          { label: 'Sell', data: sellsC, pointRadius: sellsC.map(function (v) { return v != null ? 8 : 0; }),
            pointStyle: triC(RED, false), backgroundColor: RED, borderColor: '#FFFFFF', borderWidth: 1, showLine: false },
          { label: 'Buy',  data: buysC,  pointRadius: buysC.map(function (v) { return v != null ? 8 : 0; }),
            pointStyle: triC(BLUE, true), backgroundColor: BLUE, borderColor: '#FFFFFF', borderWidth: 1, showLine: false }
        ] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false },
            tooltip: {
              backgroundColor: '#FFFFFF', borderColor: '#D4D4CC', borderWidth: 1,
              titleColor: '#111315', bodyColor: '#4B525A', bodyFont: { family: MONO, size: 11 },
              filter: function (item) { return item.parsed.y != null; },
              callbacks: {
                title: function (items) { var l = items[0] && items[0].label; return l ? fmtDate4(l) : ''; },
                label: function (c) { return c.dataset.label + '  $' + c.parsed.y.toFixed(2); }
              }
            } },
          scales: {
            x: { type: 'category', grid: { color: FAINT_GRID }, border: { display: false },
                 ticks: { color: '#4B525A', maxTicksLimit: 9, font: { family: MONO, size: 10 }, autoSkipPadding: 30,
                          callback: function (v) { var l = this.getLabelForValue(v); return l ? fmtDate4(l) : ''; } } },
            y: { grid: { color: FAINT_GRID }, border: { display: false },
                 ticks: { color: '#4B525A', font: { family: MONO, size: 10 }, callback: function (v) { return '$' + v; } } }
          },
          layout: { padding: { left: 2, right: 10, top: 14, bottom: 6 } }
        },
        plugins: [circlePlugin]
      });
      chart.$full = { labels: labelsC.slice(), sets: [closeC.slice(), sellsC.slice(), buysC.slice()] };
      function applyRangeC(years) {
        var last = chart.$full.labels[chart.$full.labels.length - 1];
        var d = new Date(last + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - years);
        var cut = d.toISOString().slice(0, 10), i = 0;
        for (; i < chart.$full.labels.length; i++) { if (chart.$full.labels[i] >= cut) break; }
        chart.data.labels = chart.$full.labels.slice(i);
        chart.data.datasets.forEach(function (ds, k) {
          ds.data = chart.$full.sets[k].slice(i);
          if (k > 0) ds.pointRadius = ds.data.map(function (v) { return v != null ? 8 : 0; });
        });
        chart.update();
      }
      var rbarC = document.getElementById('amr-range');
      if (rbarC) rbarC.addEventListener('click', function (e) {
        var b = e.target.closest('.fbtn'); if (!b) return;
        rbarC.querySelectorAll('.fbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
        applyRangeC(+b.dataset.years);
      });
      applyRangeC(3);
      return chart;
    });

  }

  function draw(id, fn) {
    var el = document.getElementById(id);
    if (el) { try { fn(el.getContext('2d')); } catch (e) { if (window.console) console.warn(id, e); } }
  }
  function seq(n) { var a = []; for (var i = 0; i < n; i++) a.push(i % 10 === 0 ? 'W' + (i / 10 + 1) : ''); return a; }
  function round2(x) { return Math.round(x * 100) / 100; }

  /* --------------------------- scroll reveals ------------------------------- */

  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 }) : null;
  document.querySelectorAll('.rise').forEach(function (el) {
    if (io) io.observe(el); else el.classList.add('in');
  });

  /* --------------------- holdings example switcher -------------------------- */

  var hs = document.getElementById('holdings-switch');
  if (hs) {
    var hsCap = document.getElementById('holdings-caption');
    var HS = {
      cook: {
        src: 'assets/cook-holdings.png',
        alt: 'Tim Cook\u2019s actual holdings over time at Apple, three-year view: roughly 3.2 million shares held steadily while their value rose with the share price',
        cap: 'Director Timothy Cook of Apple has owned roughly 3.2 million shares of company stock throughout the last three years. The value of his holdings have increased overall due to share price appreciation, and his occasional sales barely made a dent.'
      },
      eidson: {
        src: 'assets/eidson-holdings.png',
        alt: 'C. Andrew Eidson\u2019s actual holdings over time at AMR, three-year view: $24M held in February 2024, 80% sold within a month',
        cap: 'CEO Andrew Eidson of Alpha Metallurgical Resources $AMR held $24 million in company stock in February 2024, sold 80% of it in a month, and has held only $1\u20132 million in stock ever since: this is insider dumping.'
      }
    };
    // Both screenshots live in the DOM at once; a click only toggles which is
    // visible, so no decode/repaint delay stands between click and chart.
    var hsImg = document.getElementById('holdings-shot');
    var hsImg2 = document.getElementById('holdings-shot-2');
    var hsImgs = { cook: hsImg, eidson: hsImg2 };
    // Pre-decode both images up front so the first swap is instant too.
    [hsImg, hsImg2].forEach(function (im) {
      if (im && im.decode) im.decode().catch(function () {});
      if (im && im.complete === false) im.addEventListener('load', function () { if (im.decode) im.decode().catch(function () {}); });
    });
    hs.querySelectorAll('.fbtn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        hs.querySelectorAll('.fbtn').forEach(function (b) { b.classList.remove('on'); });
        btn.classList.add('on');
        var d = HS[btn.getAttribute('data-shot')];
        if (!d) return;
        Object.keys(hsImgs).forEach(function (k) {
          hsImgs[k].classList.toggle('holdings-hidden', k !== btn.getAttribute('data-shot'));
        });
        hsCap.textContent = d.cap;
      });
    });
  }

  /* ---------------------------- pre-launch form ----------------------------- */

  var plForm = document.getElementById('prelaunch-form');
  var plEmails = [];
  if (plForm) {
    var plNote = document.getElementById('prelaunch-note');
    plForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = plForm.querySelector('input[type="email"]');
      var val = (input.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        plNote.textContent = 'That doesn\u2019t look like an email address.';
        plNote.classList.remove('ok');
        input.focus();
        return;
      }
      if (plEmails.indexOf(val) === -1) plEmails.push(val);
      /* Ad tracking: tell Google Tag Manager a valid signup happened. */
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'signup_complete', signup_page: location.pathname });
      var plQs = new URLSearchParams(location.search);
      /* Static site: relay the signup through FormSubmit so admin@camina.io
         gets an email with subject "PreLaunch". The first-ever submission
         sends FormSubmit an activation email to admin@camina.io that must be
         confirmed once; afterwards every signup arrives immediately. */
      /* Tag the signup with the page it came from (index, I, II, ...) read from
         the URL filename, so demand per price tier can be tallied from the
         emails' subject line and body. */
      var plPage = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/i, '') || 'index';
      fetch('https://formsubmit.co/ajax/admin@camina.io', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: 'PreLaunch — ' + plPage, PreLaunch: 'PreLaunch', Page: plPage, Subscriber: val,
          Source: plQs.get('utm_source') || (plQs.get('gclid') ? 'google' : 'direct'),
          Campaign: plQs.get('utm_campaign') || '',
          Gclid: plQs.get('gclid') || ''
        })
      }).catch(function () { /* keep the upbeat confirmation either way */ });
      plNote.textContent = 'You\u2019re on the list. Watch your inbox in January.';
      plNote.classList.add('ok');
      input.value = '';
    });
  }

  /* ------------------- Kelcy Warren's Transactions Record ------------------
     REAL rows from his live camina.io page (all 31 of his trades, with the
     forward close-to-close returns the site computes), rendered exactly the
     way the site's own table renders them, with the same filter tabs. */

  var WARREN_TX = [{"date":"2026-11-27","kind":"buy","type":"P-PURCHASE","shares":600000,"price":18.94,"value":11364000,"owned":631009526,"close":18.81,"r6m":null,"r1y":null,"r2y":null,"r3y":null},{"date":"2026-11-25","kind":"buy","type":"P-PURCHASE","shares":400000,"price":18.63,"value":7452000,"owned":630409526,"close":18.79,"r6m":null,"r1y":null,"r2y":null,"r3y":null},{"date":"2026-08-19","kind":"buy","type":"P-PURCHASE","shares":647968,"price":21.26,"value":13775799.680000002,"owned":630009526,"close":21.06,"r6m":null,"r1y":null,"r2y":null,"r3y":null},{"date":"2026-08-18","kind":"buy","type":"P-PURCHASE","shares":352032,"price":21.27,"value":7487720.64,"owned":629361558,"close":21.3,"r6m":null,"r1y":null,"r2y":null,"r3y":null},{"date":"2026-05-08","kind":"award","type":"A-AWARD","shares":1109279,"price":19.8327,"value":21999997.623299997,"owned":629009526,"close":19.15,"r6m":-0.002920705494956599,"r1y":null,"r2y":null,"r3y":null},{"date":"2025-11-20","kind":"buy","type":"P-PURCHASE","shares":1000000,"price":16.81,"value":16810000,"owned":627900247,"close":16.6,"r6m":0.22620324866804964,"r1y":0.12114411684651682,"r2y":null,"r3y":null},{"date":"2025-11-19","kind":"buy","type":"P-PURCHASE","shares":1000000,"price":16.95,"value":16950000,"owned":626900247,"close":16.8,"r6m":0.22635746332933948,"r1y":0.13734823729204781,"r2y":null,"r3y":null},{"date":"2025-08-20","kind":"buy","type":"P-PURCHASE","shares":1350000,"price":17.36,"value":23436000,"owned":625900247,"close":17.27,"r6m":0.1029546742432268,"r1y":0.22498710404847744,"r2y":null,"r3y":null},{"date":"2025-08-19","kind":"buy","type":"P-PURCHASE","shares":650000,"price":17.3,"value":11245000,"owned":624550247,"close":17.48,"r6m":0.08644192385000493,"r1y":0.20481054626510886,"r2y":null,"r3y":null},{"date":"2024-08-12","kind":"buy","type":"P-PURCHASE","shares":3000000,"price":15.68,"value":47040000,"owned":623900247,"close":15.66,"r6m":0.26512770053361434,"r1y":0.11018615315398628,"r2y":0.3340846592505027,"r3y":null},{"date":"2024-06-17","kind":"award","type":"A-AWARD","shares":600000,"price":15.32,"value":9192000,"owned":620900247,"close":15.34,"r6m":0.2165419289312318,"r1y":0.1626135251263019,"r2y":0.22492420461207652,"r3y":null},{"date":"2023-11-07","kind":"buy","type":"P-PURCHASE","shares":1000000,"price":13.33,"value":13330000,"owned":620300247,"close":13.21,"r6m":0.2183543833270769,"r1y":0.3099338855304825,"r2y":0.24346800751710407,"r3y":0.44495788043502804},{"date":"2023-11-06","kind":"buy","type":"P-PURCHASE","shares":1000000,"price":13.53,"value":13530000,"owned":619300247,"close":13.45,"r6m":0.19420192949961357,"r1y":0.2753732288965447,"r2y":0.2554940229592739,"r3y":0.4069463499930488},{"date":"2023-08-21","kind":"buy","type":"P-PURCHASE","shares":1150000,"price":13,"value":14950000,"owned":618300247,"close":13.19,"r6m":0.11363405220561251,"r1y":0.20061186848069168,"r2y":0.3346605431424843,"r3y":0.6028072686892445},{"date":"2023-08-18","kind":"buy","type":"P-PURCHASE","shares":1100000,"price":12.95,"value":14245000,"owned":617150247,"close":13.02,"r6m":0.12896498709706417,"r1y":0.26299203752319156,"r2y":0.334169075189904,"r3y":0.6354023532798481},{"date":"2023-08-17","kind":"buy","type":"P-PURCHASE","shares":750000,"price":12.93,"value":9697500,"owned":616050247,"close":12.8,"r6m":0.14887686332558014,"r1y":0.28526778691859844,"r2y":0.3577001942208,"r3y":0.6435464895198986},{"date":"2023-05-24","kind":"buy","type":"P-PURCHASE","shares":350000,"price":12.76,"value":4466000,"owned":615300247,"close":12.72,"r6m":0.07886014746478587,"r1y":0.21983612449184875,"r2y":0.4112054324990446,"r3y":0.5319655763013642},{"date":"2023-05-23","kind":"buy","type":"P-PURCHASE","shares":400000,"price":12.78,"value":5112000,"owned":614950247,"close":12.73,"r6m":0.07744096485724605,"r1y":0.1963201463717481,"r2y":0.39941097209936793,"r3y":0.5299503578262488},{"date":"2023-05-22","kind":"buy","type":"P-PURCHASE","shares":750000,"price":12.79,"value":9592500,"owned":614550247,"close":12.68,"r6m":0.10072418166470043,"r1y":0.234901999191236,"r2y":0.40892760119388405,"r3y":0.5842317364116705},{"date":"2023-05-15","kind":"buy","type":"P-PURCHASE","shares":1000000,"price":12.49,"value":12490000,"owned":613800247,"close":12.57,"r6m":0.07937002563627793,"r1y":0.2657757722625893,"r2y":0.4379201314875272,"r3y":0.60496337619101},{"date":"2023-05-12","kind":"buy","type":"P-PURCHASE","shares":500000,"price":12.27,"value":6135000,"owned":612800247,"close":12.24,"r6m":0.06412448616560606,"r1y":0.28976225004367784,"r2y":0.42041149982687465,"r3y":0.6182143573471275},{"date":"2023-02-23","kind":"buy","type":"P-PURCHASE","shares":1660602,"price":13.05,"value":21670856.1,"owned":612300247,"close":13.18,"r6m":-0.018359779770727558,"r1y":0.12243070516855403,"r2y":0.4419175367075958,"r3y":0.42974209178989375},{"date":"2023-02-22","kind":"buy","type":"P-PURCHASE","shares":1339398,"price":12.99,"value":17398780.02,"owned":610639645,"close":13.04,"r6m":-0.0034180382341503224,"r1y":0.15156499146510005,"r2y":0.4571082288637771,"r3y":0.4448045148662554},{"date":"2022-11-23","kind":"buy","type":"P-PURCHASE","shares":1300000,"price":12.39,"value":16107000,"owned":609300247,"close":12.45,"r6m":0.022581949956303804,"r1y":0.10177168280652404,"r2y":0.5200985694331177,"r3y":0.33538955891165645},{"date":"2022-11-22","kind":"buy","type":"P-PURCHASE","shares":500000,"price":12.36,"value":6180000,"owned":608000247,"close":12.57,"r6m":0.008585445170594674,"r1y":0.11017438877433028,"r2y":0.5101130662042304,"r3y":0.32280103787831727},{"date":"2022-11-08","kind":"buy","type":"P-PURCHASE","shares":1045000,"price":12.35,"value":12905750,"owned":607500247,"close":12.18,"r6m":0.005755062342300388,"r1y":0.06345899351352213,"r2y":0.4067175992897454,"r3y":0.38729248463067734},{"date":"2022-11-07","kind":"buy","type":"P-PURCHASE","shares":155000,"price":12.38,"value":1918900.0000000002,"owned":606455247,"close":12.38,"r6m":-0.01022781563885966,"r1y":0.06729343308061164,"r2y":0.3980838337964536,"r3y":0.3271452386688378},{"date":"2022-09-13","kind":"buy","type":"P-PURCHASE","shares":571253,"price":11.85,"value":6769348.05,"owned":606300247,"close":11.63,"r6m":0.05192762647705651,"r1y":0.16550645629352778,"r2y":0.38445413917339866,"r3y":0.5068946452393632},{"date":"2022-09-12","kind":"buy","type":"P-PURCHASE","shares":2428747,"price":12.04,"value":29242113.88,"owned":605728994,"close":12.06,"r6m":0.014529814331575075,"r1y":0.13788987679320708,"r2y":0.32236261821459644,"r3y":0.4574748528967185},{"date":"2022-08-09","kind":"buy","type":"P-PURCHASE","shares":1591092,"price":10.94,"value":17406546.48,"owned":603300247,"close":11.04,"r6m":0.15368242806058108,"r1y":0.18549330018071952,"r2y":0.4120147672637815,"r3y":0.5527534574631654},{"date":"2022-08-08","kind":"buy","type":"P-PURCHASE","shares":1158908,"price":10.93,"value":12666864.44,"owned":601709155,"close":10.85,"r6m":0.1740606594790588,"r1y":0.20078461214070709,"r2y":0.5042196744400864,"r3y":0.611930372736103}];

  (function () {
    var tbody = document.getElementById('warren-tx');
    var bar = document.getElementById('warren-tx-filters');
    if (!tbody || !bar) return;
    var MONTHS3 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    function fmtDMY(d) { return MONTHS3[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4); }
    function fmtUSD(v) { return v == null ? null : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function fmtShares(v) { return v == null ? null : Number(v).toLocaleString('en-US'); }
    function fmtCompact(v) {
      if (v == null) return null;
      var a = Math.abs(v);
      if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
      if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
      if (a >= 1e3 && Math.round(a / 1e3) < 1000) return '$' + (v / 1e3).toFixed(0) + 'K';
      if (a >= 1e3) return '$' + (v / 1e6).toFixed(1) + 'M';
      return '$' + v.toFixed(0);
    }
    function pctCell(v) {
      if (v == null) return '<span class="na">N/A</span>';
      var p = v * 100;
      return '<span class="' + (p >= 0 ? 'r-pos' : 'r-neg') + '">' + (p >= 0 ? '+' : '') + p.toFixed(1) + '%</span>';
    }
    function kindLabel(ty) {
      return { 'F-INKIND': 'Taxes withheld', 'A-AWARD': 'Award', 'M-EXEMPT': 'Option exercise', 'G-GIFT': 'Gift',
               'J-OTHER': 'Other', 'J-PLACEMENT': 'Subscription', 'J-DRIP': 'Reinvestment', 'C-CONVERSION': 'B&rarr;A convert' }[ty] || ty;
    }
    function rowHtml(t) {
      var pill = t.kind === 'buy' ? '<span class="pill buy">Buy</span>'
               : t.kind === 'sell' ? '<span class="pill sell">Sell</span>'
               : '<span class="pill dim">' + kindLabel(t.type).replace('Taxes withheld', 'Taxes<br>withheld').replace('Option exercise', 'Option<br>exercise') + '</span>';
      var dimCls = (t.kind === 'buy' || t.kind === 'sell') ? '' : ' class="dim-row"';
      var noMoney = (t.kind === 'award' || t.type === 'M-EXEMPT' || t.type === 'F-INKIND');
      var price = noMoney ? '<span class="na">&mdash;</span>' : (fmtUSD(t.price) == null ? '<span class="na">&mdash;</span>' : fmtUSD(t.price));
      var value = (noMoney || (t.kind !== 'buy' && t.kind !== 'sell' && !t.value)) ? '<span class="na">&mdash;</span>' : (fmtCompact(t.value) == null ? '<span class="na">&mdash;</span>' : fmtCompact(t.value));
      var ownPx = t.price || t.close;
      var owned = t.owned != null
        ? '<span class="r-own">' + fmtShares(t.owned) + '</span><span class="r-own-sub">(' + (ownPx ? fmtCompact(t.owned * ownPx) : '&mdash;') + ')</span>'
        : '<span class="na">&mdash;</span>';
      var fwd;
      if (t.kind === 'buy' || t.kind === 'sell') {
        fwd = [t.r6m, t.r1y, t.r2y, t.r3y].map(function (v) {
          return v == null ? '<td><span class="na">' + (t.close == null ? '&mdash;' : 'Too new.') + '</span></td>' : '<td>' + pctCell(v) + '</td>';
        }).join('');
      } else {
        fwd = '<td><span class="na">&mdash;</span></td>'.repeat(4);
      }
      return '<tr' + dimCls + '><td class="r-date">' + fmtDMY(t.date) + '</td><td>' + pill + '</td>' +
        '<td class="r-num">' + (fmtShares(t.shares) == null ? '<span class="na">&mdash;</span>' : fmtShares(t.shares)) + '</td>' +
        '<td class="r-num">' + price + '</td><td class="r-num">' + value + '</td><td>' + owned + '</td>' + fwd + '</tr>';
    }
    function render(f, loadWindow) {
      var list = WARREN_TX;
      if (f === 'disc') list = WARREN_TX.filter(function (t) { return t.kind === 'buy' || t.kind === 'sell'; });
      if (loadWindow) list = list.filter(function (t) { return t.date >= '2024-08-12' && t.date <= '2025-11-20'; });
      else if (f === 'buy') list = WARREN_TX.filter(function (t) { return t.kind === 'buy'; });
      else if (f === 'sell') list = WARREN_TX.filter(function (t) { return t.kind === 'sell'; });
      else if (f === 'other') list = WARREN_TX.filter(function (t) { return t.kind !== 'buy' && t.kind !== 'sell'; });
      tbody.innerHTML = list.map(rowHtml).join('');
    }
    render('disc', true);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('.fbtn'); if (!b) return;
      bar.querySelectorAll('.fbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
      render(b.dataset.f);
    });
  })();

})();
