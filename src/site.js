/* The page. One 3D world sits behind everything (src/world.js). The document is as tall as the number of stops;
   scrolling moves a position p through the stops (0 = home, i = station i). The camera, the home headline, the labels
   and every panel are pure functions of p, so scrolling back plays everything in reverse.
   Navigation: the stop bar (current stop, previous, next, ticks), the index of all stops ("/" or "M", which also pulls
   the camera back to the overview), station labels and objects, "Connected to" buttons, arrow keys, the URL hash.
   Pins for screenshots (headless captures only the top of the document, so nothing here may depend on scrolling):
   ?bare=<id> one station, no panel | ?at=<id> one station with its panel | ?p=<number> any position, e.g. 2.7 | ?nav=1 index open */
(function () {
  'use strict';
  const PF = window.PF = window.PF || {}, D = window.PF_DATA, doc = document.documentElement, body = document.body;
  const cap = document.getElementById('hero-cap'); let lastCap = '';
  PF.heroCap = s => { if (cap && s !== lastCap) { lastCap = s; cap.textContent = s; } };
  const qs = new URLSearchParams(location.search), bare = qs.get('bare'), pinId = bare || qs.get('at');
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t), out3 = t => 1 - Math.pow(1 - t, 3), io3 = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const $ = id => document.getElementById(id);
  const ids = D.stations.map(s => s.id), names = D.stations.map(s => s.name), N = ids.length;
  const panels = ids.map(id => document.querySelector('.panel[data-id="' + id + '"]'));
  const home = $('home');
  if (bare) body.classList.add('bare');

  /* sections for the navigator, read from the panels themselves: How I work, the three groups, Hire me */
  const sections = [];
  panels.forEach((el, i) => {
    const g = el && el.querySelector('.pgroup'), key = g && ids[i] !== 'how' ? g.textContent : names[i];
    let s = sections[sections.length - 1];
    if (!s || s.key !== key) sections.push(s = { key, title: ids[i] === 'how' ? 'Start' : ids[i] === 'hire' ? 'Contact' : key, items: [] });
    s.items.push(i);
  });
  const longTitle = i => { const h = panels[i] && panels[i].querySelector('h2'); return h ? h.textContent : ''; };
  const two = n => (n < 10 ? '0' : '') + n;

  /* one icon per stop: the marker on its planet. The name shows on hover and is the screen-reader label. */
  const GLYPHS = {
    how: '<circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M12 7.2v4.3M12 11.5l-5.5 4.700M12 11.5l5.5 4.700"/>',
    classroom: '<path d="M3 8l12-3 1.5 5.5-12 3z"/><path d="M16 9.5l4 1M7 13.5V19h5"/><circle cx="19.5" cy="10.8" r="1"/>',
    callai: '<path d="M3 12h1.5M7 8v8M10.5 4.5v15M14 9v6M17.5 6.5v11M21 11v2"/>',
    voicekb: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M9 21h6"/>',
    eyeside: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    finrag: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 17v-3M12 17v-6M15 17v-4"/>',
    focusguard: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.300-1.5-7.5-4.900-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.2 10"/>',
    vektor: '<path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10v10h13V10M10 20v-5.5h4V20"/>',
    jobhunter: '<rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 011.5-1.5h3A1.5 1.5 0 0115 5.5v2M3 13h18"/>',
    renewal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/>',
    camview: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M12 4v12.5M3 10.2h18M8.5 20.5h7M12 16.5v4"/>',
    cardcheck: '<path d="M7 3h7.5L19 7.5V21H7z"/><path d="M10 3v4M12.5 3v4M10 15l1.8 1.8 3.700-3.8"/>',
    decks: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v3.5M8 21l4-1.5 4 1.5M10.5 8v4l3.5-2z"/>',
    hire: '<path d="M21 3L10 14M21 3l-6.5 18-4.5-7-7-4.5z"/>'
  };
  /* ---------- build: station labels, ticks, index ---------- */
  const box = $('wlabels'), labels = {}, ticksEl = $('ticks'), ticks = [], cols = $('idxCols'), items = [];
  const hoverIn = id => () => { if (W) W.hover(id); }, hoverOut = () => { if (W) W.hover(null); };
  D.stations.forEach((s, i) => {
    const w = document.createElement('div'), b = document.createElement('button');
    w.className = 'wl'; b.type = 'button'; b.tabIndex = -1; b.dataset.name = s.name; b.setAttribute('aria-label', s.name);
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (GLYPHS[s.id] || '<circle cx="12" cy="12" r="4"/>') + '</svg>';
    b.addEventListener('click', () => go(i + 1)); b.addEventListener('mouseenter', hoverIn(s.id)); b.addEventListener('mouseleave', hoverOut);
    w.appendChild(b); box.appendChild(w); labels[s.id] = w;
    /* what this stop is, shown beside its marker while you fly towards it */
    const cap = document.createElement('span'); cap.className = 'wcap'; const cn = document.createElement('b'), cd = document.createElement('i'); cn.textContent = s.name; cd.textContent = longTitle(i); cap.append(cn, cd); w.appendChild(cap);
  });
  (D.groups || []).forEach((g, i) => { const w = document.createElement('div'); w.className = 'wg'; w.textContent = g.title; box.appendChild(w); labels['g' + i] = w; });
  sections.forEach((sec, si) => {
    const col = document.createElement('div'), h = document.createElement('p'), ul = document.createElement('ul');
    col.className = 'col'; h.className = 'colh'; h.textContent = sec.title; col.append(h, ul); cols.appendChild(col);
    sec.items.forEach((i, k) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'it'; b.dataset.i = i + 1;
      b.innerHTML = '<span class="n"></span><span class="t"></span><span class="d"></span>';
      b.children[0].textContent = two(i + 1); b.children[1].textContent = names[i]; b.children[2].textContent = longTitle(i); b.title = longTitle(i);
      b.addEventListener('click', () => go(i + 1)); b.addEventListener('mouseenter', hoverIn(ids[i])); b.addEventListener('focus', hoverIn(ids[i]));
      b.addEventListener('mouseleave', hoverOut); b.addEventListener('blur', hoverOut);
      li.appendChild(b); ul.appendChild(li); items.push(b);
      const tl = document.createElement('li'), tb = document.createElement('button');
      if (k === 0 && si > 0) tl.className = 'gs';
      tb.type = 'button'; tb.tabIndex = -1; tb.dataset.name = names[i];
      tb.addEventListener('click', () => go(i + 1)); tb.addEventListener('mouseenter', hoverIn(ids[i])); tb.addEventListener('mouseleave', hoverOut);
      tl.appendChild(tb); ticksEl.appendChild(tl); ticks[i] = tl;
    });
  });
  items.sort((a, b) => a.dataset.i - b.dataset.i);

  /* "Connected to": hovering lights the link in the world, clicking flies there */
  let peek = null;
  document.querySelectorAll('.conn button[data-go]').forEach(b => {
    const on = () => { peek = b.dataset.go; if (W) W.hover(peek); }, off = () => { peek = null; if (W) W.hover(null); };
    b.addEventListener('mouseenter', on); b.addEventListener('focus', on); b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
  });

  const state = { p: 0, map: 0, focus: null, dim: false };
  const W = PF.world && PF.world.init($('world'), D, labels, reduce, state);
  if (!W) body.classList.add('no-gl'); else W.onPick(id => go(ids.indexOf(id) + 1));

  /* ---------- position ---------- */
  /* The page is an ordinary scrolling document: the home screen, then one full-height panel per stop with open space
     between them. The browser does all the scrolling. This script only reads where the page is, turns that into p
     (0 = home, i = panel i lined up under the top bar) and hands p to the 3D world, which flies the camera to match. */
  const idx = $('index'), here = $('here');
  const pinP = qs.has('p') ? parseFloat(qs.get('p')) : NaN;
  const pinAt = pinId ? ids.indexOf(pinId) + 1 : isFinite(pinP) ? clamp(pinP, 0, N) : -1, pinned = pinAt >= 0;
  if (pinned) { body.classList.add('pinned'); const el = panels[Math.round(pinAt) - 1]; if (el && !bare) el.classList.add('pin'); if (pinAt >= .5) home.style.display = 'none'; }
  let ys = [0], mapOn = false, mapE = 0, shown = -1, settled = -1, quiet = 0, lastT = 0, opener = null, labelKey = '';
  const measure = () => { const top = parseFloat(getComputedStyle(doc).getPropertyValue('--top')) || 64; const base = $('panels').getBoundingClientRect().top + window.scrollY; ys = [0].concat(panels.map(el => Math.max(1, Math.round(base + el.offsetTop - top - 2)))); };
  const pOf = y => { if (y <= 0) return 0; for (let i = 1; i <= N; i++) if (y < ys[i]) return i - 1 + (y - ys[i - 1]) / (ys[i] - ys[i - 1]); return N; };
  const stopNow = () => pinned ? Math.round(pinAt) : Math.round(pOf(window.scrollY));

  function setHash(stop, push) {
    if (pinned) return;
    const want = stop >= 1 ? '#' + ids[stop - 1] : '';
    if ((location.hash || '') === want) return;
    try { history[push ? 'pushState' : 'replaceState'](null, '', want || location.pathname + location.search); } catch (e) { /* file:// in some browsers */ }
  }
  function go(stop, push, instant) {
    stop = clamp(Math.round(stop), 0, N); setMap(false); peek = null; if (W) W.hover(null);
    if (push !== false) setHash(stop, true);
    if (pinned) return;
    window.scrollTo({ top: ys[stop], behavior: reduce || instant ? 'auto' : 'smooth' });
  }
  function setMap(on) {
    if (on === mapOn) return;
    mapOn = on; body.classList.toggle('mapping', on);
    here.setAttribute('aria-expanded', String(on)); idx.inert = !on;
    if (on) { opener = document.activeElement; idx.style.visibility = 'visible'; const t = items[stopNow() - 1] || items[0]; if (t) t.focus({ preventScroll: true }); }
    else if (idx.contains(document.activeElement)) { (opener && opener !== body && document.contains(opener) ? opener : here).focus({ preventScroll: true }); }
  }

  /* the film inside a panel starts from the beginning each time its panel arrives */
  const hostOf = el => el.querySelector('[data-scene],[data-gl]');
  function restart(el) {
    const h = hostOf(el); if (!h) return;
    if (h.dataset.scene) { if (!h._m && PF.mount) h._m = PF.mount(h, h.dataset.scene) || null; const r = h.querySelector('.replay'); if (r) r.click(); }
    else { if (!h._g && PF.glMount && PF.gls[h.dataset.gl]) h._g = PF.glMount(h, h.dataset.gl) || 1; if (h._replay) h._replay(); }
  }

  function setFilm(el, on) {
    el.classList.toggle('open', on);
    const b = el.querySelector('.film-b span'); if (b) b.textContent = on ? 'Back to the model' : 'Watch the film';
    if (on) requestAnimationFrame(() => restart(el));
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-film]'); if (!b) return; const el = b.closest('.panel'); setFilm(el, !el.classList.contains('open')); });

  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = lastT ? Math.min(.1, (ms - lastT) / 1000) : 1 / 60; lastT = ms;
    const target = pinned ? pinAt : pOf(window.scrollY), before = state.p;
    if (reduce || pinned) state.p = target;
    else { state.p += (target - state.p) * (1 - Math.exp(-dt / .09)); if (Math.abs(target - state.p) < .0006) state.p = target; }
    const mt = mapOn ? 1 : 0;
    mapE = reduce || pinned ? mt : mapE + (mt - mapE) * (1 - Math.exp(-dt / .11)); if (Math.abs(mapE - mt) < .002) mapE = mt;
    state.map = mapE;
    const p = state.p, near = Math.round(p), off = Math.abs(p - near);
    quiet = Math.abs(p - before) > .0004 || (mapE > 0 && mapE < 1) ? 0 : quiet + 1;
    const cover = near >= 1 ? 1 - smooth(clamp((off - .12) / .22, 0, 1)) : 0;          /* how much the nearest panel hides the world */

    /* panels fade and settle in as they arrive, so the world stays visible while travelling; never an empty slab */
    panels.forEach((el, i) => {
      const d = Math.abs(p - (i + 1)), v = bare ? 0 : 1 - smooth(clamp((d - .1) / .34, 0, 1)), k = v.toFixed(3);
      if (k !== el._k) { el._k = k; el.style.opacity = k; el.style.visibility = v > .01 ? 'visible' : 'hidden'; el.style.pointerEvents = v > .6 ? 'auto' : 'none';
        el.style.transform = v >= 1 || reduce ? '' : `scale(${(.94 + .06 * v).toFixed(4)})`; }
      const on = v > .35;
      if (on !== !!el._on) { el._on = on; el.classList.toggle('on', on);
        if (!on && el.classList.contains('open')) setFilm(el, false);
        if (on) { if (W) W.seen(ids[i]); ticks[i].classList.add('seen'); items[i].classList.add('seen'); labels[ids[i]].classList.add('seen'); } }
    });
    state.focus = bare ? null : peek || (near >= 1 && off < .42 && mapE < .5 ? ids[near - 1] : null);
    /* at a stop the station stays in view beside its card: slide the picture right on wide screens, up on phones */
    const cur = near >= 1 ? panels[near - 1] : null, full = !!cur && (cur.classList.contains('open') || ids[near - 1] === 'hire');
    const slide = cur && !full && !bare ? parseFloat(cur._k || 0) * (1 - mapE) : 0, wideNow = window.innerWidth > 900 && window.innerWidth > window.innerHeight;
    state.sx = wideNow ? -.17 * slide : 0; state.sy = wideNow ? 0 : .02 * slide;
    state.dim = full && cover >= 1 && quiet > 20 && !peek && !mapOn;                              /* a panel fills the screen: let the world idle */

    /* labels: all of them at home and on the map; while travelling, the ones near the camera's path */
    const layer = Math.max(1 - smooth(clamp((p - .1) / .32, 0, 1)), smooth(clamp((mapE - .3) / .45, 0, 1)));
    const lv = ids.map((id, j) => W ? Math.max(layer, (1 - smooth(clamp((Math.abs(p - j - 1) - .2) / .6, 0, 1))) * (1 - cover)) : layer);
    const lk = layer.toFixed(2) + lv.map(v => v.toFixed(2)).join();
    if (lk !== labelKey) {
      labelKey = lk;
      if (!W) box.style.opacity = layer.toFixed(3);
      ids.forEach((id, j) => { const w = labels[id]; if (W) w.style.opacity = lv[j].toFixed(3); w.classList.toggle('act', lv[j] > .5); });
      (D.groups || []).forEach((g, i) => { if (W) labels['g' + i].style.opacity = layer.toFixed(3); });
    }
    const ik = mapE.toFixed(3);
    if (ik !== idx._k) { idx._k = ik; idx.style.visibility = mapOn || mapE > .005 ? 'visible' : 'hidden'; idx.style.opacity = Math.min(1, mapE * 1.6).toFixed(3);
      idx.style.transform = reduce || mapE >= 1 ? '' : `translateY(${((1 - out3(mapE)) * 28).toFixed(1)}px)`; }
    const s = Math.round(target);
    if (s !== shown) { shown = s; describe(s); }
    if (quiet > 12 && s !== settled) { settled = s; setHash(s, false); }
  }

  const hereN = $('hereN'), hereT = $('hereT'), prevB = $('prev'), nextB = $('next'), prevT = $('prevT'), nextT = $('nextT'), said = $('said');
  function describe(s) {
    hereN.textContent = s >= 1 ? s + ' of ' + N : N + ' stops';
    hereT.textContent = s >= 1 ? names[s - 1] : 'Home';
    here.setAttribute('aria-label', (s >= 1 ? 'Stop ' + s + ' of ' + N + ', ' + names[s - 1] : 'Home') + '. Show all stops');
    prevB.hidden = s < 1; prevT.textContent = s === 1 ? 'Home' : s > 1 ? names[s - 2] : '';
    prevB.setAttribute('aria-label', 'Previous: ' + prevT.textContent); prevB.title = prevT.textContent;
    nextT.textContent = s < N ? names[s] : 'Home'; nextB.setAttribute('aria-label', 'Next: ' + nextT.textContent); nextB.title = nextT.textContent;
    nextB.classList.toggle('first', s === 0);
    ticks.forEach((t, k) => t.classList.toggle('cur', k === s - 1));
    items.forEach((b, k) => { b.classList.toggle('cur', k === s - 1); if (k === s - 1) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); });
    ids.forEach((id, k) => labels[id].classList.toggle('cur', k === s - 1));
    document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.go ? ids[s - 1] === a.dataset.go : s >= 1 && !['how', 'hire'].includes(ids[s - 1])));
    said.textContent = s >= 1 ? 'Stop ' + s + ' of ' + N + ': ' + names[s - 1] : 'Home';
  }

  /* ---------- input: the mouse wheel, trackpad, touch, scrollbar, Space and Page keys are left entirely to the browser ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-map],[data-home]'); if (!t) return; e.preventDefault();
    if (t.dataset.go) go(ids.indexOf(t.dataset.go) + 1); else if (t.dataset.home) go(0); else setMap(true);
  });
  here.addEventListener('click', () => setMap(!mapOn));
  $('idxClose').addEventListener('click', () => setMap(false));
  prevB.addEventListener('click', () => go(stopNow() - 1));
  nextB.addEventListener('click', () => { const s = stopNow(); go(s >= N ? 0 : s + 1); });
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (k === 'Escape') { if (mapOn) { setMap(false); e.preventDefault(); } return; }
    if (k === '/' || k === 'm' || k === 'M') { setMap(!mapOn); e.preventDefault(); return; }
    if (mapOn) {
      const at = items.indexOf(document.activeElement);
      if (['ArrowDown', 'ArrowRight'].includes(k)) { (items[Math.min(items.length - 1, at + 1)] || items[0]).focus({ preventScroll: true }); e.preventDefault(); }
      else if (['ArrowUp', 'ArrowLeft'].includes(k)) { (items[Math.max(0, at - 1)] || items[0]).focus({ preventScroll: true }); e.preventDefault(); }
      return;
    }
    if (k === 'ArrowRight') { go(stopNow() + 1); e.preventDefault(); } else if (k === 'ArrowLeft') { go(stopNow() - 1); e.preventDefault(); }
  });
  window.addEventListener('wheel', e => { if (mapOn && !e.target.closest('#index')) setMap(false); }, { passive: true });
  window.addEventListener('popstate', () => { if (location.hash === '#map') { setMap(true); return; } go(ids.indexOf(location.hash.slice(1)) + 1, false); });
  let rz = 0;
  const relayout = () => { const at = stopNow(), exact = Math.abs(pOf(window.scrollY) - at) < .08; measure(); if (!pinned && exact) window.scrollTo(0, ys[at]); };
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 120); });
  window.addEventListener('load', () => { measure(); });

  /* ---------- start ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  measure();
  const first = pinned ? -1 : ids.indexOf(location.hash.slice(1));
  if (first >= 0) { window.scrollTo(0, ys[first + 1]); state.p = first + 1; }
  else if (!pinned && !location.hash) window.scrollTo(0, 0);
  if (location.hash === '#map' || qs.get('nav') === '1') setMap(true);
  if (pinned) state.p = pinAt;
  describe(pinned ? Math.round(pinAt) : first + 1); shown = pinned ? Math.round(pinAt) : first + 1;
  requestAnimationFrame(frame);
})();
