dash.calc('scored', {
  title: 'Scored places',
  description: 'Each dog-friendly place with its weighted 0 to 100 score.',
  inputs: ['listings'],
  fn: (listings) => {
    const p = dash.params();
    const num = (v, d) => (v === undefined || v === null || v === '' || isNaN(Number(v))) ? d : Number(v);
    const weights = {grocery: num(p.wGrocery, 25), dogArea: num(p.wDog, 20), gym: num(p.wGym, 15), walk: num(p.wWalk, 10), pool: num(p.wPool, 5), trail: num(p.wTrail, 10), commuteRating: num(p.wCommute, 10), costRating: num(p.wCost, 10)};
    const clamp3 = (v) => Math.max(0, Math.min(3, v));
    // Commute: 8 AM upper end, full marks at 10 min or less, none at 45 min or more.
    const commute = (r) => r.waterAmMax == null ? null : clamp3(3 * (45 - Number(r.waterAmMax)) / 35);
    // Cost: with a salary typed in the top-right box (read in the browser, never saved), full marks at 25% of gross monthly pay or less, none at 40% or more.
    // Without one, the cheapest place gets full marks and the most expensive none.
    // costTick only tells this to run again when the salary changes; it holds no salary.
    const sal = window.aptSalaryNow > 0 ? window.aptSalaryNow : null;
    const rents = listings.map((r) => r.rentMin).filter((v) => v != null).map(Number);
    const lo = Math.min(...rents), hi = Math.max(...rents);
    const cost = (r) => {
      if (r.rentMin == null) return null;
      const rent = Number(r.rentMin);
      if (sal) return clamp3(3 * (0.40 - rent / (sal / 12)) / 0.15);
      return hi > lo ? clamp3(3 * (hi - rent) / (hi - lo)) : 3;
    };
    return listings
      .filter((r) => r.dogFriendly === 'Yes')
      .map((r) => {
        const row = {...r, commuteRating: commute(r), costRating: cost(r)};
        let s = 0, total = 0;
        for (const k in weights) {
          if (row[k] == null && (k === 'commuteRating' || k === 'costRating')) continue;
          s += weights[k] * (Number(row[k]) || 0) / 3; total += weights[k];
        }
        row.commuteRating = row.commuteRating == null ? null : Math.round(row.commuteRating * 10) / 10;
        row.costRating = row.costRating == null ? null : Math.round(row.costRating * 10) / 10;
        row.costBasis = sal ? 'salary' : 'list';
        return {...row, score: Math.round(s * 100 / (total || 1))};
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }
});
dash.calc('summary', {
  title: 'Summary figures',
  description: 'Count of places, how many list an on-site dog area, median starting rent and the top pick.',
  inputs: ['scored'],
  fn: (scored) => {
    const rents = scored.map((r) => r.rentMin).filter((v) => v != null).map(Number).sort((a, b) => a - b);
    const m = rents.length;
    const median = m ? (m % 2 ? rents[(m - 1) / 2] : (rents[m / 2 - 1] + rents[m / 2]) / 2) : null;
    return [{
      count: scored.length,
      dogAreaCount: scored.filter((r) => Number(r.dogArea) === 3).length,
      medianRent: median,
      top: scored[0] ? scored[0].name : null,
      topScore: scored[0] ? scored[0].score : null
    }];
  }
});

window.aptState = {sort: 'score', area: '', type: '', dog: false, gym: false, grocery: false};
window.aptFmt = d3.format('$,.0f');
window.aptTypes = ['Apartment community', 'Townhouse', 'Condo', 'House'];
window.aptColor = (t) => dash.colors[Math.max(0, aptTypes.indexOf(t))];
window.aptRating = (v, kind) => {
  v = Number(v) || 0;
  if (kind === 'yn') return v >= 3 ? ['Yes', 'yes'] : v >= 1 ? ['Unclear', 'meh'] : ['No', 'no'];
  return [['None', 'no'], ['Weak', 'meh'], ['Good', 'yes'], ['Great', 'yes']][v];
};
window.aptRange = (lo, hi) => lo == null ? '—' : (lo === hi || hi == null ? lo + ' min' : lo + '–' + hi + ' min');

window.aptW = {wGrocery: 25, wDog: 20, wGym: 15, wWalk: 10, wPool: 5, wTrail: 10, wCommute: 10, wCost: 10};
window.aptTrailDefault = 1;
// Slider fill: the red-to-green track shows up to the thumb, gray after it.
window.aptFill = (el) => { const max = Number(el.max) || 50; el.style.setProperty('--p', (Number(el.value) / max * 100).toFixed(1) + '%'); };
(() => {
  const p = dash.params();
  document.querySelectorAll('.apt input[data-w]').forEach((el) => {
    const k = el.getAttribute('data-w');
    el.value = p[k] != null && p[k] !== '' ? p[k] : aptW[k];
    aptFill(el);
    el.addEventListener('input', () => { aptFill(el); dash.setParams({[k]: Number(el.value)}); });
  });
  document.querySelectorAll('.apt #w-reset').forEach((b) => b.addEventListener('click', () => {
    dash.resetParams();
    document.querySelectorAll('.apt input[data-w]').forEach((el) => { el.value = aptW[el.getAttribute('data-w')]; aptFill(el); });
    document.querySelectorAll('.apt #trail-min').forEach((el) => { el.value = aptTrailDefault; });
  }));
})();
window.aptOpen = (p) => { if (/^https?:\/\//.test(p.website || '')) window.open(p.website, '_blank', 'noopener'); };
window.aptTipShow = (tip, r, lines, ev) => {
  tip.classList.add('ph');
  tip.replaceChildren();
  const t = document.createElement('div'); t.textContent = r.name; t.style.fontWeight = '600'; tip.append(t);
  (lines || []).forEach((l, i) => { const d = document.createElement('div'); if (i > 0) d.className = 'muted'; d.textContent = l; tip.append(d); });
  const ph = [1, 2, 3, 4].map((k) => ({url: r['photo' + k], caption: r['photo' + k + 'Cap']})).filter((p) => p && /^img\/[0-9a-f]+\.jpg$/.test(p.url || '')).slice(0, 4);
  if (ph.length) {
    const g = document.createElement('div'); g.className = 'pgrid';
    ph.forEach((p) => {
      const f = document.createElement('figure');
      const im = document.createElement('img'); im.addEventListener('load', () => aptTipMove(tip, tip.aptEv)); im.src = p.url; im.alt = r.name + ': ' + (p.caption || 'photo');
      const c = document.createElement('figcaption'); c.textContent = p.caption || '';
      f.append(im, c); g.append(f);
    });
    tip.append(g);
  } else {
    const d = document.createElement('div'); d.className = 'muted'; d.textContent = 'No photos could be saved for this listing'; tip.append(d);
  }
  tip.hidden = false;
  aptTipMove(tip, ev);
};
window.aptTipMove = (tip, ev) => {
  if (!ev || tip.hidden || !tip.offsetParent) return;
  tip.aptEv = ev;
  const pr = tip.offsetParent.getBoundingClientRect();
  const pad = 16, w = tip.offsetWidth || 300, h = tip.offsetHeight || 280;
  const vw = document.documentElement.clientWidth || window.innerWidth;
  let cx = ev.clientX + pad;
  if (cx + w > vw - 8) cx = ev.clientX - w - pad;
  cx = Math.max(8, cx);
  const cy = Math.max(8, ev.clientY - h / 2);
  tip.style.left = (cx - pr.left) + 'px'; tip.style.top = (cy - pr.top) + 'px';
};
window.aptTipLines = (r) => [
  `Score ${r.score} · ${r.rentMin != null ? 'from ' + aptFmt(r.rentMin) + '/mo' : 'call for price'}`,
  `${r.type} · ${r.neighborhood}`,
  `${aptRange(r.waterAmMin, r.waterAmMax)} drive to Ruggles at 8 AM` + (r.walkMin != null && r.walkMin <= 30 ? ` · ${r.walkMin} min walk` : '')
];
window.addEventListener('scroll', () => document.querySelectorAll('.apt .tip').forEach((t) => { t.hidden = true; }), {passive: true});
window.aptMotion = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

document.querySelectorAll('.apt #trail-min').forEach((el) => {
  const v = Number(dash.params().minTrail);
  el.value = dash.params().minTrail == null || isNaN(v) ? aptTrailDefault : v;
  el.addEventListener('input', () => dash.setParams({minTrail: Number(el.value)}));
});
[0, 1, 2, 3].forEach((i) => document.querySelectorAll('.apt .sw-t' + i).forEach((el) => { el.style.background = dash.colors[i]; }));
document.querySelectorAll('.apt #f-dog').forEach((el) => el.addEventListener('change', () => { aptState.dog = el.checked; dash.draw('rows'); }));
document.querySelectorAll('.apt #f-gym').forEach((el) => el.addEventListener('change', () => { aptState.gym = el.checked; dash.draw('rows'); }));
document.querySelectorAll('.apt #f-grocery').forEach((el) => el.addEventListener('change', () => { aptState.grocery = el.checked; dash.draw('rows'); }));
document.querySelectorAll('.apt [data-sort]').forEach((el) => el.addEventListener('click', () => { aptState.sort = el.getAttribute('data-sort'); dash.draw('rows'); }));
