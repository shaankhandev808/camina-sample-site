/* mobile.js: TDW Mobile. (1) Menu drawer built from the page's own navigation. (2) Every data table is shown as stacked cards:
   the first cell is the title, the remaining cells are label/value pairs, using the table's own header labels.
   Original tables stay in the DOM (hidden) so the page scripts keep working. Cards are added in batches as the user scrolls. */
(function () {
  const CH = 30;
  /* ---------- menu ---------- */
  function menu() {
    const bar = document.querySelector('.topbar .wrap'), nav = document.querySelector('.topnav');
    if (!bar || !nav || bar.querySelector('.m-menu-btn')) return;
    const btn = document.createElement('button'); btn.className = 'm-menu-btn'; btn.type = 'button'; btn.textContent = 'Menu'; btn.setAttribute('aria-expanded', 'false');
    const dr = document.createElement('div'); dr.className = 'm-drawer'; dr.innerHTML = nav.innerHTML;
    bar.appendChild(btn); document.body.appendChild(dr);
    const set = o => { dr.classList.toggle('open', o); btn.setAttribute('aria-expanded', o); btn.textContent = o ? 'Close' : 'Menu'; document.body.classList.toggle('m-lock', o); };
    btn.addEventListener('click', () => set(!dr.classList.contains('open')));
    dr.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  }
  /* ---------- tables to cards ---------- */
  const RET = /^\+\d+\s*(mo|yr)$/i;
  function headers(table) {
    const rows = [...table.querySelectorAll('thead tr')]; const cols = []; const span = [];
    rows.forEach((tr, r) => { let c = 0; [...tr.children].forEach(th => {
      while (span[c] > 0) { span[c]--; c++; }
      const cs = +th.colSpan || 1, rs = +th.rowSpan || 1; const txt = th.textContent.replace(/\s+/g, ' ').trim();
      for (let k = 0; k < cs; k++) { cols[c + k] = cols[c + k] || {}; if (r === 0 && rows.length > 1 && cs > 1) cols[c + k].grp = txt; else cols[c + k].label = txt; if (rs > 1) span[c + k] = rs - 1; }
      c += cs; }); });
    return cols;
  }
  /* fixes the list height to exactly n cards (measured), the remaining cards scroll inside it */
  function setLimit(host, n) {
    host.classList.add('m-limit');
    const run = () => { if (host.querySelector('.m-card.open')) return; const cs = host.querySelectorAll(':scope > .m-card');
      if (cs.length <= n) { host.style.maxHeight = ''; return; }
      host.style.maxHeight = (cs[n].offsetTop - cs[0].offsetTop + 1) + 'px'; };
    run(); requestAnimationFrame(run); if (!host._lim) { host._lim = 1; window.addEventListener('load', run); window.addEventListener('resize', run); if (document.fonts && document.fonts.ready) document.fonts.ready.then(run); }
  }
  function build(table, host) {
    const cols = headers(table); let trs = [...table.querySelectorAll('tbody tr')]; host.innerHTML = '';
    /* drop-down above a list of cards: trade year (default All Years) or insider name (default the first); only the chosen entry is shown */
    const tb0 = table.querySelector('tbody'), tbId = tb0 && tb0.id;
    const inGrp = table.closest('#weakCards, #strengthCards');
    const nameOf = td => { const c = td.cloneNode(true); c.querySelectorAll('.role, .weak-sub').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const SEL = tbId === 'companyPerf' ? { label: 'Trade year', keyOf: tr => tr.children[0].textContent.trim() }
      : tbId === 'insiderPerf' ? { label: 'Insider', keyOf: tr => nameOf(tr.children[0]) }
      : inGrp ? { label: 'Insider', group: true, keyOf: tr => nameOf(tr.children[0]) } : null;
    if (SEL) {
      let gk = null; const keys = trs.map(tr => { if (SEL.group) { if (tr.classList.contains('weak-head')) gk = SEL.keyOf(tr); return gk; } return SEL.keyOf(tr); });
      const names = keys.filter((k, n) => keys.indexOf(k) === n);
      let bar = host.previousElementSibling && host.previousElementSibling.classList.contains('m-yearbar') ? host.previousElementSibling : null;
      if (!bar) { bar = document.createElement('div'); bar.className = 'm-yearbar'; bar.innerHTML = '<label>' + SEL.label + ' <select class=\"inline-sel\" aria-label=\"' + SEL.label + '\"></select></label>'; host.parentNode.insertBefore(bar, host); bar.querySelector('select').addEventListener('change', () => { host.dataset.year = bar.querySelector('select').value; build(table, host); }); }
      const sel = bar.querySelector('select'); const ordered = names.filter(n => n === 'All Years').concat(names.filter(n => n !== 'All Years'));
      if (sel.options.length !== ordered.length || ordered.some((n, k) => sel.options[k].value !== n)) { sel.innerHTML = ordered.map(n => '<option>' + n + '</option>').join(''); if (!ordered.includes(host.dataset.year)) host.dataset.year = ordered[0] || ''; }
      sel.value = host.dataset.year; trs = trs.filter((tr, n) => keys[n] === host.dataset.year);
    }
    /* number of cards visible at once: 8 for Recent Transactions, 2 for each cluster table; the rest scroll inside the list */
    const limit = tbId === 'txTable' ? 5 : table.closest('#clusterBuys, #clusterSells') ? 2 : inGrp ? 5 : 0;   /* weakness and strength: the insider's heading plus 4 transactions */
    const hasInsider = cols[0] && /^insider$/i.test(cols[0].label || '');
    const isTx = hasInsider && cols.some(h => /^type$/i.test(h.label || '')) && cols.some(h => /^shares$/i.test(h.label || ''));
    const txCard = tr => {
      /* Compact transaction row: name, date, type, shares at price and value on two lines; tap to open role, owned after and % changes. */
      const g = {}; [...tr.children].forEach((td, k) => { g[(cols[k] && cols[k].label || '').toLowerCase()] = td; });
      const nameTd = g['insider']; const clone = nameTd.cloneNode(true); const roleEl = clone.querySelector('.role'); const roleHtml = roleEl ? roleEl.innerHTML : '';
      if (roleEl) roleEl.remove(); else { /* role may follow a line break */ }
      const nm = clone.textContent.trim(); const d = document.createElement('div'); d.className = 'm-card m-tx' + (tr.classList.contains('cl-buy') ? ' cl-buy' : tr.classList.contains('cl-sell') ? ' cl-sell' : ''); d.setAttribute('role', 'button'); d.tabIndex = 0;
      const role = roleHtml || (nameTd.textContent.trim().slice(nm.length).trim());
      const rets = ['+6 mo', '+1 yr', '+2 yr', '+3 yr'].map(l => '<div><span class="m-k">' + l + '</span><span class="m-v">' + (g[l.toLowerCase()] ? g[l.toLowerCase()].innerHTML : '') + '</span></div>').join('');
      d.innerHTML = '<div class="tx-1"><span class="tx-name">' + nm + '</span><span class="tx-date">' + g['date'].textContent.trim() + '</span></div>' +
        '<div class="tx-2">' + g['type'].innerHTML + '<span class="tx-sp">' + g['shares'].textContent.trim() + ' shares at ' + g['price'].textContent.trim() + '</span><span class="tx-val">' + g['value'].textContent.trim() + '</span></div>' +
        '<div class="tx-more"><div class="tx-role">' + role + '</div><div class="tx-own"><span class="m-k">Owned after</span><span class="m-v">' + g['owned after'].innerHTML + '</span></div><div class="m-ret">' + rets + '</div></div>';
      const tg = () => d.classList.toggle('open');
      d.addEventListener('click', tg); d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } });
      return d;
    };
    const isCl = !isTx && cols.some(h => /^participants$/i.test(h.label || ''));
    const clCard = tr => {
      /* Compact cluster row: dates and type on top, participants as one line, trades / average price / total value, % change strip. */
      const g = {}; [...tr.children].forEach((td, k) => { g[(cols[k] && cols[k].label || '').toLowerCase()] = td; });
      const pc = g['participants']; const cnt = pc.querySelector('span') ? pc.querySelector('span').textContent.trim() : '';
      const names = [...pc.querySelectorAll('span')].slice(1).map(s => s.textContent.trim()).join(', ');
      const rets = ['+6 mo', '+1 yr', '+2 yr', '+3 yr'].map(l => '<div><span class="m-k">' + l + '</span><span class="m-v">' + (g[l.toLowerCase()] ? g[l.toLowerCase()].innerHTML : '') + '</span></div>').join('');
      const d = document.createElement('div'); d.className = 'm-card m-cl';
      d.innerHTML = '<div class="tx-1"><span class="tx-name">' + g['transaction dates'].textContent.trim() + '</span>' + g['type'].innerHTML + '</div>' +
        '<div class="cl-who">' + cnt + ': ' + names + '</div>' +
        '<div class="cl-nums">' + g['trades'].textContent.trim() + ' trades · avg ' + g['avg price'].textContent.trim() + ' · ' + g['total value'].textContent.trim() + '</div><div class="m-ret">' + rets + '</div>';
      return d;
    };
    const isInf = !isTx && !isCl && cols.length === 7 && /^no\.?$/i.test(cols[0].label || '') && cols.some(h => /^date$/i.test(h.label || ''));
    const infCard = tr => {
      /* Compact inflection row: number, date and type on one line, % change strip below. */
      const g = [...tr.children]; const lab = ['+6 mo', '+1 yr', '+2 yr', '+3 yr'];
      const rets = lab.map((l, k) => '<div><span class="m-k">' + l + '</span><span class="m-v">' + g[3 + k].innerHTML + '</span></div>').join('');
      const d = document.createElement('div'); d.className = 'm-card m-cl';
      d.innerHTML = '<div class="tx-1"><span class="tx-name">' + g[1].textContent.trim() + '</span><span class="tx-date">' + g[2].textContent.trim() + '</span></div><div class="m-ret">' + rets + '</div>';
      return d;
    };
    const isWk = !isTx && cols.some(h => /^price$/i.test(h.label || '')) && cols.some(h => /^measure$/i.test(h.label || ''));
    const wkCard = tr => {
      /* Compact weakness/strength trade row: date and measure on top, price and value below, % change strip last. */
      if (tr.classList.contains('weak-head')) return card(tr);
      const g = {}; [...tr.children].forEach((td, k) => { g[(cols[k] && cols[k].label || '').toLowerCase()] = td; });
      const first = tr.children[0]; const d = document.createElement('div'); d.className = 'm-card m-wk';
      const rets = ['+6 mo', '+1 yr', '+2 yr', '+3 yr'].map(l => '<div><span class="m-k">' + l + '</span><span class="m-v">' + (g[l.toLowerCase()] ? g[l.toLowerCase()].innerHTML : '') + '</span></div>').join('');
      d.innerHTML = '<div class="tx-1"><span class="tx-name">' + first.textContent.trim() + '</span><span class="wk-ms">' + g['measure'].textContent.trim() + '</span></div>' +
        '<div class="tx-2"><span class="tx-sp">' + g['price'].textContent.trim() + '</span><span class="tx-val">' + g['value'].textContent.trim() + '</span></div><div class="m-ret">' + rets + '</div>';
      return d;
    };
    const card = tr => {
      const cells = [...tr.children]; const d = document.createElement('div'); d.className = 'm-card' + (tr.classList.contains('weak-head') ? ' m-weak-head' : '') + (tr.classList.contains('cohort-total') ? ' m-total' : '');
      let c = 0; const items = [];
      cells.forEach(td => { const cs = +td.colSpan || 1; items.push({ td, c, cs, h: cols[c] || {} }); c += cs; });
      const top = document.createElement('div'); top.className = 'm-top'; const ttl = document.createElement('div'); ttl.className = 'm-title';
      const first = items[0]; let tHtml = first.td.innerHTML;
      /* when the insider is already chosen in the drop-down, the card does not repeat the name and role */
      if (SEL && SEL.label === 'Insider') { const sub = first.td.querySelector('.weak-sub'); tHtml = sub ? '<div class="weak-sub">' + sub.innerHTML.replace(/^[^·]*·\s*/, '') + '</div>' : ''; }
      if (tHtml) { ttl.innerHTML = tHtml; top.appendChild(ttl); }
      const rest = items.slice(1); const meta = [];
      if (cols.some(h => /^type$/i.test(h.label || '')) && cols.some(h => /^date$/i.test(h.label || ''))) {
        const di = hasInsider ? rest.findIndex(x => /^date$/i.test(x.h.label)) : -1;
        const ti = rest.findIndex(x => /^type$/i.test(x.h.label));
        if (ti >= 0) { const t = rest.splice(ti, 1)[0]; meta.push('<span>' + t.td.innerHTML + '</span>'); }
        if (di >= 0) { const t = rest.splice(rest.findIndex(x => /^date$/i.test(x.h.label)), 1)[0]; meta.unshift('<span class="m-date">' + t.td.textContent + '</span>'); }
      }
      if (meta.length) { const m = document.createElement('div'); m.className = 'm-meta'; m.innerHTML = meta.join(''); top.appendChild(m); }
      if (top.children.length) d.appendChild(top);
      let grp = null, kv = null, ret = null;
      rest.forEach(x => {
        const lab = x.h.label || ''; const html = x.td.innerHTML.trim(); const txt = x.td.textContent.trim();
        if (x.cs > 1) return;
        if (x.h.grp && x.h.grp !== grp) { grp = x.h.grp; kv = ret = null; const g = document.createElement('div'); g.className = 'm-grp'; g.textContent = grp; d.appendChild(g); }
        if (!txt && !html) return;
        const isRet = RET.test(lab);
        const box = isRet ? (ret || (ret = Object.assign(document.createElement('div'), { className: 'm-ret' }))) : (kv || (kv = Object.assign(document.createElement('div'), { className: 'm-kv' })));
        if (!box.parentNode) d.appendChild(box);
        const cellEl = document.createElement('div'); if (!isRet && x.td.querySelector('br') && txt.length > 28) cellEl.className = 'm-wide';
        cellEl.innerHTML = '<span class="m-k">' + lab.replace(/^n$/i, 'Trades') + '</span><span class="m-v">' + html + '</span>'; box.appendChild(cellEl);
      });
      return d;
    };
    let i = 0; const more = document.createElement('button'); more.className = 'm-more'; more.type = 'button';
    const next = () => { const end = Math.min(trs.length, i + CH); for (; i < end; i++) host.insertBefore((isTx ? txCard : isCl ? clCard : isInf ? infCard : isWk ? wkCard : card)(trs[i]), more.parentNode === host ? more : null); more.textContent = 'Show more (' + (trs.length - i) + ')'; if (i >= trs.length) more.remove(); else host.appendChild(more); if (limit) setLimit(host, limit); };
    more.addEventListener('click', next);
    if (!trs.length) { host.style.display = 'none'; return; } host.style.display = ''; next();
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && i < trs.length) next(); }, { rootMargin: '600px 0px' }); io.observe(more); host._io = io; }
  }
  function bind(table) {
    if (table.dataset.m) return; table.dataset.m = '1';
    const host = document.createElement('div'); host.className = 'm-cards';
    const anchor = table.closest('.table-scroll') || table; anchor.parentNode.insertBefore(host, anchor.nextSibling);
    /* a caption inside the hidden table container (e.g. 'Cluster sells') is kept as its own heading above the cards */
    const cap = anchor.querySelector('.cluster-cap');
    if (cap) { const h = document.createElement('div'); h.className = 'm-capbox'; h.textContent = cap.textContent; h.style.marginTop = anchor.style.marginTop || ''; anchor.parentNode.insertBefore(h, host); }
    let q = 0; const run = () => { q = 0; if (host._io) host._io.disconnect(); build(table, host); };
    const tb = table.querySelector('tbody'); run();
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(run); }).observe(tb, { childList: true });
  }
  function scan() { document.querySelectorAll('table:not([data-m])').forEach(t => { if (t.querySelector('tbody')) bind(t); }); }
  function start() { menu(); scan(); new MutationObserver(muts => { if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !n.classList.contains('m-cards') && !n.classList.contains('m-card') && (n.matches('table') || n.querySelector('table'))))) scan(); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0)); else setTimeout(start, 0);
})();
