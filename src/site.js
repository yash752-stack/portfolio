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
  const home = $('home'), homeKids = Array.from(home.children);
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

  /* ---------- build: station labels, ticks, index ---------- */
  const box = $('wlabels'), labels = {}, ticksEl = $('ticks'), ticks = [], cols = $('idxCols'), items = [];
  const hoverIn = id => () => { if (W) W.hover(id); }, hoverOut = () => { if (W) W.hover(null); };
  D.stations.forEach((s, i) => {
    const w = document.createElement('div'), b = document.createElement('button');
    w.className = 'wl'; b.type = 'button'; b.tabIndex = -1; b.textContent = s.name;
    b.addEventListener('click', () => go(i + 1)); b.addEventListener('mouseenter', hoverIn(s.id)); b.addEventListener('mouseleave', hoverOut);
    w.appendChild(b); box.appendChild(w); labels[s.id] = w;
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
  const track = $('track'), idx = $('index'), here = $('here');
  /* The position lives in sy (1000 units per stop), not in the document's scroll offset: the page itself never scrolls. */
  const unit = 1000, measure = () => {}; let sy = 0;
  const pinP = qs.has('p') ? parseFloat(qs.get('p')) : NaN;
  const pinAt = pinId ? ids.indexOf(pinId) + 1 : isFinite(pinP) ? clamp(pinP, 0, N) : -1, pinned = pinAt >= 0;
  let mapOn = false, mapE = 0, tween = null, shown = -1, settledStop = -1, quiet = 0, lastT = 0, opener = null;
  const visited = new Set();
  const stopNow = () => pinned ? Math.round(pinAt) : tween ? tween.stop : clamp(Math.round(sy / unit), 0, N);

  function setHash(stop, push) {
    if (pinned) return;
    const want = stop >= 1 ? '#' + ids[stop - 1] : '';
    if ((location.hash || '') === want) return;
    try { history[push ? 'pushState' : 'replaceState'](null, '', want || location.pathname + location.search); } catch (e) { /* file:// in some browsers */ }
  }

  /* fly to a stop. Long jumps lift the camera towards the overview mid-flight, so the trip reads as one move, not a blur of stations */
  function go(stop, push) {
    stop = clamp(Math.round(stop), 0, N); setMap(false); peek = null; if (W) W.hover(null);
    if (push !== false) setHash(stop, true);
    if (pinned) return;
    const to = stop * unit, x = tween ? tween.x : sy, dist = Math.abs(to - x) / unit;
    if (reduce || (dist < .002 && !tween)) { tween = null; doc.classList.remove('flying'); sy = to; return; }
    doc.classList.add('flying');
    /* a critically damped spring carries the position to the stop. Asking for another stop mid-flight only moves the goal:
       speed is kept, so chained steps blend into one glide instead of stopping and starting. */
    tween = { x, v: tween ? tween.v : 0, to, stop, span: Math.max(1, Math.abs(to - x)), origin: tween ? tween.origin : Math.round(x / unit),
      w: dist > 1.6 ? 3.4 : 4.4, lift: clamp((dist - 1.5) / 3, 0, .85) };
  }

  function setMap(on) {
    if (on === mapOn) return;
    mapOn = on; body.classList.toggle('mapping', on);
    here.setAttribute('aria-expanded', String(on)); idx.inert = !on;
    if (on) {
      opener = document.activeElement; idx.style.visibility = 'visible';
      const t = items[stopNow() - 1] || items[0]; if (t) t.focus({ preventScroll: true });
    } else if (idx.contains(document.activeElement)) { (opener && opener !== body && document.contains(opener) ? opener : here).focus({ preventScroll: true }); }
  }

  /* ---------- the film loops inside a panel ---------- */
  const hostOf = el => el.querySelector('[data-scene],[data-gl]');
  function restart(el) {
    const h = hostOf(el); if (!h) return;
    if (h.dataset.scene) { if (!h._m && PF.mount) h._m = PF.mount(h, h.dataset.scene) || null; const r = h.querySelector('.replay'); if (r) r.click(); }
    else { if (!h._g && PF.glMount && PF.gls[h.dataset.gl]) h._g = PF.glMount(h, h.dataset.gl) || 1; if (h._replay) h._replay(); }
  }
  panels.forEach(el => { if (!el) return; el.inert = true; el._kids = Array.from(el.querySelectorAll(':scope > .ptext > *, :scope > .hire-in > *')); el._stage = el.querySelector(':scope > .pstage'); });

  /* a panel opens out of its station: the frame grows from the station's point on screen, then the film rises,
     then the text lines rise one after another. Every step is a function of o (0..1), and o is a function of p. */
  function paint(el, i, o) {
    const was = el._o || 0; el._o = o;
    if (o <= 0) { el.classList.remove('show', 'on'); el.inert = true; el.style.clipPath = ''; return; }
    if (!(was > 0)) { el.classList.add('show'); el._box = null; }
    const f = smooth(clamp(o / .55, 0, 1));
    if (f < 1 && !reduce) {
      const b = el._box || (el._box = el.getBoundingClientRect());
      let sx = b.width / 2, sy = b.height * .6;
      if (W && !bare) { const s = W.screenOf(ids[i]); sx = clamp(s[0] - b.left, 30, b.width - 30); sy = clamp(s[1] - b.top, 22, b.height - 22); }
      const q = 1 - f, r = (12 + 10 * f).toFixed(1);
      el.style.clipPath = `inset(${((sy - 20) * q).toFixed(1)}px ${((b.width - sx - 30) * q).toFixed(1)}px ${((b.height - sy - 20) * q).toFixed(1)}px ${((sx - 30) * q).toFixed(1)}px round ${r}px)`;
    } else el.style.clipPath = '';
    el.style.opacity = reduce ? smooth(clamp(o / .6, 0, 1)).toFixed(3) : Math.min(1, o * 6).toFixed(3);
    if (el._stage) {
      const g = smooth(clamp((o - .28) / .42, 0, 1));
      el._stage.style.opacity = g.toFixed(3);
      el._stage.style.transform = g >= 1 || reduce ? '' : `translateY(${((1 - g) * 26).toFixed(1)}px) scale(${(.965 + .035 * g).toFixed(4)})`;
    }
    const n = el._kids.length;
    el._kids.forEach((c, j) => {
      const t = out3(clamp((o - .36 - .36 * j / n) / .26, 0, 1));
      c.style.opacity = t.toFixed(3);
      c.style.transform = t >= 1 || reduce ? '' : `translateY(${((1 - t) * 20).toFixed(1)}px)`;
    });
    const on = o >= .55;
    if (on !== el.classList.contains('on')) {
      el.classList.toggle('on', on);
      if (on) { restart(el); if (W) W.seen(ids[i]); visited.add(i); ticks[i].classList.add('seen'); items[i].classList.add('seen'); labels[ids[i]].classList.add('seen'); }
    }
    el.inert = o < .6;
  }

  let homeKey = '', labelKey = '';
  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = lastT ? Math.min(.1, (ms - lastT) / 1000) : 1 / 60; lastT = ms;
    let fly = 0, flyP = -1;
    if (tween) {
      const w = tween.w, d = tween.x - tween.to, tmp = (tween.v + w * d) * dt, e = Math.exp(-w * dt);
      tween.x = tween.to + (d + tmp) * e; tween.v = (tween.v - w * tmp) * e;
      const k = clamp(1 - Math.abs(tween.to - tween.x) / tween.span, 0, 1);
      fly = tween.lift * Math.sin(Math.PI * k);
      flyP = tween.x / unit;
      if (Math.abs(tween.x - tween.to) < .4 && Math.abs(tween.v) < 4) { flyP = tween.to / unit; sy = tween.to; tween = null; doc.classList.remove('flying'); }
      else sy = tween.x;
    }
    const target = pinned ? pinAt : flyP >= 0 ? clamp(flyP, 0, N) : clamp(sy / unit, 0, N), before = state.p;   /* in flight the spring's own value is used: scrollY is rounded to whole pixels */
    /* a short, frame-rate independent follow: it rounds off wheel notches without lagging behind a trackpad */
    if (reduce || pinned || flyP >= 0) state.p = target;
    else { state.p += (target - state.p) * (1 - Math.exp(-dt / .075)); if (Math.abs(target - state.p) < .0006) state.p = target; }
    const mt = mapOn ? 1 : 0;
    mapE = reduce || pinned ? mt : mapE + (mt - mapE) * (1 - Math.exp(-dt / .11)); if (Math.abs(mapE - mt) < .002) mapE = mt;
    state.map = Math.max(mapE, fly);
    const p = state.p, near = Math.round(p), moving = Math.abs(p - before) > .0004 || (mapE > 0 && mapE < 1) || fly > 0;
    quiet = moving ? 0 : quiet + 1;

    /* panels */
    const dest = tween ? tween.stop : -1, orig = tween ? tween.origin : -1;
    let anyOpen = 0;
    panels.forEach((el, i) => {
      if (!el) return;
      const d = p - (i + 1);
      let o = d < 0 ? 1 - clamp((-d - .03) / .42, 0, 1) : 1 - clamp((d - .03) / .32, 0, 1);
      o *= 1 - state.map;
      if (bare || (dest >= 0 && dest !== i + 1 && orig !== i + 1)) o = 0;
      o = Math.round(o * 1000) / 1000;
      if (o !== el._o) paint(el, i, o);
      anyOpen = Math.max(anyOpen, o);
    });
    state.focus = bare ? null : peek || (near >= 1 && Math.abs(p - near) < .42 && state.map < .5 ? ids[near - 1] : null);
    state.dim = anyOpen >= 1 && quiet > 30 && !peek;   /* a settled open panel hides most of the world: let it idle */

    /* home: the headline lifts away line by line as the camera starts to move */
    const hk = homeKids.map((c, j) => { const t = smooth(clamp((p - .02 - j * .06) / .3, 0, 1)); return [(1 - t) * (1 - state.map), t]; });
    const key = hk.map(v => v[0].toFixed(3)).join();
    if (key !== homeKey) {
      homeKey = key; let vis = false;
      homeKids.forEach((c, j) => { c.style.opacity = hk[j][0].toFixed(3); c.style.transform = reduce || hk[j][1] <= 0 ? '' : `translateY(${(-hk[j][1] * 56).toFixed(1)}px)`; if (hk[j][0] > .001) vis = true; });
      home.style.visibility = vis ? '' : 'hidden'; home.classList.toggle('live', hk[hk.length - 1][0] > .5);
    }

    /* labels: all of them at home and on the map; while travelling, the ones near the camera's path, fading with distance */
    const layer = Math.max(1 - smooth(clamp((p - .1) / .32, 0, 1)), smooth(clamp((state.map - .3) / .45, 0, 1)));
    const lv = ids.map((id, j) => W ? Math.max(layer, (1 - smooth(clamp((Math.abs(p - j - 1) - .2) / .6, 0, 1))) * (1 - anyOpen)) : layer);
    const lk = layer.toFixed(2) + lv.map(v => v.toFixed(2)).join();
    if (lk !== labelKey) {
      labelKey = lk;
      if (!W) box.style.opacity = layer.toFixed(3);
      ids.forEach((id, j) => { const w = labels[id]; if (W) w.style.opacity = lv[j].toFixed(3); w.classList.toggle('act', lv[j] > .5); });
      (D.groups || []).forEach((g, i) => { if (W) labels['g' + i].style.opacity = layer.toFixed(3); });
    }

    /* index sheet follows the same eased value as the camera's pull-back */
    const ik = mapE.toFixed(3);
    if (ik !== idx._k) {
      idx._k = ik; idx.style.visibility = mapOn || mapE > .005 ? 'visible' : 'hidden';
      idx.style.opacity = Math.min(1, mapE * 1.6).toFixed(3);
      idx.style.transform = reduce || mapE >= 1 ? '' : `translateY(${((1 - out3(mapE)) * 28).toFixed(1)}px)`;
    }

    /* where am I: during a jump the bar already names the destination */
    const s = tween ? tween.stop : near;
    if (s !== shown) { shown = s; describe(s); }
    if (!tween && near !== settledStop && Math.abs(p - near) < .3) { settledStop = near; setHash(near, false); }
  }

  const hereN = $('hereN'), hereT = $('hereT'), prevB = $('prev'), nextB = $('next'), prevT = $('prevT'), nextT = $('nextT'), said = $('said');
  function describe(s) {
    hereN.textContent = s >= 1 ? s + ' of ' + N : N + ' stops';
    hereT.textContent = s >= 1 ? names[s - 1] : 'Home';
    here.setAttribute('aria-label', (s >= 1 ? 'Stop ' + s + ' of ' + N + ', ' + names[s - 1] : 'Home') + '. Show all stops');
    prevB.hidden = s < 1; prevT.textContent = s === 1 ? 'Home' : s > 1 ? names[s - 2] : '';
    prevB.setAttribute('aria-label', 'Previous: ' + prevT.textContent);
    nextT.textContent = s < N ? names[s] : 'Home'; nextB.setAttribute('aria-label', 'Next: ' + nextT.textContent);
    nextB.classList.toggle('first', s === 0);
    ticks.forEach((t, k) => t.classList.toggle('cur', k === s - 1));
    items.forEach((b, k) => { b.classList.toggle('cur', k === s - 1); if (k === s - 1) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); });
    ids.forEach((id, k) => labels[id].classList.toggle('cur', k === s - 1));
    document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.go ? ids[s - 1] === a.dataset.go : s >= 1 && !['how', 'hire'].includes(ids[s - 1])));
    said.textContent = s >= 1 ? 'Stop ' + s + ' of ' + N + ': ' + names[s - 1] : 'Home';
  }

  /* ---------- input ---------- */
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
    if (e.target.closest && e.target.closest('a,button') && (k === ' ' || k === 'Enter')) return;
    const s = stopNow();
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) { go(s + 1); e.preventDefault(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) { go(s - 1); e.preventDefault(); }
    else if (k === 'Home') { go(0); e.preventDefault(); } else if (k === 'End') { go(N); e.preventDefault(); }
  });
  /* wheel, trackpad and swipe: one gesture moves one stop, and the spring does the travelling. The page itself never scrolls
     by hand (html is overflow:hidden), so nothing can fight the flight or leave the camera between two stops. */
  const scrollsInside = (t, dy) => { for (let n = t; n && n !== body && n.nodeType === 1; n = n.parentNode) {
    if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY) && (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return true; } return false; };
  const step = dir => { const s = stopNow(); if (s + dir < 0 || s + dir > N) return; go(s + dir); };
  let acc = 0, lastWheel = 0, lock = 0;
  window.addEventListener('wheel', e => {
    if (pinned || e.ctrlKey) return;
    if (scrollsInside(e.target, e.deltaY)) return;
    e.preventDefault();
    if (mapOn) return;
    const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if (now - lastWheel > 200) acc = 0; lastWheel = now;
    if (now < lock) return;
    acc += dy;
    if (Math.abs(acc) >= 36) { step(acc > 0 ? 1 : -1); acc = 0; lock = now + (Math.abs(dy) >= 90 ? 260 : 820); }   /* a mouse notch may repeat quickly; a trackpad flick must spend its inertia first */
  }, { passive: false });
  let ty = 0, tx = 0, tOk = false;
  window.addEventListener('touchstart', e => { tOk = !pinned && !mapOn && e.touches.length === 1 && !e.target.closest('#index'); ty = e.touches[0].clientY; tx = e.touches[0].clientX; }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (!tOk) return; const dy = ty - e.touches[0].clientY, dx = tx - e.touches[0].clientX;
    if (Math.abs(dy) < 46 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
    if (scrollsInside(e.target, dy)) { tOk = false; return; }
    tOk = false; step(dy > 0 ? 1 : -1);
  }, { passive: true });
  window.addEventListener('popstate', () => { if (location.hash === '#map') { setMap(true); return; } go(ids.indexOf(location.hash.slice(1)) + 1, false); });
  window.addEventListener('resize', () => {
    const at = tween ? tween.stop : Math.round(state.p), old = unit; measure();
    panels.forEach(el => { if (el) el._box = null; });
    if (!pinned && Math.abs(unit - old) > 1) { tween = null; doc.classList.remove('flying'); sy = at * unit; state.p = at; }
  });

  /* ---------- start ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const first = pinned ? -1 : ids.indexOf(location.hash.slice(1));
  if (first >= 0) { sy = (first + 1) * unit; state.p = first + 1; }
  else if (!pinned && !location.hash) sy = 0;
  if (location.hash === '#map' || qs.get('nav') === '1') setMap(true);
  if (pinned) state.p = pinAt;
  describe(pinned ? Math.round(pinAt) : first + 1); shown = pinned ? Math.round(pinAt) : first + 1;
  requestAnimationFrame(frame);
})();
