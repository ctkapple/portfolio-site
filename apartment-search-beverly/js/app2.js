const doneLoading = (el, d) => { if (d.status !== 'loading') el.classList.remove('dash-skeleton'); };

dash.draw('topname', (el) => {
  const d = dash.data('summary'); doneLoading(el, d);
  if (d.status !== 'ok' || !d.data[0]) { el.textContent = '—'; return; }
  const r = d.data[0];
  const name = document.createElement('span');
  name.setAttribute('data-source', 'summary'); name.setAttribute('data-field', 'top'); name.setAttribute('data-row', '0');
  name.textContent = r.top;
  const score = document.createElement('span');
  score.setAttribute('data-source', 'summary'); score.setAttribute('data-field', 'topScore'); score.setAttribute('data-row', '0');
  score.textContent = r.topScore;
  el.replaceChildren(name, document.createTextNode(' (score '), score, document.createTextNode(' of 100)'));
});

const kpi = (name, f) => dash.draw(name, (el) => { const d = dash.data('summary'); doneLoading(el, d); const r = d.status === 'ok' ? d.data[0] : null; el.textContent = r ? f(r) : '—'; });
kpi('kpi-count', (r) => r.count);
kpi('kpi-dog', (r) => r.dogAreaCount);
kpi('kpi-median', (r) => r.medianRent != null ? aptFmt(r.medianRent) : '—');
kpi('kpi-top', (r) => r.top || '—');
kpi('kpi-topscore', (r) => r.topScore != null ? r.topScore : '—');

const choices = (sel, key, label) => {
  const d = dash.data('scored');
  const vals = d.status === 'ok' ? Array.from(new Set(d.data.map((r) => r[key]).filter(Boolean))).sort() : [];
  sel.replaceChildren(new Option(label, ''), ...vals.map((a) => new Option(a, a)));
  sel.value = vals.includes(aptState[key]) ? aptState[key] : '';
};
dash.draw('area', (sel) => {
  choices(sel, 'area', 'All areas');
  sel.onchange = () => { aptState.area = sel.value; dash.draw('rows'); };
});
dash.draw('town', (sel) => {
  choices(sel, 'town', 'All towns');
  sel.onchange = () => { aptState.town = sel.value; dash.draw('rows'); };
});
dash.draw('ptype', (sel) => {
  choices(sel, 'type', 'All types');
  sel.onchange = () => { aptState.type = sel.value; dash.draw('rows'); };
});

dash.draw('rows', (tb) => {
  const d = dash.data('scored');
  const COLS = 14;
  if (d.status === 'error') { tb.replaceChildren(); const td = tb.insertRow().insertCell(); td.colSpan = COLS; td.className = 'empty'; td.textContent = 'The listings failed to load.'; return; }
  if (d.status !== 'ok') { tb.replaceChildren(); return; }
  let rows = d.data.filter((r) =>
    (!aptState.dog || Number(r.dogArea) === 3) &&
    (!aptState.gym || Number(r.gym) >= 2) &&
    (!aptState.grocery || Number(r.grocery) === 3) &&
    (!aptState.town || r.town === aptState.town) &&
    (!aptState.area || r.area === aptState.area) &&
    (!aptState.type || r.type === aptState.type));
  if (aptState.sort === 'sqftMax') rows = rows.slice().sort((a, b) => (b.sqftMax ?? -Infinity) - (a.sqftMax ?? -Infinity) || b.score - a.score);
  else if (aptState.sort !== 'score') { const k = aptState.sort; rows = rows.slice().sort((a, b) => (a[k] ?? Infinity) - (b[k] ?? Infinity) || b.score - a.score); }
  tb.replaceChildren();
  if (!rows.length) { const td = tb.insertRow().insertCell(); td.colSpan = COLS; td.className = 'empty'; td.textContent = 'No places match these filters.'; return; }
  rows.forEach((r, i) => {
    const tr = tb.insertRow();
    const cell = (cls) => { const c = tr.insertCell(); if (cls) c.className = cls; return c; };
    const note = (c, text) => { if (!text) return; const n = document.createElement('span'); n.className = 'note'; n.textContent = text; c.append(n); };
    cell('num').textContent = i + 1;
    const nc = cell();
    const nm = document.createElement('span'); nm.className = 'namecell';
    if (/^https?:\/\//.test(r.website || '')) { const a = document.createElement('a'); a.href = r.website; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.name; nm.append(a); } else nm.textContent = r.name;
    nc.append(nm);
    nm.addEventListener('pointerenter', (ev) => { if (window.aptTableTip) aptTipShow(aptTableTip, r, aptTipLines(r), ev); });
    nm.addEventListener('pointermove', (ev) => { if (window.aptTableTip) aptTipMove(aptTableTip, ev); });
    nm.addEventListener('pointerleave', () => { if (window.aptTableTip) aptTableTip.hidden = true; });
    note(nc, r.neighborhood + ' · ' + r.address + (r.websiteNote ? ' · ' + r.websiteNote : ''));
    const sc = cell('num'); const b = document.createElement('span'); b.className = 'score'; b.textContent = r.score; sc.append(b);
    const rc = cell('num'); rc.textContent = r.rentMin != null ? aptFmt(r.rentMin) : 'Call';
    note(rc, r.rentMax != null && r.rentMax !== r.rentMin ? 'up to ' + aptFmt(r.rentMax) : '');
    note(rc, r.rentNote);
    const fc = cell('num');
    fc.textContent = r.sqftMin == null ? '—' : (r.sqftMax != null && r.sqftMax !== r.sqftMin ? d3.format(',')(r.sqftMin) + '–' + d3.format(',')(r.sqftMax) : d3.format(',')(r.sqftMin));
    const tc = cell(); const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = aptColor(r.type); tc.append(sw, document.createTextNode(' ' + r.type));
    const cc = cell('num'); cc.textContent = aptRange(r.waterAmMin, r.waterAmMax);
    note(cc, r.waterMidMax != null ? '11 AM: ' + aptRange(r.waterMidMin, r.waterMidMax) : '');
    note(cc, r.walkMin != null && r.walkMin <= 30 ? 'Walk: ' + r.walkMin + ' min' : '');
    const rate = (v, kind, text) => { const c = cell(); const [t, cls] = aptRating(v, kind); const s = document.createElement('span'); s.className = cls; s.textContent = t; c.append(s); note(c, text); };
    rate(r.grocery, 'r', r.groceryNote);
    rate(r.dogArea, 'r', r.dogAreaNote);
    rate(r.gym, 'r', r.gymNote);
    rate(r.walk, 'r', r.walkNote);
    rate(r.pool, 'yn');
    rate(r.trail, 'r', r.trailNote);
    const dc = cell(); dc.textContent = r.dogPolicy;
  });
});

dash.draw('wval', (el) => {
  const k = el.getAttribute('data-k');
  const v = dash.params()[k];
  el.textContent = v != null && v !== '' ? v : aptW[k];
});

dash.draw('rankbars', {
  mount: (el) => {
    const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', 'Places ranked by score');
    svg.append('g').attr('class', 'bars');
    const msg = document.createElement('p'); msg.className = 'empty'; msg.hidden = true; el.append(msg);
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.append(tip);
    return {svg, msg, tip};
  },
  update: (el, {svg, msg, tip}) => {
    const d = dash.data('scored');
    msg.hidden = d.status !== 'error'; msg.textContent = 'The ranking failed to load.';
    if (d.status !== 'ok') return;
    const rows = d.data;
    const W = el.clientWidth || 500, rowH = 26, m = {t: 4, r: 40, b: 4, l: 8};
    const H = m.t + m.b + rows.length * rowH;
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const labW = Math.min(220, W * 0.45);
    const x = d3.scaleLinear().domain([0, 100]).range([labW, W - m.r]);
    const y = (i) => m.t + i * rowH;
    const dur = aptMotion() ? 350 : 0;
    const g = svg.select('g.bars').selectAll('g.row').data(rows, (r) => r.name)
      .join((enter) => {
        const e = enter.append('g').attr('class', 'row').style('cursor', 'pointer').attr('transform', (r, i) => `translate(0,${y(i)})`);
        e.append('text').attr('class', 'lab').attr('x', m.l).attr('y', rowH / 2 + 4);
        e.append('rect').attr('y', 4).attr('height', rowH - 8).attr('rx', 3).attr('x', labW).attr('width', 0);
        e.append('text').attr('class', 'val').attr('y', rowH / 2 + 4);
        return e;
      });
    g.on('click', (ev, r) => aptOpen(r))
      .on('pointerenter', (ev, r) => aptTipShow(tip, r, aptTipLines(r).concat('Click to open the website'), ev))
      .on('pointermove', (ev) => aptTipMove(tip, ev))
      .on('pointerleave', () => { tip.hidden = true; });
    g.transition().duration(dur).attr('transform', (r, i) => `translate(0,${y(i)})`);
    g.select('text.lab').text((r, i) => {
      const s = `${i + 1}. ${r.name}`;
      const max = Math.floor((labW - m.l - 6) / 6.5);
      return s.length > max ? s.slice(0, max - 1) + '…' : s;
    });
    g.select('rect').style('fill', (r) => aptColor(r.type))
      .transition().duration(dur).attr('width', (r) => Math.max(0, x(r.score) - labW));
    g.select('text.val').text((r) => r.score).transition().duration(dur).attr('x', (r) => x(r.score) + 6);
  }
});

dash.draw('scatter', {
  mount: (el) => {
    const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', 'Score versus starting rent for each place');
    svg.append('g').attr('class', 'xaxis');
    svg.append('g').attr('class', 'yaxis');
    svg.append('text').attr('class', 'xlab').attr('text-anchor', 'end').text('Starting rent per month');
    svg.append('text').attr('class', 'ylab').text('Score');
    svg.append('g').attr('class', 'dots');
    const lg = svg.append('g').attr('class', 'legend');
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.append(tip);
    const msg = document.createElement('p'); msg.className = 'empty'; msg.hidden = true; el.append(msg);
    return {svg, lg, tip, msg};
  },
  update: (el, {svg, lg, tip, msg}) => {
    const d = dash.data('scored');
    msg.hidden = d.status !== 'error'; msg.textContent = 'The chart failed to load.';
    if (d.status !== 'ok') return;
    const pts = d.data.filter((r) => r.rentMin != null);
    const W = el.clientWidth || 600, H = 320, m = {t: 16, r: 24, b: 40, l: 48};
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const x = d3.scaleLinear().domain([d3.min(pts, (p) => +p.rentMin) - 150, d3.max(pts, (p) => +p.rentMin) + 150]).range([m.l, W - m.r]).nice();
    const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    svg.select('g.xaxis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 110))).tickFormat(d3.format('$,.0f')))
      .call((g) => g.selectAll('line,path').style('stroke', 'var(--cds-chart-axis)'));
    svg.select('g.yaxis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)))
      .call((g) => g.select('.domain').remove()).call((g) => g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'));
    svg.select('text.xlab').attr('x', W - m.r).attr('y', H - 6);
    svg.select('text.ylab').attr('x', m.l).attr('y', m.t - 4);
    const dur = aptMotion() ? 350 : 0;
    svg.select('g.dots').selectAll('circle').data(pts, (p) => p.name)
      .join((enter) => enter.append('circle').attr('r', 7).attr('cx', (p) => x(+p.rentMin)).attr('cy', (p) => y(p.score)))
      .style('fill', (p) => aptColor(p.type)).style('fill-opacity', 0.85)
      .style('stroke', 'var(--color-bg)').style('cursor', 'pointer')
      .on('pointerenter', (ev, p) => aptTipShow(tip, p, aptTipLines(p).concat('Click to open the website'), ev))
      .on('pointermove', (ev) => aptTipMove(tip, ev))
      .on('pointerleave', () => { tip.hidden = true; })
      .on('click', (ev, p) => aptOpen(p))
      .transition().duration(dur).attr('cx', (p) => x(+p.rentMin)).attr('cy', (p) => y(p.score));
    const present = aptTypes.filter((t) => pts.some((p) => p.type === t));
    lg.attr('transform', `translate(${W - m.r - 160},${H - m.b - 10 - present.length * 18})`);
    lg.selectAll('g').data(present).join((e) => {
      const g = e.append('g'); g.append('circle').attr('cx', 6).attr('r', 5); g.append('text').attr('x', 16); return g;
    }).attr('transform', (t, i) => `translate(0,${i * 18})`)
      .call((g) => g.select('circle').attr('cy', 6).style('fill', (t) => aptColor(t)))
      .call((g) => g.select('text').attr('y', 10).text((t) => t));
  }
});

dash.draw('tabletip', (el) => {
  dash.data('scored');
  if (!window.aptTableTip || !el.contains(window.aptTableTip)) {
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
    el.replaceChildren(tip); window.aptTableTip = tip;
  }
});

window.aptMinTrail = () => { const p = dash.params().minTrail; const v = Number(p); return p == null || p === '' || isNaN(v) ? aptTrailDefault : v; };

dash.draw('trailmin', (el) => { el.textContent = aptMinTrail().toFixed(1).replace(/\.0$/, '') + ' mi'; });

// Map layers share one frame: z16 web-mercator pixels, offset so the cropped z12 overview starts at 0,0.
window.aptMap = {
  W: 18416, H: 12336, OX: 5073696, OY: 6186064,
  layers: [
    {src: 'map/2ff95dfdb928da43667f2efa913c7c1b.jpg', x: 0, y: 0, w: 18416, h: 12336, minK: 0},
    {src: 'map/600b30bc3b5cab7b3780c3f12015cf73.jpg', x: 224, y: 2992, w: 15360, h: 9216, minK: 0.06},
    {src: 'map/62caafee59a2b1bf342a0ecb40794d60.jpg', x: 992, y: 8624, w: 3840, h: 2304, minK: 0.17},
    {src: 'map/d62366b362cc82b005d2615625facb85.jpg', x: 5344, y: 7344, w: 3584, h: 3072, minK: 0.17},
    {src: 'map/194f945ab52f436c86e763685a602997.jpg', x: 9952, y: 5040, w: 3072, h: 3328, minK: 0.17},
    {src: 'map/e0c9873bfc17a8b7589cfe17aa0d914e.jpg', x: 9184, y: 8112, w: 2560, h: 3584, minK: 0.17},
    {src: 'map/99e09873477b3deb18f08acb5ceecf0d.jpg', x: 6624, y: 4528, w: 3840, h: 3072, minK: 0.17}
  ],
  home: {x: 1000, y: 3068, w: 12936, h: 8778},
  dests: [
    {name: 'Ruggles, 78 Water St, Beverly', short: 'Ruggles', x: 11589, y: 7828}
  ]
};
window.aptXY = (lat, lon) => {
  const phi = lat * Math.PI / 180, S = Math.pow(2, 24);
  return [(lon + 180) / 360 * S - aptMap.OX, (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2 * S - aptMap.OY];
};
// Salary box: rent range from 25% to 40% of gross monthly pay, red past about 33%. Nothing is saved.
window.aptSalary = (s) => {
  const t = String(s || '').trim().toLowerCase();
  const n = parseFloat(t.replace(/[^0-9.]/g, ''));
  if (!isFinite(n) || n <= 0) return null;
  return /k\s*$/.test(t) ? n * 1000 : n;
};
dash.draw('afford', (el) => {
  const inp = document.getElementById('salary');
  if (inp && !inp.dataset.wired) {
    inp.dataset.wired = '1';
    let timer = null;
    inp.addEventListener('input', () => {
      dash.draw('afford');
      // Rescore cost against the new salary. The salary stays in this browser tab; costTick is only a counter.
      clearTimeout(timer);
      timer = setTimeout(() => { window.aptSalaryNow = aptSalary(inp.value) || null; dash.setParams({costTick: (Number(dash.params().costTick) || 0) + 1}); }, 350);
    });
  }
  const sal = aptSalary(inp && inp.value);
  if (!sal) { el.textContent = 'Type a salary to see a rent range.'; return; }
  const LO = 0.25, CAP = 0.33, HI = 0.40;
  const amt = (p) => Math.round(sal * p / 12);
  const lo = amt(LO), cap = amt(CAP), hi = amt(HI);
  const span = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
  const range = span('range', '');
  range.append(document.createTextNode(aptFmt(lo) + ' – '), span('hot', aptFmt(hi)), document.createTextNode(' /mo'));
  // Gradient bar from 25% to 40%, with a tick at 33%.
  const at = ((CAP - LO) / (HI - LO) * 100).toFixed(1) + '%';
  const bar = document.createElement('div'); bar.className = 'afford-bar'; bar.style.setProperty('--cap', at);
  const tick = document.createElement('span'); tick.className = 'tick'; bar.append(tick);
  const scale = document.createElement('div'); scale.className = 'afford-scale';
  const lab = (cls, money, pct) => { const s = span(cls, ''); s.append(span('m', aptFmt(money)), span('p', pct)); return s; };
  const mid = lab('mid', cap, '33%'); mid.style.left = at;
  scale.append(lab('lo', lo, '25%'), mid, lab('hi', hi, '40%'));
  let tail = 'Most guidance says to keep rent under about 33% of gross pay; the red end is a stretch.';
  const d = dash.data('scored');
  if (d.status === 'ok') {
    const priced = d.data.filter((r) => r.rentMin != null);
    const n = priced.filter((r) => +r.rentMin <= cap).length;
    tail += ' ' + n + ' of ' + priced.length + ' places start at or under ' + aptFmt(cap) + '.';
  }
  tail += ' The Low rent priority now scores each rent against this salary.';
  el.replaceChildren(range, bar, scale, span('afford-note', tail));
});

window.aptInMap = (lat, lon) => lat > 42.3 && lat < 42.8 && lon > -71.3 && lon < -70.5;
