dash.draw('mapdots', {
  mount: (el) => {
    const M = aptMap;
    const view = document.createElement('div'); view.className = 'map-view';
    const stage = document.createElement('div'); stage.className = 'map-stage';
    const imgs = M.layers.map((L) => { const im = document.createElement('img'); im.src = L.src; im.alt = ''; im.draggable = false; stage.append(im); return im; });
    imgs[2].alt = 'Street map of Beverly, Salem, Danvers and Manchester-by-the-Sea';
    const svg = d3.select(stage).append('svg').attr('width', '100%').attr('height', '100%').attr('preserveAspectRatio', 'none').attr('aria-hidden', 'true');
    const gymLay = document.createElement('div'); gymLay.className = 'map-dots';
    const dots = document.createElement('div'); dots.className = 'map-dots';
    const dlay = document.createElement('div'); dlay.className = 'map-dots';
    const dests = M.dests.map((dd) => { const t = document.createElement('div'); t.className = 'map-dest'; t.textContent = dd.short; t.title = dd.name + ' (commute destination)'; dlay.append(t); return t; });
    const ctl = document.createElement('div'); ctl.className = 'map-ctl';
    const mk = (t, label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', label); if (cls) b.className = cls; ctl.append(b); return b; };
    const zin = mk('+', 'Zoom in'), zout = mk('−', 'Zoom out'), zrs = mk('Fit', 'Show all places', 'rs');
    view.append(stage, gymLay, dlay, dots, ctl);
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
    el.replaceChildren(view, tip);
    const st = {view, stage, svg, dots, gymLay, tip, t: null, hl: null};
    const place = () => {
      const t = st.t; if (!t) return;
      M.layers.forEach((L, i) => {
        const im = imgs[i];
        im.style.width = (L.w * t.k) + 'px'; im.style.height = (L.h * t.k) + 'px';
        im.style.transform = `translate(${t.x + L.x * t.k}px,${t.y + L.y * t.k}px)`;
        im.style.opacity = t.k >= L.minK ? 1 : 0;
      });
      const vw = view.clientWidth || 600, vh = view.clientHeight || 600;
      svg.attr('viewBox', `${-t.x / t.k} ${-t.y / t.k} ${vw / t.k} ${vh / t.k}`);
      view.querySelectorAll('.map-dot, .map-gym').forEach((b) => {
        b.style.left = (t.x + t.k * Number(b.dataset.x)) + 'px';
        b.style.top = (t.y + t.k * Number(b.dataset.y)) + 'px';
      });
      dests.forEach((d, i) => { d.style.left = (t.x + t.k * M.dests[i].x) + 'px'; d.style.top = (t.y + t.k * M.dests[i].y) + 'px'; });
    };
    st.place = place;
    const zoom = d3.zoom()
      .filter((ev) => (!ev.ctrlKey || ev.type === 'wheel') && !ev.button && !(ev.target.closest && ev.target.closest('.map-ctl')))
      .on('zoom', (ev) => { st.t = ev.transform; tip.hidden = true; place(); });
    const sel = d3.select(view);
    const fitBox = (x, y, w, h) => {
      const vw = view.clientWidth || 600, vh = view.clientHeight || 600;
      const k = Math.min(vw / w, vh / h);
      return d3.zoomIdentity.translate(vw / 2, vh / 2).scale(k).translate(-(x + w / 2), -(y + h / 2));
    };
    const home = () => { const B = M.home; return fitBox(B.x, B.y, B.w, B.h); };
    const ext = () => {
      const vw = view.clientWidth || 600, vh = view.clientHeight || 600;
      zoom.extent([[0, 0], [vw, vh]]).translateExtent([[0, 0], [M.W, M.H]]).scaleExtent([Math.min(vw / M.W, vh / M.H), 1.5]);
    };
    ext(); sel.call(zoom).call(zoom.transform, home());
    const dur = () => aptMotion() ? 300 : 0;
    zin.addEventListener('click', () => sel.transition().duration(dur()).call(zoom.scaleBy, 1.6));
    zout.addEventListener('click', () => sel.transition().duration(dur()).call(zoom.scaleBy, 1 / 1.6));
    zrs.addEventListener('click', () => sel.transition().duration(dur()).call(zoom.transform, home()));
    let lastW = view.clientWidth;
    const ro = new ResizeObserver(() => {
      ext();
      if (view.clientWidth && Math.abs(view.clientWidth - lastW) > 1) { lastW = view.clientWidth; sel.call(zoom.transform, home()); }
      place();
    });
    ro.observe(view);
    st.ro = ro;
    window.aptMapFit = (path) => {
      const n = String(path || '').match(/-?[0-9.]+/g); if (!n || n.length < 2) return;
      let x0 = M.W, y0 = M.H, x1 = 0, y1 = 0;
      for (let i = 0; i + 1 < n.length; i += 2) { const x = +n[i], y = +n[i + 1]; if (x < 0 || x > M.W || y < 0 || y > M.H) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < x0) return;
      const pad = 1.2;
      const w = Math.max(400, x1 - x0) * pad, h = Math.max(400, y1 - y0) * pad;
      sel.transition().duration(dur() * 2).call(zoom.transform, zoom.constrain()(fitBox((x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h), [[0, 0], [view.clientWidth || 600, view.clientHeight || 600]], [[0, 0], [M.W, M.H]]));
    };
    window.aptMapHL = (name) => {
      st.hl = name;
      svg.selectAll('g.trail').classed('on', (t) => t.name === name);
    };
    return st;
  },
  update: (el, st) => {
    const d = dash.data('scored');
    const tr = dash.data('trails');
    const gy = dash.data('gyms');
    const min = aptMinTrail();
    const trails = tr.status === 'ok' ? tr.data.filter((t) => Number(t.miles) >= min && typeof t.path === 'string' && /^[ML0-9. -]+$/.test(t.path)) : [];
    const g = st.svg.selectAll('g.trail').data(trails, (t) => t.name)
      .join((enter) => {
        const e = enter.append('g').attr('class', 'trail');
        e.append('path').attr('class', 'case').attr('vector-effect', 'non-scaling-stroke');
        e.append('path').attr('class', 'line').attr('vector-effect', 'non-scaling-stroke');
        e.append('path').attr('class', 'hit').attr('vector-effect', 'non-scaling-stroke');
        return e;
      });
    g.selectAll('path').attr('d', (t) => t.path);
    g.classed('on', (t) => t.name === st.hl);
    const plainTip = (ev, lines) => {
      st.tip.classList.remove('ph'); st.tip.replaceChildren();
      lines.forEach((l, i) => { const a = document.createElement('div'); if (i === 0) a.style.fontWeight = '600'; else if (i > 1) a.className = 'muted'; a.textContent = l; st.tip.append(a); });
      st.tip.hidden = false; aptTipMove(st.tip, ev);
    };
    g.select('path.hit')
      .on('pointerenter', (ev, t) => { window.aptMapHL(t.name); plainTip(ev, [t.name, `${Number(t.miles).toFixed(1)} mi`].concat(t.note ? [t.note] : [])); })
      .on('pointermove', (ev) => aptTipMove(st.tip, ev))
      .on('pointerleave', () => { window.aptMapHL(null); st.tip.hidden = true; });
    const gyms = [];
    (gy.status === 'ok' ? gy.data : []).forEach((m) => {
      const lat = Number(m.lat), lon = Number(m.lon);
      if (!aptInMap(lat, lon)) return;
      const [x, y] = aptXY(lat, lon);
      const b = document.createElement('span'); b.className = 'map-gym'; b.tabIndex = 0;
      b.dataset.x = x; b.dataset.y = y;
      b.setAttribute('role', 'img'); b.setAttribute('aria-label', `Gym: ${m.name}, ${m.type}`);
      b.addEventListener('pointerenter', (ev) => plainTip(ev, [m.name, m.type]));
      b.addEventListener('pointermove', (ev) => aptTipMove(st.tip, ev));
      b.addEventListener('pointerleave', () => { st.tip.hidden = true; });
      b.addEventListener('focus', () => { const rc = b.getBoundingClientRect(); plainTip({clientX: rc.right, clientY: rc.bottom}, [m.name, m.type]); });
      b.addEventListener('blur', () => { st.tip.hidden = true; });
      gyms.push(b);
    });
    st.gymLay.replaceChildren(...gyms);
    if (d.status !== 'ok') { st.dots.replaceChildren(); st.place(); return; }
    const dots = [];
    d.data.forEach((r, i) => {
      const lat = Number(r.lat), lon = Number(r.lon);
      if (!aptInMap(lat, lon)) return;
      const [x, y] = aptXY(lat, lon);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'map-dot';
      b.dataset.x = x; b.dataset.y = y;
      b.style.background = aptColor(r.type);
      b.style.zIndex = String(100 - i);
      b.textContent = i + 1;
      b.setAttribute('aria-label', `${i + 1}. ${r.name}, score ${r.score}`);
      const lines = () => aptTipLines(r).concat(r.address || '', 'Click to open the website').filter(Boolean);
      b.addEventListener('pointerenter', (ev) => aptTipShow(st.tip, r, lines(), ev));
      b.addEventListener('pointermove', (ev) => aptTipMove(st.tip, ev));
      b.addEventListener('pointerleave', () => { st.tip.hidden = true; });
      b.addEventListener('focus', () => { const rc = b.getBoundingClientRect(); aptTipShow(st.tip, r, lines(), {clientX: rc.right, clientY: rc.bottom}); });
      b.addEventListener('blur', () => { st.tip.hidden = true; });
      b.addEventListener('click', () => aptOpen(r));
      dots.push(b);
    });
    st.dots.replaceChildren(...dots);
    st.place();
  },
  unmount: (el, st) => { if (st && st.ro) st.ro.disconnect(); }
});

dash.draw('traillist', (ul) => {
  const tr = dash.data('trails');
  if (tr.status === 'error') { const li = document.createElement('li'); li.textContent = 'The trails failed to load.'; ul.replaceChildren(li); return; }
  if (tr.status !== 'ok') { ul.replaceChildren(); return; }
  const min = aptMinTrail();
  const rows = tr.data.filter((t) => Number(t.miles) >= min).sort((a, b) => b.miles - a.miles);
  if (!rows.length) { const li = document.createElement('li'); li.textContent = 'No trail is that long.'; ul.replaceChildren(li); return; }
  ul.replaceChildren(...rows.map((t) => {
    const li = document.createElement('li');
    const n = document.createElement('span'); n.textContent = t.name;
    const m = document.createElement('span'); m.className = 'mi'; m.textContent = Number(t.miles).toFixed(1) + ' mi';
    li.append(n, m);
    li.addEventListener('pointerenter', () => { if (window.aptMapHL) aptMapHL(t.name); });
    li.addEventListener('pointerleave', () => { if (window.aptMapHL) aptMapHL(null); });
    li.addEventListener('click', () => { if (window.aptMapFit) aptMapFit(t.path); });
    return li;
  }));
});
