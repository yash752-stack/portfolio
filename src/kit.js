/* PF kit: the scene engine for the portfolio.
   Every scene is a pure function of time: frame(t, now, E, K).
   t   = timeline seconds (0..dur, seekable, holds at dur)
   now = wall-clock seconds that never stops (for small ambient loops)
   Scenes register with PF.scene({...}). See SCENE-CONTRACT.md. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  /* dirty-checked writers: only touch the DOM when a value changed */
  const setA = (e, name, v) => {
    if (!e) return;
    const c = e._a || (e._a = {});
    if (c[name] !== v) { c[name] = v; e.setAttribute(name, v); }
  };
  const setS = (e, name, v) => {
    if (!e) return;
    const c = e._s || (e._s = {});
    if (c[name] !== v) { c[name] = v; e.style[name] = v; }
  };
  const q = (v, n) => Math.round(v * n) / n;

  const K = {
    NS, clamp, lerp, setA, setS,
    /* palette, same values as the CSS variables */
    C: {
      ground: '#08090D', card: '#11131A', tint: '#1A1D27', line: '#2A2F3D', grey: '#5D6679',
      ink: '#E8ECF4', ink2: '#A9B1C2', ink3: '#707A8E',
      agent: '#C9D0DE', agent2: '#8A93A6', live: '#FFB84D', done: '#3FE0A5', night: '#08090D', skin: '#E3B38F', skin2: '#CF9B78'
    },
    /* easing */
    ease: t => 1 - Math.pow(1 - clamp(t, 0, 1), 3),
    io: t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    q2: t => { t = clamp(t, 0, 1); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    back: t => { t = clamp(t, 0, 1); const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    spr: t => { t = clamp(t, 0, 1); return t >= 1 ? 1 : 1 - Math.exp(-6 * t) * (Math.cos(7.5 * t) + .8 * Math.sin(7.5 * t)); },
    tri: k => { k = ((k % 1) + 1) % 1; return k < .5 ? k * 2 : 2 - k * 2; },
    /* time window -> 0..1 */
    seg: (t, a, b) => clamp((t - a) / (b - a), 0, 1),
    /* in-and-out window: 0 before a, 1 between a+fi and b-fo, 0 after b */
    win: (t, a, b, fi = .4, fo = .4) => Math.min(clamp((t - a) / fi, 0, 1), clamp((b - t) / fo, 0, 1)),

    /* entrances. All take k in 0..1. They write CSS opacity/transform,
       so the element must NOT also carry a transform="" attribute:
       position with a parent <g transform>, animate the child. */
    show: (e, k) => { const v = q(clamp(k, 0, 1), 200); setS(e, 'opacity', v); setS(e, 'display', v <= 0 ? 'none' : ''); },
    pop: (e, k) => { const o = q(clamp(k * 1.6, 0, 1), 200); setS(e, 'opacity', o); setS(e, 'display', o <= 0 ? 'none' : '');
      setS(e, 'transform', `scale(${q(.72 + .28 * K.back(k), 1000)})`); },
    rise: (e, k, d = 18) => { const v = K.ease(k), o = q(v, 200); setS(e, 'opacity', o); setS(e, 'display', o <= 0 ? 'none' : '');
      setS(e, 'transform', `translateY(${q((1 - v) * d, 10)}px)`); },
    slide: (e, k, dx = 0, dy = 0) => { const v = K.ease(k), o = q(v, 200); setS(e, 'opacity', o); setS(e, 'display', o <= 0 ? 'none' : '');
      setS(e, 'transform', `translate(${q((1 - v) * dx, 10)}px,${q((1 - v) * dy, 10)}px)`); },
    /* stroke draw-on for <path>/<line>/<polyline>/<circle> */
    draw: (e, k) => {
      if (!e) return;
      if (e._L == null) { e._L = e.getTotalLength(); e.style.strokeDasharray = e._L; }
      k = q(clamp(k, 0, 1), 500);
      setS(e, 'strokeDashoffset', e._L * (1 - k)); setS(e, 'visibility', k > 0 ? 'visible' : 'hidden');
    },
    /* point on a path at k 0..1 -> {x,y} */
    at: (path, k) => { if (path._L2 == null) path._L2 = path.getTotalLength(); return path.getPointAtLength(path._L2 * clamp(k, 0, 1)); },
    /* place a group: writes the transform ATTRIBUTE (use on elements you do not pop/rise) */
    put: (e, x, y, s = 1, r = 0) => setA(e, 'transform', `translate(${q(x, 10)} ${q(y, 10)})${r ? ` rotate(${q(r, 10)})` : ''}${s !== 1 ? ` scale(${q(s, 1000)})` : ''}`),
    /* arcing hop from A to B: returns [x,y] */
    hop: (A, B, k, L = 60) => [lerp(A[0], B[0], K.io(k)), lerp(A[1], B[1], K.io(k)) - Math.sin(Math.PI * clamp(k, 0, 1)) * L],
    /* typewriter */
    type: (e, str, k) => { const n = Math.round(str.length * clamp(k, 0, 1)); if (e._n !== n) { e._n = n; e.textContent = str.slice(0, n); } },
    /* counter: writes rounded number with optional prefix/suffix */
    count: (e, from, to, k, fmt) => { const v = lerp(from, to, K.io(k)); const s = fmt ? fmt(v) : String(Math.round(v)); if (e._t !== s) { e._t = s; e.textContent = s; } },
    text: (e, s) => { if (e && e._t !== s) { e._t = s; e.textContent = s; } },
    /* stagger over a list */
    stag: (els, t, t0, gap, dur, fn) => els.forEach((e, i) => fn(e, K.seg(t, t0 + i * gap, t0 + i * gap + dur), i)),
    /* decaying shake offset in px */
    vib: (k, amp = 4) => Math.sin(k * 38) * amp * (1 - clamp(k, 0, 1)),
    /* expanding ring: set on a <circle> */
    burst: (e, k, r0 = 6, r1 = 40) => { k = clamp(k, 0, 1); setA(e, 'r', q(lerp(r0, r1, K.ease(k)), 10)); setS(e, 'opacity', q(k <= 0 || k >= 1 ? 0 : (1 - k) * .7, 200)); },
    /* camera for a world group: centre (x,y) of the world shown at zoom z */
    cam: (g, x, y, z, cx = 600, cy = 380) => setA(g, 'transform', `translate(${cx} ${cy}) scale(${q(z, 10000)}) translate(${q(-x, 100)} ${q(-y, 100)})`),
    /* keyframed camera: keys = [[t0,t1,x,y,z,bump?],...] start = [x,y,z]; returns [x,y,z] */
    camK: (t, start, keys) => { let [x, y, z] = start, bump = 1; keys.forEach(([a, b, X, Y, Z, bm]) => { const r = K.seg(t, a, b), k = K.io(r);
      x = lerp(x, X, k); y = lerp(y, Y, k); z = lerp(z, Z, k); bump *= 1 - (bm || 0) * Math.sin(Math.PI * r); }); return [x, y, z * bump]; },

    /* line icons on a 24 grid. K.icon('user', x, y, size, cls) -> SVG string */
    ICONS: {
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
      doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
      key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
      shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
      cam: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>',
      eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
      mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
      phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
      chat: '<path d="M4 5h16v11H9l-5 4z"/>',
      db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
      search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
      bolt: '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
      check: '<path d="M5 12l5 5 9-10"/>',
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
      code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
      cloud: '<path d="M7 18a4 4 0 010-8 6 6 0 0111.5 1.5A3.5 3.5 0 0118 18z"/>',
      chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
      bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4"/>',
      sheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
      card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>',
      play: '<path d="M7 4l13 8-13 8z"/>',
      cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
      brain: '<path d="M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 0V7a3 3 0 00-3-3zM15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 0"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
      home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
      layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
      pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
      book: '<path d="M4 5a2 2 0 012-2h14v16H6a2 2 0 00-2 2zM4 21V5M9 8h7"/>',
      game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>',
      robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6M2 13v3M22 13v3"/><circle cx="12" cy="3.4" r="1"/>',
      film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5"/>',
      finger: '<path d="M7 20c-1-3-1-6 0-9a5 5 0 0110 0c.6 3 .4 6-.4 9M10 20c-.6-3-.6-6 0-8a2 2 0 014 0c.5 2.6.4 5.4-.2 8M4.5 15c-.3-2.500-.1-5 1-7M18.800 8.500c.5 1.500.8 3 .8 5"/>'
    },
    icon: (name, x, y, s = 24, cls = 'ic') => `<g class="${cls}" transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="none">${K.ICONS[name] || K.ICONS.gear}</g>`,
    /* icon tile: white rounded square with offset shadow + icon; centred on x,y */
    tile: (name, x, y, s = 54, cls = 'ic') => `<g transform="translate(${x} ${y})"><rect x="${-s / 2 + 3}" y="${-s / 2 + 5}" width="${s}" height="${s}" rx="16" class="sh"/><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="16" class="tl"/>${K.icon(name, 0, 0, s * .46, cls)}</g>`,
    /* pill label centred on x,y. cls: 'pl' white, 'pl n' navy, 'pl a' live, 'pl d' done */
    pill: (txt, x, y, cls = 'pl', w) => { w = w || Math.max(48, txt.length * 7.6 + 26); return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-14" width="${w}" height="28" rx="14" class="${cls}"/><text y="4.500" text-anchor="middle" class="${cls.replace(/^pl/, 'pt')}">${txt}</text></g>`; },
    /* skeleton text bars (fake body text) */
    bars: (x, y, widths, gap = 12, h = 5, cls = 'bar') => widths.map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="${h}" rx="${h / 2}" class="${cls}"/>`).join(''),
    /* collect every [data-e] inside root into an object; repeated names become arrays under A */
    collect: root => { const E = {}, A = {}; root.querySelectorAll('[data-e]').forEach(n => { const k = n.getAttribute('data-e'); E[k] = n; });
      root.querySelectorAll('[data-a]').forEach(n => { const k = n.getAttribute('data-a'); (A[k] || (A[k] = [])).push(n); }); E.A = A; return E; }
  };

  /* ---------- registry + runner ---------- */
  const PF = window.PF = window.PF || {};
  PF.K = K; PF.scenes = PF.scenes || {};
  PF.scene = def => { PF.scenes[def.id] = def; if (PF._late) PF._late(def); };

  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* mount one scene into a host element (.stage). opts.fixedT freezes the timeline (harness). */
  PF.mount = (host, id, opts = {}) => {
    const def = PF.scenes[id]; if (!def) return null;
    const W = def.w || 1200, H = def.h || 760;
    host.innerHTML = `<svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${(def.label || def.id).replace(/"/g, '')}">${def.svg}</svg>` +
      (opts.bare ? '' : `<button class="replay" type="button" aria-label="Replay animation"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 108-8M4 4v5h5"/></svg></button><i class="prog"><b></b></i>`);
    const svg = host.querySelector('svg.scene'), E = K.collect(svg);
    E.svg = svg;
    const bar = host.querySelector('.prog b'), dur = def.dur || 20;
    const st = { t: 0, start: null, vis: false, raf: 0, done: false };
    try { def.init && def.init(E, K); } catch (err) { console.error('scene init ' + id, err); }
    const paint = (t, now) => { try { def.frame(t, now, E, K); } catch (err) { if (!st.err) { st.err = 1; console.error('scene frame ' + id, err); } } };
    if (opts.fixedT != null) { /* harness: replay up to t so stateful bits settle, then freeze */
      for (let s = 0; s < opts.fixedT; s += .25) paint(s, s);
      paint(opts.fixedT, opts.fixedT); return st;
    }
    if (reduce) { paint(dur, dur); return st; }
    paint(0, 0);
    const loop = ms => {
      st.raf = 0; if (!st.vis) return;
      const now = ms / 1000; if (st.start == null) st.start = now - st.t;
      st.t = Math.min(dur, now - st.start);
      paint(st.t, now);
      if (bar) bar.style.transform = `scaleX(${(st.t / dur).toFixed(4)})`;
      st.raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(es => es.forEach(en => {
      st.vis = en.isIntersecting && en.intersectionRatio > .25;
      if (st.vis) { st.start = null; if (!st.raf) st.raf = requestAnimationFrame(loop); }
    }), { threshold: [0, .25, .5] });
    io.observe(host);
    const rp = host.querySelector('.replay');
    if (rp) rp.addEventListener('click', () => { st.t = 0; st.start = null; if (!st.raf && st.vis) st.raf = requestAnimationFrame(loop); });
    return st;
  };

  /* mount every .stage[data-scene] on the page */
  PF.boot = () => {
    document.querySelectorAll('.stage[data-scene]').forEach(h => { if (!h._m && h.offsetWidth > 0) { h._m = PF.mount(h, h.getAttribute('data-scene')) || null; } });
  };
  PF._late = def => { document.querySelectorAll(`.stage[data-scene="${def.id}"]`).forEach(h => { if (!h._m && h.offsetWidth > 0) h._m = PF.mount(h, def.id); }); };  /* hidden hosts are mounted later, when their slide is shown */
  if (document.readyState !== 'loading') setTimeout(PF.boot, 0); else document.addEventListener('DOMContentLoaded', PF.boot);
})();
