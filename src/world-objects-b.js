/* Station objects, set B: vektor, jobhunter, renewal, camview, cardcheck, decks, hire.
   Each builder fills a THREE.Group with a small diorama of its project and returns a per-frame function of time (seconds).
   Static parts are merged per colour (one draw call per colour per station); repeated parts are instanced.
   Colour (PALETTE.md): bodies are neutral (coal, slate, graphite, grey), edges steel/pearl, lit faces pearl.
   Gold = the thing being worked on right now. Mint = verified / finished, only at the end of a beat.
   Every object runs one story loop: work arrives -> gold while processed -> mint when verified -> rests -> repeats. */
(function () {
  'use strict';
  const PF = window.PF = window.PF || {}; const O = PF.worldObj = PF.worldObj || {};
  const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor, min = Math.min, max = Math.max;
  const fr = x => x - floor(x);
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  /* cubic ease in-out between a and b */
  const ez = (a, b, x) => { x = cl((x - a) / (b - a)); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  /* ease out with a small overshoot (a landing) */
  const ob = (a, b, x) => { x = cl((x - a) / (b - a)) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
  const hash = n => fr(sin(n * 127.1 + 311.7) * 43758.5453);
  const mod = (a, n) => ((a % n) + n) % n;

  /* the palette, by role. Uses the new T.C meanings when they have landed (T.C.COAL exists), else the PALETTE.md values. */
  function pal(T) {
    const C = T.C, N = C.COAL != null;
    return {
      COAL: C.COAL || 0x11131A, SLATE: N ? C.DARK : 0x1A1D27, SEAM: C.SEAM || 0x2A2F3D, GRAPH: N ? C.IND : 0x3A4152,
      GREY: 0x5D6679, STEEL: N ? C.VIO : 0x8A93A6, LSTEEL: 0xA9B1C2, SOFT: 0xC9D0DE, PEARL: N ? C.PALE : 0xE8ECF4,
      GOLD: N ? C.LIVE : 0x6FC3FF, GOLD_HI: C.GOLD_HI || 0xC9E8FF, DEEP: 0x2F7FBF, MINT: N ? C.DONE : 0xE8ECF4
    };
  }

  /* the angle that turns a part of station group g to face outward from the world centre (robust to a missing parent) */
  const outward = g => { const p = g.parent, x = p && p.position ? p.position.x : 0, z = p && p.position ? p.position.z : 0; return (x || z ? Math.atan2(x, z) : 0) - g.rotation.y; };

  /* ---------- shared helpers (made once per world) ---------- */
  function lib(T) {
    if (T.__wob) return T.__wob;
    const THREE = T.THREE, lm = {}, bm = {}, sm2 = {};
    const line = c => lm[c] || (lm[c] = new THREE.LineBasicMaterial({ color: c }));
    const basic = c => bm[c] || (bm[c] = new THREE.MeshBasicMaterial({ color: c }));
    /* glossy body material: T.M when it already gives a standard (env-mapped) material, else our own standard material */
    const solid = c => { if (sm2[c]) return sm2[c]; let m = T.M(c); if (!m || !m.isMeshStandardMaterial) m = new THREE.MeshStandardMaterial({ color: c, metalness: .5, roughness: .42, flatShading: true }); return (sm2[c] = m); };
    const ownSolid = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, metalness: .5, roughness: .42, flatShading: true }, o || {}));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const place = (geo, x, y, z, rx, ry, rz) => { eu.set(rx || 0, ry || 0, rz || 0); q.setFromEuler(eu); m4.compose(pv.set(x || 0, y || 0, z || 0), q, one); return geo.applyMatrix4(m4); };
    function merge(list, solidGeo) {
      let nv = 0, ni = 0;
      list.forEach(gg => { const c = gg.attributes.position.count; nv += c; ni += gg.index ? gg.index.count : c; });
      const pos = new Float32Array(nv * 3), nor = solidGeo ? new Float32Array(nv * 3) : null, idx = solidGeo ? new Uint32Array(ni) : null;
      let vo = 0, o = 0;
      list.forEach(gg => {
        const c = gg.attributes.position.count; pos.set(gg.attributes.position.array.subarray(0, c * 3), vo * 3);
        if (solidGeo) { nor.set(gg.attributes.normal.array.subarray(0, c * 3), vo * 3);
          if (gg.index) { const a = gg.index.array; for (let i = 0; i < a.length; i++) idx[o++] = a[i] + vo; } else for (let i = 0; i < c; i++) idx[o++] = vo + i; }
        vo += c; gg.dispose();
      });
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (solidGeo) { out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(new THREE.BufferAttribute(idx, 1)); }
      return out;
    }
    /* a kit collects static parts and merges them per colour: s = glossy solid, b = unlit (a light), line = edge lines */
    function kit() {
      const S = new Map(), B = new Map(), L = new Map();
      const push = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
      const k = {
        s(geo, c, x, y, z, rx, ry, rz, ec) { place(geo, x, y, z, rx, ry, rz); push(S, c, geo); if (ec != null) push(L, ec, new THREE.EdgesGeometry(geo, 25)); return k; },
        b(geo, c, x, y, z, rx, ry, rz, ec) { place(geo, x, y, z, rx, ry, rz); push(B, c, geo); if (ec != null) push(L, ec, new THREE.EdgesGeometry(geo, 25)); return k; },
        box(w, h, d, c, x, y, z, ec, rx, ry, rz) { return k.s(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, ec); },
        bbox(w, h, d, c, x, y, z, ec, rx, ry, rz) { return k.b(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, ec); },
        cyl(rt, rb, h, n, c, x, y, z, ec, rx, ry, rz) { return k.s(new THREE.CylinderGeometry(rt, rb, h, n), c, x, y, z, rx, ry, rz, ec); },
        /* a bar from (x1,y1,z1) to (x2,y2,z2), w wide (horizontal) and h thick */
        seg(x1, y1, z1, x2, y2, z2, w, h, c, ec) {
          va.set(x1, y1, z1); vb.set(x2, y2, z2); const geo = new THREE.BoxGeometry(w, h, va.distanceTo(vb));
          m4.lookAt(va, vb, UP); m4.setPosition((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); geo.applyMatrix4(m4);
          push(S, c, geo); if (ec != null) push(L, ec, new THREE.EdgesGeometry(geo, 25)); return k;
        },
        line(arr, c) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); push(L, c, gg); return k; },
        done(g) {
          S.forEach((a, c) => g.add(new THREE.Mesh(merge(a, true), solid(c))));
          B.forEach((a, c) => g.add(new THREE.Mesh(merge(a, true), basic(c))));
          L.forEach((a, c) => g.add(new THREE.LineSegments(merge(a, false), line(c))));
        }
      };
      return k;
    }
    const edge = (mesh, c, own) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), own ? new THREE.LineBasicMaterial({ color: c }) : line(c)); mesh.add(l); return l; };
    const sprite = (p, c, s, x, y, z) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(s, s, 1); sp.position.set(x || 0, y || 0, z || 0); p.add(sp); return sp; };
    const mesh = (p, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); p.add(m); return m; };
    const own = c => new THREE.MeshBasicMaterial({ color: c });
    const add = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const inst = (p, geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; p.add(m); return m; };
    const tex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const boxEdges = (a, cx, cy, cz, w, h, d) => { const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
      a.push(x0, y0, z0, x1, y0, z0, x1, y0, z0, x1, y0, z1, x1, y0, z1, x0, y0, z1, x0, y0, z1, x0, y0, z0,
        x0, y1, z0, x1, y1, z0, x1, y1, z0, x1, y1, z1, x1, y1, z1, x0, y1, z1, x0, y1, z1, x0, y1, z0,
        x0, y0, z0, x0, y1, z0, x1, y0, z0, x1, y1, z0, x1, y0, z1, x1, y1, z1, x0, y0, z1, x0, y1, z1); };
    /* dashes between two points */
    const dash = (a, x0, y0, z0, x1, y1, z1, n, fill) => { for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + (fill || .55)) / n;
      a.push(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, z0 + (z1 - z0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1, z0 + (z1 - z0) * t1); } };
    /* soft dark ground patches: a radial blob and a shadow that fades along +x */
    const blobTex = tex(64, 64, (x, w, h) => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.6, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
    const shadowTex = tex(128, 32, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.92)'); gr.addColorStop(.55, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(0, 3, w, h - 6); x.globalCompositeOperation = 'destination-out'; const gv = x.createLinearGradient(0, 0, 0, h); gv.addColorStop(0, 'rgba(0,0,0,1)'); gv.addColorStop(.2, 'rgba(0,0,0,0)'); gv.addColorStop(.8, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = gv; x.fillRect(0, 0, w, h); });
    const darkMat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: 0xffffff });
    return (T.__wob = { THREE, kit, merge, place, edge, sprite, mesh, own, add, inst, tex, boxEdges, dash, basic, line, solid, ownSolid, blobTex, shadowTex, darkMat });
  }

  /* ======================= VEKTOR: a house on its plot, the real sun, the cost ======================= */
  O.vektor = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3, GY = Y + .06, WALL = C.LSTEEL;
    K.box(2.0, .06, 1.64, C.GRAPH, 0, Y + .03, 0, C.SOFT);                    // the plot
    const ln = [];
    for (let i = -6; i <= 6; i++) ln.push(i * .15, GY + .002, -.8, i * .15, GY + .002, .8);
    for (let i = -5; i <= 5; i++) ln.push(-.98, GY + .002, i * .15, .98, GY + .002, i * .15);
    K.line(ln, C.GREY);
    const dl = []; [[-.9, -.72, .9, -.72], [.9, -.72, .9, .72], [.9, .72, -.9, .72], [-.9, .72, -.9, -.72]].forEach(([a, b, c, d]) => L.dash(dl, a, GY + .004, b, c, GY + .004, d, 14));
    K.line(dl, C.SOFT);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => K.cyl(.022, .022, .16, 6, C.PEARL, a * .96, GY + .08, b * .78));
    /* a soft contact shadow so the house sits on the ground */
    const ao = L.mesh(g, new THREE.PlaneGeometry(1.55, 1.15), L.darkMat(L.blobTex), -.05, GY + .003, -.02); ao.rotation.x = -PI / 2; ao.material.opacity = .85;

    /* the house: walls with real openings, glass, sills, a gabled roof and a low wing with a terrace */
    const F = GY + .045, H = .56, TOP = F + H, t = .05, panes = [];
    K.box(1.14, .045, .82, C.SLATE, -.17, GY + .0225, -.02, C.STEEL);
    K.box(.6, .03, .64, C.SLATE, .6, GY + .015, -.03, C.STEEL);
    const piece = (x0, x1, y0, y1, z0, z1) => { if (x1 - x0 > .002 && y1 - y0 > .002 && z1 - z0 > .002) K.box(x1 - x0, y1 - y0, z1 - z0, WALL, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
    const wall = (ax, a0, a1, c, ops, hgt) => {
      const top = F + hgt; let cur = a0;
      const P = (u0, u1, y0, y1) => ax === 'x' ? piece(u0, u1, y0, y1, c - t / 2, c + t / 2) : piece(c - t / 2, c + t / 2, y0, y1, u0, u1);
      ops.forEach(([u0, u1, lo, hi, door]) => {
        P(cur, u0, F, top); P(u0, u1, F, lo); P(u0, u1, hi, top); cur = u1;
        const mu = (u0 + u1) / 2, mh = (lo + hi) / 2, w = u1 - u0, h = hi - lo, X = ax === 'x';
        if (door) { K.box(X ? w : .025, h, X ? .025 : w, C.SLATE, X ? mu : c, mh, X ? c : mu, C.LSTEEL); K.box(.02, .02, .02, C.PEARL, X ? mu + w * .32 : c + .02, mh, X ? c + .02 : mu); return; }
        panes.push(L.place(new THREE.BoxGeometry(X ? w : .012, h, X ? .012 : w), X ? mu : c, mh, X ? c : mu));
        K.box(X ? .014 : .022, h, X ? .022 : .014, C.SOFT, X ? mu : c, mh, X ? c : mu);
        K.box(X ? w : .022, .012, X ? .022 : w, C.SOFT, X ? mu : c, mh + h * .12, X ? c : mu);
        K.box(X ? w + .04 : t + .05, .018, X ? t + .05 : w + .04, C.PEARL, X ? mu : c, lo - .009, X ? c : mu);
      });
      P(cur, a1, F, top);
    };
    wall('x', -.7, .36, .34 - t / 2, [[-.6, -.4, .56, .84], [-.24, -.04, F, .82, 1], [.1, .3, .56, .84]], H);
    wall('x', -.7, .36, -.38 + t / 2, [[-.6, -.4, .56, .84], [-.26, -.06, .56, .84], [.1, .3, .56, .84]], H);
    wall('z', -.38 + t, .34 - t, -.7 + t / 2, [[-.14, .1, .56, .84]], H);
    wall('z', -.38 + t, .34 - t, .36 - t / 2, [], H);
    wall('x', .36, .84, .24 - t / 2, [[.42, .78, F + .03, F + .29]], .34);
    wall('x', .36, .84, -.3 + t / 2, [], .34);
    wall('z', -.3 + t, .24 - t, .84 - t / 2, [[-.16, .08, .52, .66]], .34);
    K.box(.3, .022, .13, C.SLATE, -.14, .86, .4, C.PEARL);                     // door canopy
    const ol = []; L.boxEdges(ol, -.17, F + H / 2, -.02, 1.062, H, .722); L.boxEdges(ol, .6, F + .17, -.03, .482, .34, .542); K.line(ol, C.PEARL);
    const WT = F + .34;
    K.box(.52, .04, .6, C.GRAPH, .6, WT + .02, -.03, C.PEARL);                 // wing roof = terrace
    const rl = [], ry = WT + .12;
    [[.38, -.32], [.84, -.32], [.84, .26], [.38, .26]].forEach(([x, z]) => K.box(.014, .1, .014, C.PEARL, x, WT + .09, z));
    rl.push(.38, ry, -.32, .84, ry, -.32, .84, ry, -.32, .84, ry, .26, .84, ry, .26, .38, ry, .26);
    for (let i = 1; i < 6; i++) { const z = -.32 + i * .097; rl.push(.84, WT + .04, z, .84, ry, z); }
    K.line(rl, C.LSTEEL);
    const a = .4887, hd = .43, zc = -.02, rise = hd * Math.tan(a);
    K.box(1.2, .035, .5, C.SLATE, -.17, TOP + rise / 2 + .02, zc + hd / 2, C.PEARL, a, 0, 0);
    K.box(1.2, .035, .5, C.SLATE, -.17, TOP + rise / 2 + .02, zc - hd / 2, C.PEARL, -a, 0, 0);
    for (let i = 1; i < 8; i++) [-1, 1].forEach(s => K.box(.008, .012, .46, C.GRAPH, -.77 + i * .15, TOP + rise / 2 + .042, zc + s * hd / 2, null, s * a, 0, 0));   // standing seams
    K.box(1.22, .03, .05, C.PEARL, -.17, TOP + rise + .035, zc);
    const tri = new THREE.Shape(); tri.moveTo(-.36, 0); tri.lineTo(.36, 0); tri.lineTo(0, rise); tri.closePath();
    [-.7, .36 - t].forEach(x => K.s(new THREE.ExtrudeGeometry(tri, { depth: t, bevelEnabled: false }), WALL, x, TOP, zc, 0, PI / 2, 0, C.PEARL));
    [-.705, .365].forEach(x => K.cyl(.045, .045, .02, 12, C.SLATE, x, TOP + .08, zc, C.STEEL, 0, 0, PI / 2));
    K.box(.09, .3, .09, C.SLATE, -.46, TOP + .2, -.15, C.STEEL);
    [[-.13, .47], [-.17, .59], [-.12, .71]].forEach(([x, z]) => K.box(.13, .012, .09, C.GRAPH, x, GY + .006, z));
    [[.72, .56, .13], [-.84, .6, .12], [-.85, -.56, .14], [.3, .62, .08]].forEach(([x, z, r]) => {
      K.cyl(.018, .024, r * 1.3, 5, C.SLATE, x, GY + r * .65, z);
      K.s(new THREE.IcosahedronGeometry(r, 0), C.SLATE, x, GY + r * 1.9, z, .3, x * 3, 0, C.GREY);
    });
    [[-.55, .42], [.15, .42], [-.78, .1]].forEach(([x, z]) => K.s(new THREE.IcosahedronGeometry(.055, 0), C.GRAPH, x, GY + .05, z, 0, 0, 0, C.GREY));

    /* the sun's path: a dashed arc with hour marks */
    const SX = 1.42, SYr = 1.5, SZ0 = -.1, SZr = .3, arc = [];
    for (let i = 0; i < 48; i += 2) { const t0 = i / 48 * PI, t1 = (i + 1) / 48 * PI; arc.push(cos(t0) * SX, GY + sin(t0) * SYr, SZ0 - sin(t0) * SZr, cos(t1) * SX, GY + sin(t1) * SYr, SZ0 - sin(t1) * SZr); }
    K.line(arc, C.GRAPH);
    for (let k = 1; k < 12; k++) { const th = k / 12 * PI; K.bbox(.024, .024, .024, k % 3 ? C.GREY : C.SOFT, cos(th) * SX, GY + sin(th) * SYr, SZ0 - sin(th) * SZr); }

    /* the cost column */
    const CX = .8, CZ = -.6;
    K.box(.2, .04, .2, C.SLATE, CX, GY + .02, CZ, C.STEEL);
    const ce = []; L.boxEdges(ce, CX, GY + .04 + .6, CZ, .13, 1.2, .13); K.line(ce, C.SOFT);
    for (let i = 1; i < 6; i++) { K.box(.05, .008, .012, C.STEEL, CX + .085, GY + .04 + i * .2, CZ); K.box(.012, .008, .05, C.STEEL, CX, GY + .04 + i * .2, CZ + .085); }
    K.done(g);

    const winMat = L.own(0x1A1D27); g.add(new THREE.Mesh(L.merge(panes, true), winMat));
    const fillMat = L.own(C.GOLD), fg = new THREE.BoxGeometry(.09, .17, .09); fg.translate(0, .085, 0);
    const blocks = [0, 1, 2, 3, 4, 5].map(i => L.mesh(g, fg, fillMat, CX, GY + .045 + i * .195, CZ)), cap = L.sprite(g, C.GOLD, .32, CX, GY + .05, CZ);
    const rayG = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)).setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(2), 1));
    const ray = new THREE.LineSegments(rayG, new THREE.LineDashedMaterial({ color: C.STEEL, dashSize: .05, gapSize: .05, transparent: true, opacity: .7 })); ray.frustumCulled = false; g.add(ray);
    const sun = new THREE.Group(); g.add(sun); L.mesh(sun, new THREE.SphereGeometry(.07, 16, 10), L.basic(C.PEARL)); L.sprite(sun, C.PEARL, .36);
    const sr = L.mesh(sun, new THREE.TorusGeometry(.12, .005, 4, 32), L.basic(C.STEEL));
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-PI / 2); sg.translate(.5, 0, 0);
    const shadow = L.mesh(g, sg, L.darkMat(L.shadowTex), -.17, GY + .005, -.02);
    /* the gold scan that reads the house, and a mint outline when the plot is verified */
    const scanMat = new THREE.LineBasicMaterial({ color: C.GOLD, transparent: true }), sp = [-.74, 0, -.42, .88, 0, -.42, .88, 0, .38, -.74, 0, .38];
    const scan = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), scanMat); g.add(scan);
    const sheetG = new THREE.PlaneGeometry(1.62, .8); sheetG.rotateX(-PI / 2); sheetG.translate(.07, 0, -.02);
    const scanSheet = L.mesh(scan, sheetG, L.add(C.GOLD));
    const okMat = new THREE.LineBasicMaterial({ color: C.MINT, transparent: true }), okp = [-.93, 0, -.75, .93, 0, -.75, .93, 0, .75, -.93, 0, .75];
    const ok = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(okp, 3)), okMat); ok.position.y = GY + .01; g.add(ok);
    const cGlass = new THREE.Color(0x1A1D27), cLit = new THREE.Color(0xF4F6FA), cGold = new THREE.Color(C.GOLD), cMint = new THREE.Color(C.MINT);
    const LP = 12;

    return now => {
      const c = mod(now, LP);
      /* the sun crosses the sky once per loop, the shadow swings and stretches with it */
      const th = PI * ez(.3, 9.6, c), sx = cos(th) * SX, sy = GY + sin(th) * SYr, sz = SZ0 - sin(th) * SZr, vis = sm(.1, .8, c) * (1 - sm(9.3, 10, c));
      sun.position.set(sx, sy, sz); sun.scale.setScalar(.001 + vis); sr.rotation.set(now * .4, now * .6, 0);
      shadow.visible = vis > .02;
      if (shadow.visible) { const el = sin(th); shadow.rotation.y = Math.atan2(sz + .02, -(sx + .17)); shadow.scale.set(.75 + 1.15 * Math.pow(1 - el, 1.5), 1, .85); shadow.material.opacity = vis; }
      ray.visible = shadow.visible;
      if (ray.visible) { const ra = rayG.attributes.position.array; ra[0] = sx; ra[1] = sy; ra[2] = sz; ra[3] = -.17; ra[4] = TOP + .1; ra[5] = -.02; rayG.attributes.position.needsUpdate = true;
        rayG.attributes.lineDistance.array[1] = Math.hypot(sx + .17, sy - TOP - .1, sz + .02); rayG.attributes.lineDistance.needsUpdate = true; ray.material.opacity = .6 * vis; }
      /* work: a gold scan reads the house bottom to top */
      const so = sm(1.0, 1.4, c) * (1 - sm(3.9, 4.4, c)); scan.visible = so > .01;
      if (scan.visible) { scan.position.y = F + (TOP + .26 - F) * ez(1.0, 4.2, c); scanMat.opacity = so; scanSheet.material.opacity = .14 * so; }
      /* the cost column fills in gold while the house is priced, turns mint when the price is confirmed, rests, drains */
      const v = ez(2.0, 6.0, c) * (1 - ez(10.6, 11.7, c));
      for (let b = 0; b < 6; b++) { const k = cl(v * 6 - b); blocks[b].scale.y = max(.001, k * k * (3 - 2 * k)); }
      const done = sm(6.0, 6.5, c) * (1 - sm(10.6, 11.0, c));
      fillMat.color.copy(cGold).lerp(cMint, done); cap.material.color.copy(fillMat.color);
      cap.position.y = GY + .05 + v * 1.17; cap.material.opacity = sm(0, .05, v);
      const ou = (c - 6.0) / 1.8; ok.visible = ou > 0 && ou < 1;
      if (ok.visible) { const e = ez(0, 1, ou); ok.scale.set(1 + .06 * e, 1, 1 + .08 * e); okMat.opacity = (1 - ou) * (1 - ou); }
      /* the lights come on once it is verified */
      winMat.color.copy(cGlass).lerp(cLit, sm(6.4, 7.4, c) * (1 - sm(10.8, 11.6, c)));
    };
  };

  /* ======================= JOB HUNTER: three feeds, a rules gate, a capped tray ======================= */
  O.jobhunter = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3, D = .92, TZ = .8;
    K.cyl(.46, .5, .05, 6, C.SLATE, 0, Y + .025, 0, C.STEEL);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => K.box(.045, D - Y - .07, .045, C.GRAPH, a * .27, (D + Y + .03) / 2, b * .27, C.STEEL));
    K.box(.44, .02, .44, C.COAL, 0, Y + .06, 0);
    [-1, 1].forEach(s => { K.box(.44, .2, .02, C.SLATE, 0, Y + .15, s * .21, C.GREY); K.box(.02, .2, .4, C.SLATE, s * .21, Y + .15, 0, C.GREY); });
    [-1, 1].forEach(s => { K.box(.66, .045, .17, C.SLATE, 0, D, s * .245, C.PEARL); K.box(.17, .045, .32, C.SLATE, s * .245, D, 0, C.PEARL); });
    [-1, 1].forEach(s => K.box(.05, .62, .07, C.GRAPH, s * .3, D + .33, 0, C.PEARL));
    K.box(.72, .08, .13, C.SLATE, 0, D + .66, 0, C.PEARL);
    /* three feeds: portal screens on posts, each with its own head and a chute into the gate */
    const FA = [150, 30, 270].map(d => d * PI / 180), HF = [1.62, 1.8, 1.55], A = [], B = [], qC = [], qF = [], scr = [];
    const m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
    const feedTex = L.tex(64, 44, (x, w, h) => { x.fillStyle = '#11131a'; x.fillRect(0, 0, w, h); x.fillStyle = '#5d6679'; x.fillRect(0, 0, w, 6);
      for (let i = 0; i < 4; i++) { x.fillStyle = i === 1 ? '#ffffff' : '#a9b1c2'; x.fillRect(5, 10 + i * 8.5, 7, 6); x.fillRect(16, 11 + i * 8.5, 22 + (i * 13) % 20, 2); x.fillStyle = '#5d6679'; x.fillRect(16, 14.5 + i * 8.5, 14 + (i * 7) % 12, 1.5); }
      x.strokeStyle = 'rgba(232,236,244,.6)'; x.strokeRect(.5, .5, w - 1, h - 1); });
    FA.forEach((an, f) => {
      const cx = cos(an), cz = sin(an), x = cx * .98, z = cz * .98, hf = HF[f], ry = Math.atan2(-cx, -cz);
      K.box(.12, .04, .12, C.SLATE, x, Y + .02, z, C.STEEL); K.box(.035, hf - Y - .13, .035, C.GRAPH, x, (Y + hf - .13) / 2, z);
      K.box(.4, .28, .035, C.SLATE, x, hf, z, C.PEARL, 0, ry);
      if (f === 0) { K.box(.025, .1, .025, C.SOFT, x, hf + .19, z); K.cyl(.1, .025, .05, 14, C.SOFT, x, hf + .26, z, C.GREY); }
      if (f === 1) for (let i = 0; i < 3; i++) K.box(.3 - i * .08, .022, .06, i % 2 ? C.SOFT : C.GRAPH, x, hf + .16 + i * .045, z, C.STEEL, 0, ry);
      if (f === 2) K.s(new THREE.ConeGeometry(.1, .12, 4), C.GRAPH, x, hf + .2, z, 0, ry + PI / 4, 0, C.SOFT);
      [0, PI].forEach(o => { const s = L.mesh(g, new THREE.PlaneGeometry(.34, .22), new THREE.MeshBasicMaterial({ map: feedTex, color: C.STEEL }), x - cx * .019 * (o ? -1 : 1), hf, z - cz * .019 * (o ? -1 : 1)); s.rotation.y = ry + o; scr.push(s); });
      A.push(new THREE.Vector3(cx * .86, hf - .2, cz * .86)); B.push(new THREE.Vector3(cx * .36, D + .1, cz * .36));
      K.seg(cx * .86, hf - .2, cz * .86, cx * .36, D + .1, cz * .36, .27, .014, C.GRAPH, C.SOFT);
      [-1, 1].forEach(sd => K.seg(cx * .86 - cz * .13 * sd, hf - .17, cz * .86 + cx * .13 * sd, cx * .36 - cz * .13 * sd, D + .13, cz * .36 + cx * .13 * sd, .012, .04, C.SOFT));
      const mx = cx * .6, my = (hf - .2 + D + .1) / 2 - .02, mz = cz * .6; K.seg(mx, Y, mz, mx, my, mz, .025, .025, C.SLATE);
      m4.lookAt(A[f], B[f], UP); qC.push(new THREE.Quaternion().setFromRotationMatrix(m4));
      v1.set(A[f].x, 0, A[f].z); v2.set(B[f].x, 0, B[f].z); m4.lookAt(v1, v2, UP); qF.push(new THREE.Quaternion().setFromRotationMatrix(m4));
    });
    /* the tray of passed applications, with the day's cap shown as four lamps */
    K.box(.06, .26, .06, C.SLATE, 0, Y + .13, TZ); K.box(.36, .025, .32, C.GRAPH, 0, Y + .27, TZ, C.PEARL);
    [-1, 1].forEach(s => { K.box(.36, .04, .015, C.SLATE, 0, Y + .29, TZ + s * .16); K.box(.015, .04, .32, C.SLATE, s * .18, Y + .29, TZ); });
    K.box(.34, .07, .02, C.SLATE, 0, Y + .2, TZ + .17, C.STEEL);
    K.done(g);
    const fl = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .16, D, 0); g.add(p); L.edge(L.mesh(p, new THREE.BoxGeometry(.16, .02, .32), L.solid(C.GRAPH), -s * .08, 0, 0), C.STEEL); return p; });
    const lamps = [-1, 0, 1].map(i => L.mesh(g, new THREE.BoxGeometry(.11, .05, .1), L.own(C.GREY), i * .18, D + .725, 0));
    const caps = [0, 1, 2, 3].map(i => L.mesh(g, new THREE.BoxGeometry(.055, .032, .012), L.own(C.SLATE), (i - 1.5) * .075, Y + .2, TZ + .182));
    const beam = L.mesh(g, new THREE.BoxGeometry(.56, .006, .32), L.add(C.GOLD), 0, D + .3, 0), beamGlow = L.sprite(beam, C.GOLD, .6);
    const cardTex = L.tex(64, 80, (x, w, h) => { x.fillStyle = '#e8ecf4'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a4152'; x.fillRect(6, 7, 16, 16); x.fillStyle = '#5d6679'; x.fillRect(27, 9, 30, 5); x.fillRect(27, 17, 20, 3);
      x.fillStyle = '#a9b1c2'; for (let i = 0; i < 4; i++) x.fillRect(6, 32 + i * 9, 52 - (i * 11) % 20, 3); x.fillStyle = '#1a1d27'; x.fillRect(6, 68, 22, 6); });
    const N = 10, SP = .85, LC = 12, PASS = [0, 1, 0, 0, 1, 0, 1, 0, 0, 1], pidx = []; let pc = 0; PASS.forEach((p, j) => { pidx[j] = pc; if (p) pc++; });
    const cards = L.inst(g, new THREE.BoxGeometry(.25, .018, .32), new THREE.MeshStandardMaterial({ map: cardTex, metalness: .05, roughness: .45, emissive: 0xffffff, emissiveMap: cardTex, emissiveIntensity: .25 }), N);
    const Dm = new THREE.Object3D(), G = new THREE.Vector3(0, D + .04, 0);
    const cWhite = new THREE.Color(0xffffff), cGold = new THREE.Color(C.GOLD), cMint = new THREE.Color(C.MINT), cRej = new THREE.Color(C.GREY), cOff = new THREE.Color(C.SLATE), cIdle = new THREE.Color(0x4A5163), cSteel = new THREE.Color(C.STEEL), cPearl = new THREE.Color(C.PEARL);
    for (let j = 0; j < N; j++) cards.setColorAt(j, cWhite);
    const fb = [0, 0, 0];
    return now => {
      const c = mod(now, LC); let scanU = -1, flap = 0, landed = 0, lastJ = -1, lastU = 0; fb[0] = fb[1] = fb[2] = 0;
      for (let j = 0; j < N; j++) {
        const u = c - j * SP, f = j % 3, P = PASS[j]; let s = 1, col = cWhite;
        Dm.quaternion.copy(qF[f]); Dm.position.copy(A[f]);
        if (u < 0) { s = u > -3 * SP ? min(sm(-3 * SP, -3 * SP + .5, u), sm(0, .6, c)) : 0; Dm.position.y += .02; Dm.quaternion.copy(qC[f]); }   /* queued at the top of its chute */
        else if (u < 1.5) { const k = Math.pow(u / 1.5, 1.6); Dm.position.lerpVectors(A[f], B[f], k); Dm.position.y += .02; Dm.quaternion.copy(qC[f]); s = sm(0, .25, u); if (u < .5) fb[f] = 1 - u / .5; }
        else if (u < 1.75) { const k = ez(1.5, 1.75, u); Dm.position.lerpVectors(B[f], G, k); Dm.position.y += .02 * (1 - k); Dm.quaternion.slerpQuaternions(qC[f], qF[f], k); }
        else if (u < 2.25) { Dm.position.copy(G); scanU = u; if (u > 1.85) col = u > 2.15 ? (P ? cMint : cRej) : cGold; }
        else if (P) {
          const k = ez(2.25, 3.05, u), y0 = Y + .292 + pidx[j] * .017;
          Dm.position.set(0, G.y + (y0 - G.y) * k + sin(PI * k) * .3, TZ * k); col = cMint;
          if (u >= 3.0) landed++;
          const out = ez(11.2, 11.9, c); Dm.position.y += out * .5; s = 1 - out;
        } else {
          const k = (u - 2.25) / .85; if (k >= 1) s = 0; else { Dm.position.set(0, D - k * k * (D - Y - .1), 0); Dm.rotateX(k * 1.2); s = 1 - sm(.6, 1, k); col = cRej; }
        }
        if (u >= 1.85 && u < 1.85 + SP) { lastJ = j; lastU = u; }
        if (!P && u > 2.1 && u < 3.0) flap = max(flap, ez(2.1, 2.3, u) * (1 - ez(2.7, 3.0, u)));
        Dm.scale.setScalar(max(s, .0001)); Dm.updateMatrix(); cards.setMatrixAt(j, Dm.matrix); cards.setColorAt(j, col);
      }
      cards.instanceMatrix.needsUpdate = true; cards.instanceColor.needsUpdate = true;
      fl[0].rotation.z = -flap * 1.3; fl[1].rotation.z = flap * 1.3;
      beam.visible = scanU >= 0; if (beam.visible) { beam.position.y = D + .6 - .54 * ez(1.75, 2.12, scanU); const o = sm(1.75, 1.85, scanU) * (1 - sm(2.12, 2.25, scanU)); beam.material.opacity = .55 * o; beamGlow.material.opacity = .7 * o; }
      /* the three rule lamps: checked one by one in gold, all mint for a pass; a reject stops at the rule that failed */
      for (let i = 0; i < 3; i++) {
        const l = lamps[i].material.color;
        if (lastJ < 0) { l.copy(cIdle); continue; }
        const P = PASS[lastJ], r = lastJ % 3, on = lastU > 1.85 + i * .08, fin = lastU > 2.15, fade = 1 - sm(1.85 + SP - .25, 1.85 + SP, lastU);
        if (!on) l.copy(cIdle);
        else if (!fin) l.copy(cGold);
        else l.copy(cIdle).lerp(P || i < r ? cMint : i === r ? cOff : cIdle, fade);
      }
      for (let i = 0; i < 4; i++) caps[i].material.color.copy(cOff).lerp(cMint, i < landed ? 1 - sm(11.2, 11.8, c) : 0);
      for (let i = 0; i < 6; i++) scr[i].material.color.copy(cSteel).lerp(cPearl, fb[i >> 1]);
    };
  };

  /* ======================= RENEWAL: a sheet, a day dial with three marks, four channels ======================= */
  O.renewal = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3, CC = new THREE.Vector3(0, 1.5, -.22);
    K.box(.44, .05, .3, C.SLATE, 0, Y + .025, CC.z, C.STEEL);
    K.box(.09, CC.y - .46 - Y, .07, C.GRAPH, 0, (Y + CC.y - .46) / 2, CC.z, C.STEEL);
    [-1, 1].forEach(s => K.seg(s * .19, Y + .05, CC.z, s * .035, Y + .45, CC.z, .022, .022, C.SLATE));
    K.box(.022, .2, .022, C.SOFT, 0, CC.y + .56, CC.z);                         // dispatch mast
    K.cyl(.06, .08, .04, 8, C.SLATE, 0, CC.y + .46, CC.z, C.STEEL);
    const ORB = new THREE.Vector3(0, CC.y + .7, CC.z);
    /* the day dial */
    const clk = new THREE.Group(); clk.position.copy(CC); g.add(clk); const KC = L.kit();
    KC.cyl(.44, .44, .07, 48, C.SLATE, 0, 0, 0, C.STEEL, PI / 2);
    KC.cyl(.36, .36, .076, 48, C.COAL, 0, 0, 0, null, PI / 2);
    KC.s(new THREE.TorusGeometry(.45, .02, 8, 64), C.PEARL, 0, 0, 0);
    KC.s(new THREE.TorusGeometry(.53, .005, 4, 64), C.GRAPH, 0, 0, 0);
    for (let k = 0; k < 12; k++) { const a = k * TAU / 12; [-1, 1].forEach(sg => KC.box(.016, k % 3 ? .035 : .07, .01, k % 3 ? C.STEEL : C.PEARL, sin(a) * .31, cos(a) * .31, sg * .041, null, 0, 0, -a)); }
    const ST = TAU * .92 / 20, aOf = d => -d * ST;
    for (let d = 1; d < 20; d++) { const a = aOf(d), big = d % 5 === 0;
      KC.box(big ? .03 : .014, big ? .1 : .045, big ? .08 : .05, big ? C.SOFT : C.GREY, sin(a) * (big ? .555 : .53), cos(a) * (big ? .555 : .53), 0, big ? C.STEEL : null, 0, 0, -a); }
    [-1, 1].forEach(sg => KC.box(.2, .03, .012, C.STEEL, -.09, 0, sg * .048));
    KC.cyl(.028, .028, .12, 12, C.PEARL, 0, 0, 0, null, PI / 2);
    KC.done(clk);
    const zeroMat = L.own(C.SOFT); L.mesh(clk, new THREE.OctahedronGeometry(.055), zeroMat, 0, .57, 0);
    const mh = [-1, 1].map(sg => { const h = new THREE.Group(); h.position.z = sg * .056; clk.add(h); L.mesh(h, new THREE.BoxGeometry(.018, .3, .01), L.basic(C.PEARL), 0, .12, 0); return h; });
    const bead = new THREE.Group(); clk.add(bead); const beadMat = L.own(C.GOLD); L.mesh(bead, new THREE.SphereGeometry(.038, 12, 8), beadMat); const beadGlow = L.sprite(bead, C.GOLD, .3);
    /* the sheet, tilted like a lectern, with its log tab */
    const sh = new THREE.Group(); sh.position.set(0, .7, .5); sh.rotation.x = -1.0; g.add(sh); const KS = L.kit();
    KS.box(.98, .7, .03, C.COAL, 0, 0, 0, C.SOFT);
    KS.box(.24, .52, .03, C.SLATE, .63, -.07, 0, C.STEEL);
    KS.done(sh);
    K.box(.05, .42, .05, C.SLATE, 0, Y + .2, .52, C.STEEL); K.box(.3, .03, .2, C.SLATE, 0, Y + .015, .55, C.STEEL);
    const ROWS = 7, COLS = 5, cells = L.inst(sh, new THREE.BoxGeometry(.168, .074, .036), new THREE.MeshBasicMaterial(), ROWS * COLS);
    const Dm = new THREE.Object3D();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { Dm.position.set((c - 2) * .18 - .02, (3 - r) * .088, 0); Dm.scale.set(c === 0 ? .9 : 1, 1, 1); Dm.updateMatrix(); cells.setMatrixAt(r * COLS + c, Dm.matrix); }
    const logs = L.inst(sh, new THREE.BoxGeometry(.16, .03, .036), new THREE.MeshBasicMaterial(), 6);
    for (let i = 0; i < 6; i++) { Dm.position.set(.63, .13 - i * .07, 0); Dm.scale.set(1, 1, 1); Dm.updateMatrix(); logs.setMatrixAt(i, Dm.matrix); }
    /* four channels on posts: a paper plane, a chat bubble, a phone, an envelope */
    const RA = [0, 180, 240, 300].map(d => d * PI / 180), RH = [1.15, 1.3, 1.05, 1.25], RX = [], icons = [], pads = [];
    RA.forEach((an, k) => {
      const x = cos(an) * 1.03, z = sin(an) * 1.03, h = RH[k]; RX.push(new THREE.Vector3(x, h, z));
      K.box(.03, h - .14 - Y, .03, C.GRAPH, x, (Y + h - .14) / 2, z); K.box(.12, .03, .12, C.SLATE, x, Y + .015, z, C.STEEL);
      const pad = L.mesh(g, new THREE.TorusGeometry(.11, .012, 4, 32), L.own(C.GREY), x, h - .13, z); pad.rotation.x = PI / 2; pads.push(pad);
      const ic = new THREE.Group(); ic.position.set(x, h, z); g.add(ic); icons.push(ic); const KI = L.kit();
      if (k === 0) { KI.s(new THREE.ConeGeometry(.09, .26, 3), C.GRAPH, 0, 0, 0, 0, 0, -PI / 2, C.PEARL); }
      if (k === 1) { KI.s(new THREE.IcosahedronGeometry(.09, 1), C.GRAPH, 0, 0, 0); KI.s(new THREE.ConeGeometry(.035, .07, 4), C.GRAPH, -.06, -.08, 0, 0, 0, -.6); KI.s(new THREE.TorusGeometry(.095, .006, 4, 24), C.PEARL, 0, 0, 0); [-1, 0, 1].forEach(i => KI.bbox(.022, .022, .2, C.PEARL, i * .035, 0, 0)); }
      if (k === 2) { KI.box(.1, .18, .022, C.SLATE, 0, 0, 0, C.PEARL); KI.bbox(.08, .13, .026, C.GREY, 0, .01, 0); }
      if (k === 3) { KI.box(.2, .13, .024, C.SOFT, 0, 0, 0, C.GREY); const v = []; [-1, 1].forEach(sg => v.push(-.1, .065, sg * .013, 0, 0, sg * .013, 0, 0, sg * .013, .1, .065, sg * .013)); KI.line(v, C.GRAPH); }
      KI.done(ic);
    });
    /* the packet paths, sampled once */
    const NP = 24, paths = RX.map(p => { const cv = new THREE.QuadraticBezierCurve3(ORB.clone(), new THREE.Vector3((ORB.x + p.x) / 2, max(ORB.y, p.y) + .25, (ORB.z + p.z) / 2), p.clone()); return cv.getPoints(NP); });
    const dl = []; paths.forEach(pts => { for (let i = 1; i < NP - 1; i += 2) dl.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z); }); K.line(dl, C.GRAPH);
    K.done(g);
    L.mesh(g, new THREE.OctahedronGeometry(.05), L.basic(C.PEARL), ORB.x, ORB.y, ORB.z); const orbGlow = L.sprite(g, C.PEARL, .34, ORB.x, ORB.y, ORB.z);
    const pk = RX.map(() => { const m = L.mesh(g, new THREE.BoxGeometry(.07, .045, .012), L.basic(C.GOLD)); L.sprite(m, C.GOLD, .24); return m; });
    const cHead = new THREE.Color(C.SOFT), cDate = new THREE.Color(C.STEEL), cCell = new THREE.Color(C.GRAPH), cSkip = new THREE.Color(C.SEAM), cScan = new THREE.Color(C.PEARL),
      cGold = new THREE.Color(C.GOLD), cMint = new THREE.Color(C.MINT), cPad = new THREE.Color(C.GREY), cOff = new THREE.Color(C.SEAM), cZero = new THREE.Color(C.SOFT);
    const SKIP = [0, 0, 1, 0, 0, 1, 0], TGT = [1, 3, 4, 6], STEP = .45, CY = 10.5, EV = [1.8, 4.05, 6.3];
    return now => {
      const c = mod(now, CY), cyc = floor(now / CY), step = min(19, floor(c / STEP)), lt = c < 9 ? fr(c / STEP) : 1, d = 19 - step;
      /* the bead ticks down one day per step (gold); at zero it rests on the mark in mint */
      const a = c >= 9 ? 0 : aOf(d + 1) + (aOf(d) - aOf(d + 1)) * ez(0, .45, lt);
      bead.position.set(sin(a) * .54, cos(a) * .54, 0); bead.scale.setScalar(.001 + sm(0, .3, c) * (1 - sm(10.0, 10.45, c)));
      const dn = sm(8.9, 9.3, c); beadMat.color.copy(cGold).lerp(cMint, dn); beadGlow.material.color.copy(beadMat.color);
      zeroMat.color.copy(cZero).lerp(cMint, dn * (1 - sm(10.0, 10.45, c)));
      mh[0].rotation.z = mh[1].rotation.z = -a;
      clk.rotation.y = outward(g) + .45 * sin(now * TAU / 21);   /* the dial keeps its face to the viewer as the station turns */
      let ev = -1, et = 0, lit = 0;
      for (let e = 0; e < 3; e++) { const t = c - EV[e] - .2; if (t >= 0 && t < 1.8) { ev = e; et = t; } if (t > 1.1) lit++; }
      for (let k = 0; k < 4; k++) {
        const m = pk[k], on = ev >= 0 && et < 1.1; m.visible = on;
        if (on) { const u = ez(0, 1.1, et) * NP, i = min(NP - 1, floor(u)), f = u - i, P = paths[k]; m.position.lerpVectors(P[i], P[i + 1], f); m.rotation.y = et * 5; }
        const pu = ev >= 0 && et > 1.1 ? 1 - ez(1.1, 1.8, et) : 0; pads[k].material.color.copy(cPad).lerp(cMint, pu); pads[k].scale.setScalar(1 + .35 * pu);
        icons[k].rotation.y = now * .35 + k * 1.3; icons[k].position.y = RH[k] + .025 * sin(now * 1.2 + k);
      }
      orbGlow.material.opacity = .45 + .55 * (ev >= 0 && et < .5 ? 1 - et / .5 : 0);
      const tr = TGT[mod(cyc, 4)], scanR = c < .9 ? 1 + floor(c / .9 * 6) : -1;
      for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
        let col = r === 0 ? cHead : SKIP[r] ? cSkip : cc === 0 ? cDate : cCell;
        if (r === scanR) col = cScan; else if (r === tr && c >= .9) col = c >= 9 ? cMint : cGold;
        cells.setColorAt(r * COLS + cc, col);
      }
      cells.instanceColor.needsUpdate = true;
      for (let i = 0; i < 6; i++) logs.setColorAt(i, i < lit * 2 ? cMint : cOff);
      logs.instanceColor.needsUpdate = true;
    };
  };

  /* ======================= CAMVIEW: a video wall tower, flags, an evidence vault, a report ======================= */
  O.camview = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3, ZC = -.2, YC = .96;
    K.box(1.06, .08, 1.06, C.COAL, 0, Y + .04, ZC, C.STEEL); K.box(.96, .06, .96, C.SLATE, 0, Y + .11, ZC, C.PEARL);
    K.box(.8, 1.04, .8, C.COAL, 0, YC, ZC);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => K.box(.045, 1.06, .045, C.GRAPH, a * .405, YC, ZC + b * .405, C.PEARL));
    for (let r = 0; r <= 6; r++) { const y = YC + (r - 3) * .155; [0, 1, 2, 3].forEach(f => { const ang = f * PI / 2; K.box(.8, .008, .01, C.SLATE, sin(ang) * .405, y, ZC + cos(ang) * .405, null, 0, ang, 0); }); }
    K.box(.9, .05, .9, C.SLATE, 0, 1.505, ZC, C.PEARL); K.box(.7, .04, .7, C.GRAPH, 0, 1.55, ZC, C.STEEL);
    K.box(.04, .1, .04, C.SOFT, 0, 1.62, ZC);
    K.box(.015, .3, .015, C.SOFT, .36, 1.68, ZC + .36);
    const dl = []; [-1, 1].forEach(s => L.dash(dl, s * .2, Y + .145, ZC + .48, s * .48, Y + .01, .3, 7)); K.line(dl, C.GREY);
    /* tiles: 4 faces x 4 columns x 6 rows, each a live camera feed of an exam hall */
    const cctv = L.tex(64, 48, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5d6679'); gr.addColorStop(1, '#151821'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(232,236,244,.3)'; x.lineWidth = 1; for (let i = -5; i <= 5; i++) { x.beginPath(); x.moveTo(32 + i * 3, 14); x.lineTo(32 + i * 15, 48); x.stroke(); }
      for (let r = 0; r < 4; r++) { const y = 18 + r * 7.5, s = 1 + r * .45; for (let c = -2; c <= 2; c++) { x.fillStyle = 'rgba(232,236,244,.55)'; x.fillRect(32 + c * 8 * s - 3 * s, y, 6 * s, 2 * s); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(32 + c * 8 * s - s, y - 3 * s, 2 * s, 3 * s); } }
      x.strokeStyle = 'rgba(232,236,244,.6)'; x.strokeRect(.5, .5, w - 1, h - 1); x.fillStyle = '#fff'; x.fillRect(3, 3, 5, 2); });
    const NT = 96, tiles = L.inst(g, new THREE.PlaneGeometry(.18, .136), new THREE.MeshBasicMaterial({ map: cctv }), NT);
    const tp = new Float32Array(NT * 3), tn = new Float32Array(NT * 2), tr = new Float32Array(NT), tv = new Float32Array(NT), tb = new Float32Array(NT), Dm = new THREE.Object3D();
    for (let i = 0; i < NT; i++) {
      const f = floor(i / 24), j = i % 24, col = j % 4, row = floor(j / 4), r = f * PI / 2, u = (col - 1.5) * .2, v = YC + (row - 2.5) * .155;
      tp[i * 3] = u * cos(r) + .412 * sin(r); tp[i * 3 + 1] = v; tp[i * 3 + 2] = ZC - u * sin(r) + .412 * cos(r); tn[i * 2] = sin(r); tn[i * 2 + 1] = cos(r); tr[i] = r; tv[i] = v;
      tb[i] = hash(i * 7.3) < .1 ? .22 : .5 + .5 * Math.pow(hash(i + 3), .7);
    }
    /* vault and printer, each facing outward */
    const vg = new THREE.Group(); vg.position.set(-.5, Y, .45); vg.rotation.y = Math.atan2(-.5, .45); g.add(vg); const KV = L.kit();
    KV.box(.44, .03, .4, C.COAL, 0, .015, 0, C.STEEL); KV.box(.4, .36, .36, C.SLATE, 0, .21, 0, C.PEARL);
    KV.cyl(.13, .13, .03, 24, C.GRAPH, 0, .21, .19, C.SOFT, PI / 2);
    [-1, 1].forEach(s => KV.cyl(.015, .015, .06, 8, C.SOFT, -.155, .21 + s * .07, .19));
    for (let i = 0; i < 3; i++) KV.box(.3, .008, .008, C.GRAPH, 0, .08 + i * .012, .182);
    KV.done(vg);
    const wheel = new THREE.Group(); wheel.position.set(0, .21, .215); vg.add(wheel); const KW = L.kit();
    KW.s(new THREE.TorusGeometry(.07, .011, 6, 24), C.PEARL, 0, 0, 0); [0, 1, 2].forEach(i => KW.box(.15, .012, .012, C.PEARL, 0, 0, 0, null, 0, 0, i * PI / 3)); KW.done(wheel);
    const vLight = L.mesh(vg, new THREE.BoxGeometry(.3, .02, .02), L.own(C.SEAM), 0, .4, .17);
    vg.updateMatrix(); const vDoor = new THREE.Vector3(0, .21, .26).applyMatrix4(vg.matrix);
    const pg = new THREE.Group(); pg.position.set(.5, Y, .45); pg.rotation.y = Math.atan2(.5, .45); g.add(pg); const KP = L.kit();
    KP.box(.44, .15, .3, C.SLATE, 0, .075, -.04, C.PEARL); KP.box(.36, .02, .18, C.GRAPH, 0, .16, -.07, C.STEEL); KP.box(.3, .012, .02, C.COAL, 0, .156, .07);
    KP.box(.34, .012, .2, C.COAL, 0, .03, .2, C.STEEL);
    for (let i = 0; i < 3; i++) KP.box(.26, .006, .3, C.SOFT, (i - 1) * .006, .04 + i * .008, .22, null, 0, (i - 1) * .05, 0);
    KP.done(pg);
    const rep = L.tex(64, 80, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a4152'; x.fillRect(5, 5, 54, 9); x.fillStyle = '#5d6679'; [14, 22, 10, 26, 18].forEach((b, i) => x.fillRect(7 + i * 10, 46 - b, 7, b));
      x.fillStyle = '#a9b1c2'; for (let i = 0; i < 4; i++) x.fillRect(5, 52 + i * 6, 50 - i * 8, 2.5); });
    const sheetMat = new THREE.MeshBasicMaterial({ map: rep }), sheet = L.mesh(pg, new THREE.BoxGeometry(.26, .005, .32), sheetMat, 0, .17, 0);
    /* camera on top, antenna, a scan frame, the flag bracket and the clip in flight */
    const head = new THREE.Group(); head.position.set(0, 1.69, ZC); g.add(head); const KH = L.kit();
    KH.box(.1, .09, .22, C.SOFT, 0, 0, .04, C.GREY, -.25); KH.box(.13, .014, .27, C.GRAPH, 0, .06, .05, null, -.25); KH.cyl(.04, .045, .05, 12, C.SLATE, 0, -.03, .16, C.STEEL, PI / 2 - .25); KH.done(head);
    const rec = L.mesh(head, new THREE.SphereGeometry(.014, 8, 6), L.own(C.GOLD), .035, .03, -.07);
    L.mesh(g, new THREE.SphereGeometry(.02, 8, 6), L.basic(C.SOFT), .36, 1.84, ZC + .36);
    const sq = [-.42, 0, -.42, .42, 0, -.42, .42, 0, .42, -.42, 0, .42];
    const scanMat = new THREE.LineBasicMaterial({ color: C.SOFT, transparent: true });
    const scanF = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sq, 3)), scanMat); scanF.position.z = ZC; g.add(scanF);
    const br = [-.11, -.085, 0, .11, -.085, 0, .11, .085, 0, -.11, .085, 0];
    const brk = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(br, 3)), L.line(C.GOLD)); g.add(brk);
    const clip = L.mesh(g, new THREE.BoxGeometry(.05, .04, .05), L.basic(C.GOLD)); L.sprite(clip, C.GOLD, .26);
    K.done(g);
    const cBase = new THREE.Color(0xD9DEE8), cGold = new THREE.Color(C.GOLD), cMint = new THREE.Color(C.MINT), cSeam = new THREE.Color(C.SEAM), cSoft = new THREE.Color(C.SOFT), cT = new THREE.Color();
    for (let i = 0; i < NT; i++) tiles.setColorAt(i, cBase);
    const LP = 12;
    return now => {
      const c = mod(now, LP), cyc = floor(now / LP);
      /* three flags per loop, at 0.5 s, 3.5 s and 6.5 s; then the report prints */
      const fi = c >= .5 && c < 9.5 ? floor((c - .5) / 3) : -1, lt = fi >= 0 ? c - .5 - fi * 3 : 9, k0 = fi >= 0 ? floor(hash(cyc * 3.17 + fi * 1.31 + .5) * NT) : -1;
      const pop = fi >= 0 ? ez(0, .4, lt) * (1 - ez(1.7, 2.2, lt)) : 0, yb = 1.5 - fr(now / 6) * 1.1;
      for (let i = 0; i < NT; i++) {
        const band = max(0, 1 - abs(tv[i] - yb) / .12) * .35; let s = 1, out = 0;
        if (i === k0 && pop > 0) { cT.copy(cBase).multiplyScalar(tb[i]).lerp(cGold, pop); s = 1 + .12 * pop; out = .05 * pop; }
        else cT.copy(cBase).multiplyScalar(min(1, tb[i] + band));
        tiles.setColorAt(i, cT);
        Dm.position.set(tp[i * 3] + tn[i * 2] * out, tp[i * 3 + 1], tp[i * 3 + 2] + tn[i * 2 + 1] * out); Dm.rotation.set(0, tr[i], 0); Dm.scale.setScalar(s); Dm.updateMatrix(); tiles.setMatrixAt(i, Dm.matrix);
      }
      tiles.instanceColor.needsUpdate = true; tiles.instanceMatrix.needsUpdate = true;
      brk.visible = k0 >= 0 && lt < 1.9; if (brk.visible) { const e = ob(0, .45, lt); brk.position.set(tp[k0 * 3] + tn[k0 * 2] * .07, tp[k0 * 3 + 1], tp[k0 * 3 + 2] + tn[k0 * 2 + 1] * .07); brk.rotation.y = tr[k0]; brk.scale.setScalar(1.6 - .6 * e); }
      clip.visible = k0 >= 0 && lt > .7 && lt < 1.9;
      if (clip.visible) { const k = ez(.7, 1.9, lt), sx = tp[k0 * 3] + tn[k0 * 2] * .06, sy = tp[k0 * 3 + 1], sz = tp[k0 * 3 + 2] + tn[k0 * 2 + 1] * .06;
        clip.position.set(sx + (vDoor.x - sx) * k, sy + (vDoor.y - sy) * k + sin(PI * k) * .35, sz + (vDoor.z - sz) * k); clip.rotation.set(k * 4, k * 5, 0); clip.scale.setScalar(1 - .5 * sm(.8, 1, k)); }
      /* the vault wheel turns a third per clip (a full turn per loop), its lamp goes mint when the clip is stored */
      const nd = fi < 0 ? (c >= 9.5 ? 3 : 0) : fi + ez(1.8, 2.4, lt); wheel.rotation.z = -nd * TAU / 3;
      const st = fi >= 0 ? sm(2.0, 2.2, lt) * (1 - sm(2.7, 3.0, lt)) : 0; vLight.material.color.copy(cSeam).lerp(cMint, st);
      /* the report: prints after the third clip, turns mint, rests, lifts away */
      sheet.visible = c > 9.4;
      if (sheet.visible) { const k = ez(9.4, 10.3, c), up = ez(11.2, 11.9, c); sheet.position.set(0, .17 + up * .3, -.02 + .32 * k); sheet.scale.setScalar(max(.001, 1 - up)); sheetMat.color.copy(cSoft).lerp(cMint, sm(10.3, 10.7, c) * .8); }
      head.rotation.y = sin(now * .4) * .8; rec.visible = fr(now / 2) < .6;
      const ks = fr(now / 6); scanF.position.y = 1.47 - ks * 1.0; scanMat.opacity = sm(0, .08, ks) * (1 - sm(.9, 1, ks)) * .8;
    };
  };

  /* ======================= CARDCHECK: a round reader, cards checked in turn, a log tape ======================= */
  O.cardcheck = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3, TOPD = .62, RC = .74, NC = 12, Hc = 1.12;
    /* a round multi-slot reader: plinth, drum, inner well, slots, vents */
    K.cyl(.98, 1.03, .06, 6, C.COAL, 0, Y + .03, 0, C.STEEL);
    K.cyl(.86, .89, .26, 36, C.GRAPH, 0, Y + .06 + .13, 0, C.PEARL);
    K.cyl(.6, .6, .012, 36, C.COAL, 0, TOPD + .006, 0);
    K.s(new THREE.TorusGeometry(.6, .008, 4, 48), C.STEEL, 0, TOPD + .01, 0, PI / 2);
    for (let j = 0; j < NC; j++) { const b = j * TAU / NC; K.box(.21, .012, .05, C.COAL, sin(b) * RC, TOPD + .004, cos(b) * RC, C.GREY, 0, b);
      const b2 = b + PI / NC; K.box(.09, .012, .006, C.COAL, sin(b2) * .893, Y + .14, cos(b2) * .893, null, 0, b2); K.box(.09, .012, .006, C.COAL, sin(b2) * .893, Y + .18, cos(b2) * .893, null, 0, b2); }
    /* the centre column, the arm collar, the tape outlet and the take-up reel */
    K.cyl(.12, .16, 1.42, 12, C.SLATE, 0, TOPD + .71, 0, C.STEEL);
    [.2, .5, 1.2, 1.36].forEach(y => K.cyl(.165, .165, .025, 12, C.GRAPH, 0, TOPD + y, 0, C.SOFT));
    K.cyl(.2, .2, .03, 12, C.SLATE, 0, TOPD + .02, 0, C.SOFT);
    K.box(.1, .06, .05, C.SLATE, 0, 1.28, .14, C.SOFT);
    K.done(g);
    /* the log tape: a helix round the column, from the outlet up to the reel */
    const NS = 90, R = .26, y0 = 1.28, y1 = 1.95, turns = 1.3, a0 = PI / 2, tpos = new Float32Array((NS + 1) * 6), tidx = [], px = new Float32Array(NS + 1), py = new Float32Array(NS + 1), pz = new Float32Array(NS + 1), pa = new Float32Array(NS + 1);
    for (let i = 0; i <= NS; i++) { const t = i / NS, a = a0 + t * turns * TAU, x = sin(a) * R, z = cos(a) * R, y = y0 + (y1 - y0) * t; px[i] = x; py[i] = y; pz[i] = z; pa[i] = a;
      tpos.set([x, y - .045, z, x, y + .045, z], i * 6); if (i < NS) tidx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setIndex(tidx); tg.computeVertexNormals();
    g.add(new THREE.Mesh(tg, L.ownSolid(C.SOFT, { side: THREE.DoubleSide, metalness: .2, roughness: .5, flatShading: false })));
    const tl = []; for (let i = 0; i < NS; i++) [-.045, .045].forEach(o => tl.push(px[i], py[i] + o, pz[i], px[i + 1], py[i + 1] + o, pz[i + 1]));
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tl, 3)), L.line(C.GREY)));
    const reel = new THREE.Group(); reel.position.y = 2.03; g.add(reel); const KR = L.kit();
    KR.cyl(.32, .32, .025, 24, C.SLATE, 0, -.03, 0, C.PEARL); KR.cyl(.32, .32, .025, 24, C.SLATE, 0, .05, 0, C.PEARL); KR.cyl(.29, .29, .06, 24, C.LSTEEL, 0, .01, 0);
    for (let i = 0; i < 3; i++) KR.box(.6, .012, .03, C.PEARL, 0, .068, 0, null, 0, i * PI / 3);
    KR.cyl(.05, .05, .08, 10, C.PEARL, 0, .07, 0); KR.done(reel);
    /* the cards: a true SD outline (clipped corner, lock switch, contact pads), a status strip low on the face, a lamp under each slot */
    const shp = new THREE.Shape(); shp.moveTo(-.085, 0); shp.lineTo(.085, 0); shp.lineTo(.085, .18); shp.lineTo(.045, .22); shp.lineTo(-.085, .22); shp.closePath();
    const cg = new THREE.ExtrudeGeometry(shp, { depth: .022, bevelEnabled: false }); cg.translate(0, 0, -.011);
    const pads = []; for (let i = 0; i < 4; i++) pads.push(L.place(new THREE.BoxGeometry(.022, .03, .026), -.06 + i * .03, .185 - (i === 3 ? .006 : 0), 0));
    const cardGeo = L.merge([cg, L.place(new THREE.BoxGeometry(.012, .035, .014), -.088, .15, 0)], true);
    const cards = L.inst(g, cardGeo, L.ownSolid(C.LSTEEL, { metalness: .35, roughness: .38 }), NC);
    const contacts = L.inst(g, L.merge(pads, true), L.basic(C.GRAPH), NC);
    const strips = L.inst(g, new THREE.BoxGeometry(.13, .045, .027), new THREE.MeshBasicMaterial(), NC), leds = L.inst(g, new THREE.BoxGeometry(.07, .025, .012), new THREE.MeshBasicMaterial(), NC);
    const Dm = new THREE.Object3D(), cb = [];
    for (let j = 0; j < NC; j++) { const b = j * TAU / NC; cb[j] = b; Dm.scale.setScalar(1); Dm.position.set(sin(b) * .895, Y + .26, cos(b) * .895); Dm.rotation.set(0, b, 0); Dm.updateMatrix(); leds.setMatrixAt(j, Dm.matrix); }
    /* the read arm */
    const arm = new THREE.Group(); arm.position.y = Hc; g.add(arm); const KA = L.kit();
    KA.cyl(.17, .17, .07, 12, C.SLATE, 0, 0, 0, C.PEARL); KA.box(.05, .035, RC - .1, C.GRAPH, 0, .0, (RC + .1) / 2, C.SOFT);
    KA.box(.14, .09, .13, C.GRAPH, 0, -.02, RC, C.PEARL); KA.box(.17, .025, .16, C.SLATE, 0, .035, RC, C.STEEL); KA.cyl(.03, .018, .05, 10, C.SLATE, 0, -.085, RC);
    KA.done(arm);
    const armDot = L.mesh(arm, new THREE.SphereGeometry(.013, 6, 4), L.own(C.GOLD), .05, 0, RC + .066);
    const bg = new THREE.BoxGeometry(.012, 1, .012); bg.translate(0, -.5, 0); const beam = L.mesh(arm, bg, L.add(C.GOLD), 0, -.11, RC), spot = L.sprite(arm, C.GOLD, .3, 0, -.2, RC);
    const NM = 18, marks = L.inst(g, new THREE.BoxGeometry(.012, .06, .024), new THREE.MeshBasicMaterial(), NM);
    const FAIL = [0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0], STP = .7, NSTEP = 14;
    const cIdle = new THREE.Color(C.SEAM), cGold = new THREE.Color(C.GOLD), cMint = new THREE.Color(C.MINT), cFail = new THREE.Color(C.GREY), cDark = new THREE.Color(C.SLATE), cT = new THREE.Color();
    for (let j = 0; j < NC; j++) { strips.setColorAt(j, cIdle); leds.setColorAt(j, cDark); }
    for (let i = 0; i < NM; i++) marks.setColorAt(i, cMint);
    const S = 1.3, cardTop = TOPD - .08 + .22 * S;
    return now => {
      const LPd = STP * NSTEP, cyc = floor(now / LPd), c = now - cyc * LPd, step = min(NSTEP - 1, floor(c / STP)), lt = fr(c / STP);
      const reset = sm(LPd - .5, LPd, c);   /* results fade back to idle at the end of the loop */
      for (let j = 0; j < NC; j++) {
        let lift = 0, tilt = 0, lab, led;
        if (j < step) { const F = FAIL[j]; lab = cT.copy(F ? cFail : cMint).lerp(cIdle, reset); led = F ? cDark : lab;
          if (F) tilt = .22 * ez(0, .6, (c - (j + 1) * STP) / STP) * (1 - reset); }
        else if (j === step && step < NC) { lift = .07 * ez(0, .25, lt) * (1 - ez(.78, 1, lt)); lab = cT.copy(cGold).multiplyScalar(.85 + .15 * sin(now * 5)); led = cGold; }
        else { lab = cIdle; led = cDark; }
        const b = cb[j], sb = sin(b), cbj = cos(b);
        Dm.position.set(sb * RC, TOPD - .08 + lift - tilt * .12, cbj * RC); Dm.rotation.set(0, b, 0); Dm.rotateX(tilt); Dm.scale.setScalar(S); Dm.updateMatrix(); cards.setMatrixAt(j, Dm.matrix); contacts.setMatrixAt(j, Dm.matrix);
        Dm.translateY(.125); Dm.updateMatrix(); strips.setMatrixAt(j, Dm.matrix);
        strips.setColorAt(j, lab); leds.setColorAt(j, led);
      }
      cards.instanceMatrix.needsUpdate = contacts.instanceMatrix.needsUpdate = strips.instanceMatrix.needsUpdate = true; strips.instanceColor.needsUpdate = leds.instanceColor.needsUpdate = true;
      const pos = cyc * NC + (step < NC ? step - 1 + ez(0, .3, lt) : NC - 1); arm.rotation.y = pos * TAU / NC;
      const bo = step < NC ? sm(.25, .32, lt) * (1 - sm(.85, .92, lt)) : 0; beam.visible = spot.visible = bo > .01;
      if (beam.visible) { const top = cardTop + .07 * ez(0, .25, lt); beam.scale.y = max(.01, Hc - .11 - top); spot.position.y = top - Hc + .005; beam.material.opacity = bo; spot.material.opacity = bo; }
      armDot.material.color.copy(step < NC ? cGold : cMint);
      /* the log tape carries one mark per card read: mint for a pass, grey for a failure */
      const st = floor(now / STP), f = fr(now / STP);
      for (let i = 0; i < NM; i++) {
        const q = mod(st - i, NSTEP), u = (f + i) / NM * NS, a = min(NS - 1, floor(u)), w = u - a;
        const an = pa[a] + (pa[a + 1] - pa[a]) * w, r = R + .008;
        Dm.position.set(sin(an) * r, py[a] + (py[a + 1] - py[a]) * w, cos(an) * r); Dm.rotation.set(0, an, 0); Dm.scale.setScalar(q < NC ? 1 : .0001); Dm.updateMatrix();
        marks.setMatrixAt(i, Dm.matrix); marks.setColorAt(i, q < NC && FAIL[q] ? cFail : cMint);
      }
      marks.instanceMatrix.needsUpdate = true; marks.instanceColor.needsUpdate = true;
      reel.rotation.y = now * .5;
    };
  };

  /* ======================= DECKS: a hand of slides; each is pulled out, built, checked, put back; a timeline below ======================= */
  O.decks = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3, NSL = 5, TZ = .72, PY = .62, PZ = -.12, SPR = .3;
    /* the stand: a plinth, a post, the pivot the hand fans from */
    K.cyl(.3, .36, .07, 6, C.SLATE, 0, Y + .035, PZ, C.STEEL); K.cyl(.2, .24, .04, 6, C.GRAPH, 0, Y + .09, PZ, C.SOFT);
    K.box(.07, PY - Y - .1, .07, C.GRAPH, 0, (PY + Y + .1) / 2, PZ, C.STEEL);
    K.cyl(.06, .06, .3, 16, C.SLATE, 0, PY, PZ, C.SOFT, PI / 2);
    K.done(g);
    /* the hand and its timeline turn together to face the viewer as the station turns */
    const hand = new THREE.Group(); g.add(hand); const KT = L.kit();
    /* the timeline: track, feet, segment ticks */
    KT.box(1.9, .035, .08, C.SLATE, 0, .43, TZ, C.SOFT); [-1, 1].forEach(s => KT.box(.06, .11, .12, C.GRAPH, s * .9, Y + .055, TZ, C.STEEL));
    for (let k = 0; k <= NSL; k++) KT.box(.012, .07, .1, C.SOFT, -.9 + k * .36, .45, TZ);
    KT.done(hand);
    const NW = 56, wave = L.inst(hand, (() => { const b = new THREE.BoxGeometry(.018, 1, .03); b.translate(0, .5, 0); return b; })(), new THREE.MeshBasicMaterial(), NW);
    const Dm = new THREE.Object3D(), wx = new Float32Array(NW);
    for (let i = 0; i < NW; i++) { wx[i] = -.88 + i * (1.76 / (NW - 1)); Dm.position.set(wx[i], .448, TZ - .01); Dm.scale.set(1, .015 + .085 * abs(sin(i * 1.7) * sin(i * .31 + 1)), 1); Dm.updateMatrix(); wave.setMatrixAt(i, Dm.matrix); }
    const marks = []; for (let k = 0; k < NSL; k++) marks.push(L.mesh(hand, new THREE.OctahedronGeometry(.028), L.own(C.GREY), -.72 + k * .36, .52, TZ + .06));
    const ph = new THREE.Group(); ph.position.set(0, .45, TZ); hand.add(ph);
    L.mesh(ph, new THREE.BoxGeometry(.012, .3, .012), L.basic(C.GOLD), 0, .15, 0); L.mesh(ph, new THREE.OctahedronGeometry(.035), L.basic(C.GOLD), 0, .32, 0); L.sprite(ph, C.GOLD, .3, 0, .32, 0);
    /* slides: each hangs from the pivot; its body, a dark screen, a title bar and footer lines */
    const slides = [];
    for (let i = 0; i < NSL; i++) {
      const fg = new THREE.Group(); fg.position.set(0, PY, PZ + (i - 2) * .05); hand.add(fg);
      const p = new THREE.Group(); p.position.set(0, .56, 0); p.scale.setScalar(1.15); fg.add(p);
      const KS = L.kit(); KS.box(.84, .5, .022, C.GRAPH, 0, 0, 0); KS.box(.76, .42, .028, C.COAL, 0, -.01, 0);
      KS.box(.3, .03, .04, C.PEARL, -.19, .155, 0); KS.box(.16, .018, .04, C.STEEL, -.26, .115, 0);
      KS.box(.34, .012, .04, C.GREY, -.16, -.185, 0);
      KS.done(p);
      const em = new THREE.LineBasicMaterial({ color: C.SOFT });
      p.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.84, .5, .022)), em));
      const chk = L.mesh(p, new THREE.OctahedronGeometry(.035), L.basic(C.MINT), .34, .175, 0);
      slides.push({ fg, p, em, chk, z0: PZ + (i - 2) * .05 });
    }
    const B = (p, w, h, c) => L.mesh(p, new THREE.BoxGeometry(w, h, .042), L.own(c));
    /* slide 0: a title slide: a disc and a square */
    const s0 = slides[0].p, disc = L.mesh(s0, new THREE.CylinderGeometry(.075, .075, .042, 28), L.own(C.PEARL), .16, -.02, 0); disc.rotation.x = PI / 2;
    const sq0 = B(s0, .06, .06, C.STEEL); sq0.position.set(-.08, -.04, 0);
    /* slide 1: a bar chart */
    const bgeo = new THREE.BoxGeometry(.06, 1, .042); bgeo.translate(0, .5, 0);
    const BH = [.12, .18, .1, .24, .16], bars = BH.map((h, k) => L.mesh(slides[1].p, bgeo, L.own(k % 2 ? C.STEEL : C.SOFT), -.22 + k * .1, -.17, 0));
    /* slide 2: a line chart with a travelling dot */
    const lp = [[-.3, -.14], [-.2, -.06], [-.1, -.1], [0, .02], [.1, -.03], [.2, .08], [.3, .04]], la = [];
    [-1, 1].forEach(s => { for (let i = 0; i < lp.length - 1; i++) la.push(lp[i][0], lp[i][1], s * .018, lp[i + 1][0], lp[i + 1][1], s * .018); });
    slides[2].p.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(la, 3)), L.line(C.PEARL)));
    lp.forEach(([x, y]) => B(slides[2].p, .018, .018, C.STEEL).position.set(x, y, 0));
    const dot2 = L.mesh(slides[2].p, new THREE.SphereGeometry(.026, 10, 6), L.own(C.PEARL));
    /* slide 3: a node diagram with a pulse */
    const np = [[-.25, -.08], [-.05, .06], [.12, -.12], [.28, .02]], nodes = np.map(([x, y]) => { const m = L.mesh(slides[3].p, new THREE.BoxGeometry(.075, .075, .045), L.own(C.GRAPH), x, y, 0); L.edge(m, C.SOFT); return m; });
    const na = []; [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) na.push(np[i][0], np[i][1], s * .018, np[i + 1][0], np[i + 1][1], s * .018); na.push(np[0][0], np[0][1], s * .018, np[2][0], np[2][1], s * .018); });
    slides[3].p.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(na, 3)), L.line(C.STEEL)));
    const pulse = L.mesh(slides[3].p, new THREE.SphereGeometry(.022, 8, 6), L.own(C.GOLD));
    /* slide 4: a progress ring and squares */
    const ring4 = L.mesh(slides[4].p, new THREE.TorusGeometry(.12, .022, 6, 40, PI * 1.4), L.own(C.SOFT), -.14, -.05, 0);
    L.mesh(slides[4].p, new THREE.TorusGeometry(.12, .006, 4, 40), L.basic(C.GRAPH), -.14, -.05, 0);
    const sqs = [0, 1, 2].map(k => B(slides[4].p, .05, .05, C.STEEL));
    const cSteel = new THREE.Color(C.STEEL), cEdge = new THREE.Color(C.SOFT), cSoft = new THREE.Color(C.SOFT), cGold = new THREE.Color(C.GOLD), cMint = new THREE.Color(C.MINT), cGrey = new THREE.Color(C.GREY), cSeam = new THREE.Color(C.GRAPH), cPearl = new THREE.Color(C.PEARL), cGraph = new THREE.Color(C.GRAPH);
    const LP = 12, T0 = .9, DS = 1.8;    /* fan opens by T0; slide i is worked from T0 + i*DS for DS seconds; rest; fan closes */
    for (let i = 0; i < NW; i++) wave.setColorAt(i, cSeam);
    return now => {
      hand.rotation.y = outward(g) + .5 * sin(now * TAU / 24);
      const c = mod(now, LP), open = ez(0, T0, c) * (1 - ez(11.0, 11.9, c)), prog = cl((c - T0) / (NSL * DS));
      const x = -.9 + 1.8 * ez(0, 1, prog) * (1 - ez(11.0, 11.9, c)); ph.position.x = x;
      for (let i = 0; i < NW; i++) wave.setColorAt(i, wx[i] < x ? cSoft : cSeam); wave.instanceColor.needsUpdate = true;
      for (let i = 0; i < NSL; i++) {
        const s = slides[i], u = (c - T0 - i * DS) / DS;        /* this slide's own clock, 0..1 while it is worked on */
        const out = ez(0, .22, u) * (1 - ez(.8, 1, u)), work = u > .18 && u < .82, done = u >= .72 && c < 11.0;
        const fan = (i - 2) * SPR * (.25 + .75 * open);
        s.fg.rotation.z = fan * (1 - out); s.fg.position.y = PY + .3 * out; s.fg.position.z = s.z0 + .34 * out;
        s.p.rotation.x = -.12 * out;
        s.em.color.copy(cEdge).lerp(work ? cGold : done ? cMint : cEdge, work ? sm(.18, .28, u) * (1 - sm(.66, .74, u)) : done ? sm(.72, .8, u) * (1 - sm(1.0, 1.15, u)) : 0);
        if (work && u > .66) s.em.color.copy(cGold).lerp(cMint, sm(.66, .78, u));
        const ck = done ? ob(.72, .9, u) * (1 - sm(10.6, 11.0, c)) : 0; s.chk.scale.setScalar(max(.001, ck)); s.chk.rotation.y = u * 3;
        marks[i].material.color.copy(cGrey).lerp(cMint, ck);
        /* content: idle = a finished, calm layout; while worked on it builds, with one gold element */
        const k = u <= 0 ? 1 : u >= 1 ? 1 : cl((u - .2) / .5), hot = work;
        if (i === 0) { disc.scale.setScalar(max(.001, ob(0, .6, k))); sq0.rotation.z = (1 - ez(0, 1, k)) * PI; sq0.material.color.copy(hot ? cGold : cSteel); }
        if (i === 1) for (let b = 0; b < 5; b++) { bars[b].scale.y = max(.001, BH[b] * ob(b * .12, b * .12 + .45, k)); bars[b].material.color.copy(hot && b === 3 ? cGold : b % 2 ? cSteel : cSoft); }
        if (i === 2) { const q = ez(0, 1, k) * (lp.length - 1), j = min(lp.length - 2, floor(q)), f = q - j; dot2.position.set(lp[j][0] + (lp[j + 1][0] - lp[j][0]) * f, lp[j][1] + (lp[j + 1][1] - lp[j][1]) * f, 0); dot2.material.color.copy(hot ? cGold : cPearl); }
        if (i === 3) { const q = ez(0, 1, k) * 3, j = min(2, floor(q)), f = q - j; pulse.position.set(np[j][0] + (np[j + 1][0] - np[j][0]) * f, np[j][1] + (np[j + 1][1] - np[j][1]) * f, 0); pulse.visible = hot;
          for (let m = 0; m < 4; m++) nodes[m].material.color.copy(hot && m <= j ? cSoft : cGraph); }
        if (i === 4) { ring4.rotation.z = -ez(0, 1, k) * PI * .6; for (let m = 0; m < 3; m++) { const e = ez(m * .15, m * .15 + .5, k); sqs[m].position.set(.02 + .1 * m * e + .08 * e, -.12 + m * .08, 0); sqs[m].rotation.z = (1 - e) * PI; sqs[m].material.color.copy(hot && m === 1 ? cGold : cSteel); } }
      }
    };
  };

  /* ======================= HIRE: a landing pad with a beacon and an envelope (the call to action, gold) ======================= */
  O.hire = (g, T) => {
    const L = lib(T), THREE = L.THREE, K = L.kit(), C = pal(T);
    const Y = .3;
    K.cyl(1.0, 1.06, .12, 6, C.SLATE, 0, Y + .06, 0, C.STEEL);
    K.cyl(.78, .84, .1, 6, C.COAL, 0, Y + .17, 0, C.SOFT, 0, PI / 6, 0);
    K.cyl(.56, .6, .08, 24, C.SLATE, 0, Y + .26, 0, C.GOLD);
    K.cyl(.36, .36, .012, 32, C.COAL, 0, Y + .306, 0);
    K.b(new THREE.TorusGeometry(.42, .014, 4, 48), C.GOLD, 0, Y + .305, 0, PI / 2);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; K.bbox(.012, .006, i % 3 ? .06 : .12, C.SOFT, sin(a) * .47, Y + .305, cos(a) * .47, null, 0, a, 0); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + PI / 6; K.box(.08, .06, .03, C.GRAPH, sin(a) * .88, Y + .17, cos(a) * .88, C.STEEL, 0, a, 0); }
    K.done(g);
    const NL = 18, lights = L.inst(g, new THREE.BoxGeometry(.06, .025, .03), new THREE.MeshBasicMaterial(), NL), Dm = new THREE.Object3D();
    for (let i = 0; i < NL; i++) { const a = i * TAU / NL; Dm.position.set(sin(a) * .995, Y + .085, cos(a) * .995); Dm.rotation.set(0, a, 0); Dm.updateMatrix(); lights.setMatrixAt(i, Dm.matrix); }
    /* the beam and the pulses */
    const beam = L.mesh(g, new THREE.CylinderGeometry(.1, .2, .78, 24, 1, true), L.add(C.GOLD), 0, Y + .31 + .39, 0); beam.material.opacity = .1;
    const rings = [0, 1, 2].map(() => { const r = L.mesh(g, new THREE.TorusGeometry(1, .01, 4, 64), L.add(C.GOLD), 0, Y + .32, 0); r.rotation.x = PI / 2; return r; });
    const NPt = 20, ppos = new Float32Array(NPt * 3), pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
    const parts = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: C.GOLD_HI, size: .07, map: T.glowTex, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); parts.frustumCulled = false; g.add(parts);
    /* the envelope: a dark glossy body with gold edges, folds, a hinged flap, a letter that rises with a seal */
    const env = new THREE.Group(); env.position.set(0, 1.45, 0); env.scale.setScalar(1.3); g.add(env);
    const body = L.mesh(env, new THREE.BoxGeometry(.66, .42, .06), L.ownSolid(C.GRAPH, { metalness: .6, roughness: .35 })); L.edge(body, C.GOLD);
    const fv = []; [-1, 1].forEach(s => fv.push(-.33, -.21, s * .031, 0, .0, s * .031, 0, .0, s * .031, .33, -.21, s * .031)); env.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fv, 3)), L.line(C.GOLD)));
    const letter = L.mesh(env, new THREE.BoxGeometry(.54, .34, .012), L.ownSolid(C.PEARL, { metalness: .1, roughness: .5 })); const KL = L.kit();
    for (let i = 0; i < 4; i++) KL.box(.36 - (i % 2) * .1, .022, .016, C.GREY, -.04 - (i % 2) * .05, .1 - i * .06, 0);
    KL.done(letter);
    const seal = L.mesh(letter, new THREE.OctahedronGeometry(.05), L.own(C.GOLD), .17, .09, .01); const sealGlow = L.sprite(seal, C.GOLD, .25);
    const tri = new THREE.Shape(); tri.moveTo(-.33, 0); tri.lineTo(.33, 0); tri.lineTo(0, -.24); tri.closePath();
    const fg = new THREE.ExtrudeGeometry(tri, { depth: .014, bevelEnabled: false });
    const hinge = new THREE.Group(); hinge.position.set(0, .21, .032); env.add(hinge);
    const flap = L.mesh(hinge, fg, L.ownSolid(C.SLATE, { metalness: .6, roughness: .35 })); L.edge(flap, C.GOLD);
    const sparks = [0, 1].map(() => { const m = L.mesh(g, new THREE.OctahedronGeometry(.035), L.basic(C.SOFT)); L.sprite(m, C.SOFT, .2); return m; });
    const cGold = new THREE.Color(C.GOLD), cHi = new THREE.Color(C.GOLD_HI), cMint = new THREE.Color(C.MINT), cDim = new THREE.Color(C.SLATE), cT = new THREE.Color();
    for (let i = 0; i < NL; i++) lights.setColorAt(i, cDim);
    const LP = 10;
    return now => {
      const c = mod(now, LP);
      env.position.y = 1.45 + .05 * sin(now * TAU / 5); env.rotation.z = .04 * sin(now * TAU / 10); env.rotation.x = .07 * sin(now * TAU / 6.66);
      /* face outward from the world centre; robust if the parent is missing or sits at the origin */
      env.rotation.y = outward(g) + .5 * sin(now * TAU / 20);
      /* the story: rest, the flap opens, the letter rises with a gold seal, the seal turns mint (sent), the letter returns, the flap closes */
      const open = ez(1.4, 2.3, c) * (1 - ez(7.0, 7.9, c));
      hinge.rotation.x = open * 2.7;
      letter.position.y = .22 * ez(2.1, 3.2, c) * (1 - ez(6.0, 7.0, c));
      const sent = sm(4.2, 4.7, c) * (1 - sm(8.6, 9.4, c));
      seal.material.color.copy(cGold).lerp(cMint, sent); sealGlow.material.color.copy(seal.material.color); seal.rotation.y = now * .8;
      seal.scale.setScalar(max(.001, sm(.1, .2, letter.position.y) * (1 + .5 * sm(4.2, 4.5, c) * (1 - sm(4.5, 5.2, c)))));   /* the seal only shows once the letter is out */
      for (let i = 0; i < 3; i++) { const u = fr(now / 3.33 + i / 3), s = .45 + .8 * ez(0, 1, u); rings[i].scale.set(s, s, 1); rings[i].material.color.copy(cGold).multiplyScalar((1 - u) * (1 - u) * .9); }
      for (let i = 0; i < NL; i++) { const d = mod(i - now * 3, NL); lights.setColorAt(i, d < 4 ? cT.copy(cDim).lerp(cGold, (1 - d / 4) * (1 - d / 4)) : cDim); } lights.instanceColor.needsUpdate = true;
      for (let i = 0; i < NPt; i++) { const u = fr(now * .16 + hash(i)), a = hash(i + 9) * TAU + now * .2, r = .08 + .22 * hash(i + 3); ppos[i * 3] = sin(a) * r; ppos[i * 3 + 1] = Y + .35 + u * .85; ppos[i * 3 + 2] = cos(a) * r; }
      pgeo.attributes.position.needsUpdate = true;
      beam.material.opacity = .08 + .04 * sin(now * TAU / 5) + .08 * sent;
      body.material.emissive && body.material.emissive.copy(cHi).multiplyScalar(.04 + .06 * open);
      for (let i = 0; i < 2; i++) { const a = now * (.5 + i * .2) + i * PI; sparks[i].position.set(sin(a) * .62, 1.45 + .18 * sin(a * 2 + i), cos(a) * .62); sparks[i].rotation.y = now; }
    };
  };
  /* ?obt=<seconds> shifts these objects' clocks, so headless screenshots can show other moments of each loop */
  const OFF = parseFloat(new URLSearchParams(location.search).get('obt')) || 0;
  if (OFF) Object.keys(O).forEach(k => { if (['vektor', 'jobhunter', 'renewal', 'camview', 'cardcheck', 'decks', 'hire'].indexOf(k) < 0) return; const b = O[k]; O[k] = (g, T) => { const f = b(g, T); return n => f(n + OFF); }; });
})();
