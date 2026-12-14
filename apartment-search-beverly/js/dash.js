/* A small stand-in for the dashboard runtime this page was first built on.
   It covers what the page uses: fixed datasets loaded from JSON, derived
   "calcs" that re-run when a parameter changes, and "draws" bound to
   [data-draw] elements. Parameters live in memory only, so slider moves and the
   salary box never leave this tab. */
(function () {
  const DATASETS = {
    listings: 'data/listings.json',
    gyms: 'data/gyms.json',
    trails: 'data/trails.json'
  };

  const raw = {};      // id -> {status, data, error}
  const calcs = {};    // id -> {inputs, fn}
  const cache = {};    // id -> {status, data}
  const draws = {};    // name -> fn | {mount, update, unmount}
  const mounted = new WeakMap(); // el -> state returned by mount
  let params = {};
  let scheduled = false;

  // Photos and map tiles were blob URLs inside the artifact. Here they are files.
  const localPhoto = (v) => typeof v === 'string' ? v.replace(/^\/_blob\/([0-9a-f]+)$/, 'img/$1.jpg') : v;
  const prep = {
    listings: (rows) => rows.map((r) => {
      const o = {...r};
      [1, 2, 3, 4].forEach((k) => { if (o['photo' + k]) o['photo' + k] = localPhoto(o['photo' + k]); });
      return o;
    })
  };

  Object.keys(DATASETS).forEach((id) => { raw[id] = {status: 'loading', data: null}; });

  const data = (id) => {
    if (raw[id]) return raw[id];
    if (!calcs[id]) return {status: 'error', data: null, error: 'Unknown source ' + id};
    if (cache[id]) return cache[id];
    const ins = calcs[id].inputs.map(data);
    if (ins.some((d) => d.status === 'error')) return (cache[id] = {status: 'error', data: null});
    if (ins.some((d) => d.status !== 'ok')) return {status: 'loading', data: null};
    try {
      cache[id] = {status: 'ok', data: calcs[id].fn(...ins.map((d) => d.data))};
    } catch (e) {
      console.error('calc ' + id + ' failed', e);
      cache[id] = {status: 'error', data: null, error: String(e)};
    }
    return cache[id];
  };

  const renderOne = (name) => {
    const def = draws[name];
    if (!def) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      try {
        if (typeof def === 'function') { def(el); return; }
        if (!mounted.has(el)) mounted.set(el, def.mount ? def.mount(el) : {});
        if (def.update) def.update(el, mounted.get(el));
      } catch (e) {
        console.error('draw ' + name + ' failed', e);
      }
    });
  };

  const renderAll = () => { scheduled = false; Object.keys(draws).forEach(renderOne); };
  const schedule = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(renderAll); } };
  const invalidate = () => { Object.keys(cache).forEach((k) => delete cache[k]); };

  window.dash = {
    // Four type colors, tuned to read on the dark page and on the light map.
    colors: ['#9B84D9', '#7FDBB6', '#E8C368', '#58BFF3'],
    calc: (id, def) => { calcs[id] = {inputs: def.inputs || [], fn: def.fn}; },
    data,
    draw: (name, def) => {
      if (def === undefined) { renderOne(name); return; }
      draws[name] = def;
      schedule();
    },
    params: () => ({...params}),
    setParams: (patch) => { params = {...params, ...patch}; invalidate(); schedule(); },
    resetParams: () => { params = {}; invalidate(); schedule(); }
  };

  Object.entries(DATASETS).forEach(([id, url]) => {
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); })
      .then((rows) => { raw[id] = {status: 'ok', data: prep[id] ? prep[id](rows) : rows}; })
      .catch((e) => { console.error(e); raw[id] = {status: 'error', data: null, error: String(e)}; })
      .finally(() => { invalidate(); schedule(); });
  });
})();
