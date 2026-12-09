/* PF.gl: three.js pieces. Each registers with
     PF.gl({ id, dur, init(ctx) { ...; return { frame(t, now), resize(w, h) } } })
   ctx = { THREE, K, canvas, renderer, host, w, h, mobile }
   The runner owns the renderer, the resize handling and the loop; it only runs while the host is on screen.
   t = timeline seconds (0..dur, holds), now = wall clock seconds. frame() must render. */
(function () {
  'use strict';
  const PF = window.PF = window.PF || {};
  PF.gls = PF.gls || {};
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  PF.glMount = (host, id, opts = {}) => {
    const def = PF.gls[id]; if (!def || !window.THREE) return null;
    const THREE = window.THREE;
    const canvas = document.createElement('canvas'); canvas.className = 'glc'; canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.fixedT }); }
    catch (e) { host.classList.add('no-gl'); return null; }
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    const size = () => [Math.max(2, host.clientWidth), Math.max(2, host.clientHeight)];
    let [w, h] = size(); renderer.setSize(w, h, false);
    const ctx = { THREE, K: PF.K, canvas, renderer, host, w, h, mobile };
    let api; try { api = def.init(ctx); } catch (e) { console.error('gl init ' + id, e); return null; }
    api.resize && api.resize(w, h);
    const dur = def.dur || 20, st = { t: 0, start: null, vis: false, raf: 0 };
    const paint = (t, now) => { try { api.frame(t, now); } catch (e) { if (!st.err) { st.err = 1; console.error('gl frame ' + id, e); } } };
    new ResizeObserver(() => { [w, h] = size(); renderer.setSize(w, h, false); api.resize && api.resize(w, h); if (!st.raf) paint(st.t, st.t); }).observe(host);
    if (opts.fixedT != null) { for (let s = 0; s < opts.fixedT; s += .1) paint(s, s); paint(opts.fixedT, opts.fixedT); return st; }
    if (reduce && !host.dataset.scroll) { paint(dur, dur); return st; }
    paint(0, 0);
    /* data-scroll="#track": the timeline follows scroll progress through that tall track element
       (0 at its top reaching the viewport top, 1 when its bottom reaches the viewport bottom), eased toward the target */
    const track = host.dataset.scroll ? document.querySelector(host.dataset.scroll) : null;
    const prog = () => { const r = track.getBoundingClientRect(), span = Math.max(1, r.height - window.innerHeight); return Math.min(1, Math.max(0, -r.top / span)); };
    const loop = ms => { st.raf = 0; if (!st.vis) return; const now = ms / 1000;
      if (track) { const target = prog() * dur; st.t += (target - st.t) * (Math.abs(target - st.t) < .002 ? 1 : .14); }
      else { if (st.start == null) st.start = now - st.t; st.t = Math.min(dur, now - st.start); }
      paint(st.t, now); st.raf = requestAnimationFrame(loop); };
    new IntersectionObserver(es => es.forEach(en => { st.vis = en.isIntersecting; if (st.vis) { st.start = null; if (!st.raf) st.raf = requestAnimationFrame(loop); } }), { threshold: [0, .1] }).observe(host);
    host._replay = () => { st.t = 0; st.start = null; };
    return st;
  };
  PF.gl = def => { PF.gls[def.id] = def; document.querySelectorAll(`[data-gl="${def.id}"]`).forEach(h => { if (!h._g && h.offsetWidth > 0) h._g = PF.glMount(h, def.id) || 1; }); };
  const boot = () => document.querySelectorAll('[data-gl]').forEach(h => { if (!h._g && h.offsetWidth > 0 && PF.gls[h.getAttribute('data-gl')]) h._g = PF.glMount(h, h.getAttribute('data-gl')) || 1; });
  if (document.readyState !== 'loading') setTimeout(boot, 0); else document.addEventListener('DOMContentLoaded', boot);
})();
