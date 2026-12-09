/* VEKTOR: a house designed on its plot.
   Plot and setbacks draw on, a floor-plan sheet lands and is read into 21 walls and 4 openings,
   the walls rise one by one, a roof slab lowers on, then the sun runs its real arc and the
   shadow sweeps the plot. Everything is a pure function of (t, now).
   Palette: ink stage, slate slab, graphite plot and roof, pearl walls, steel lines; gold = the thing
   being changed (scan, rising wall, builder marker, sun), mint = confirmed (finished counts, the tick). */
PF.gl({
  id: 'vektor', dur: 30,
  init(ctx) {
    const { THREE, K, renderer, host } = ctx;
    const { seg, clamp, lerp } = K;
    const C = K.C, PI = Math.PI;
    const col = h => new THREE.Color(h);
    const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

    /* ---------- numbers that define the model ---------- */
    const H = 3, TH = .22;                       /* wall height and thickness, metres */
    const PX = 10, PZ = 8, SB = 1.6;             /* plot half-size, setback */
    const T0 = 6.9, SLOT = .39, RISE = .5;       /* wall build timing */
    const N = 21;
    /* walls in build order: far side first, the front (with the openings) last */
    const WALLS = [
      [-5.5, -4, -1.5, -4], [-1.5, -4, 2, -4], [2, -4, 5.5, -4],
      [-5.5, -4, -5.5, .5], [-5.5, .5, -5.5, 4],
      [-5.5, -2, -3.5, -2], [-3.5, -4, -3.5, -2], [-1.5, -4, -1.5, -.5], [2, -4, 2, -.5],
      [-1.5, -.5, 2, -.5], [2, -.5, 5.5, -.5], [-5.5, .5, -1.5, .5], [-1.5, -.5, -1.5, .5],
      [-1.5, .5, -1.5, 4], [2, -.5, 2, 1.5],
      [5.5, -4, 5.5, -.5], [5.5, -.5, 5.5, 1.5],
      [2, 1.5, 5.5, 1.5], [2, 1.5, 2, 4],
      [-1.5, 4, 2, 4], [-5.5, 4, -1.5, 4]
    ];
    /* 4 openings: wall index, centre along the wall, width, sill, head, outward normal */
    const OPEN = [
      { w: 15, s: 1.75, ow: 1.6, sill: .9, head: 2.25, nx: 1 },
      { w: 17, s: 1.5, ow: 1.0, sill: 0, head: 2.15, nx: 0, door: true },
      { w: 19, s: 1.75, ow: 1.8, sill: .9, head: 2.25, nx: 0 },
      { w: 20, s: 2.0, ow: 2.2, sill: .9, head: 2.25, nx: 0 }
    ];
    const wallT = i => T0 + i * SLOT;                         /* wall i starts rising */
    const wallDone = i => wallT(i) + RISE;

    /* ---------- scene, lights ---------- */
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(27, 1.58, 1, 160);
    renderer.setClearColor(0x08090D, 1);
    scene.background = new THREE.Color(0x08090D);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const hemi = new THREE.HemisphereLight(0xC9D0DE, 0x3A4152, 1);
    scene.add(hemi);
    const sunL = new THREE.DirectionalLight(0xffffff, 1);
    sunL.castShadow = true;
    const ms = host.clientWidth < 700 ? 1024 : 2048;
    sunL.shadow.mapSize.set(ms, ms);
    const sc = sunL.shadow.camera; sc.left = -19; sc.right = 19; sc.top = 19; sc.bottom = -19; sc.near = 5; sc.far = 90;
    sunL.shadow.bias = -.0006; sunL.shadow.normalBias = .04; sunL.shadow.radius = 5;
    scene.add(sunL); scene.add(sunL.target);

    /* ---------- helpers ---------- */
    const lam = (hex, o) => new THREE.MeshLambertMaterial(Object.assign({ color: hex }, o || {}));
    const bas = (hex, o) => new THREE.MeshBasicMaterial(Object.assign({ color: hex }, o || {}));
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), QY = new THREE.Quaternion(), YAX = new THREE.Vector3(0, 1, 0);
    const setBox = (im, i, cx, cy, cz, sx, sy, sz, ry) => {
      if (ry) QY.setFromAxisAngle(YAX, ry);
      M4.compose(V1.set(cx, cy, cz), ry ? QY : Q0, V2.set(Math.max(sx, 1e-5), Math.max(sy, 1e-5), Math.max(sz, 1e-5)));
      im.setMatrixAt(i, M4);
    };
    const inst = (geo, mat, n, parent, shadow) => {
      const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false;
      if (shadow) { im.castShadow = true; im.receiveShadow = true; }
      for (let i = 0; i < n; i++) setBox(im, i, 0, -50, 0, 0, 0, 0);
      (parent || scene).add(im); return im;
    };
    const mesh = (geo, mat, parent, shadow) => { const m = new THREE.Mesh(geo, mat); if (shadow) { m.castShadow = true; m.receiveShadow = true; } (parent || scene).add(m); return m; };
    const flatShape = (pts, depth) => { /* polygon given as [x,z] pairs, extruded upward by depth */
      const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1]));
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.rotateX(-PI / 2); return g;
    };
    const cA = col(C.agent), cL = col(C.live), cG = col(C.grey), cW = col('#E8ECF4'), cD = col(C.done), cT = new THREE.Color();

    /* ---------- base slab and plot ---------- */
    const world = new THREE.Group(); scene.add(world);
    {
      const w = 13.4, d = 10.9, r = 2.2, s = new THREE.Shape();
      s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d);
      s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d);
      const g = new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-PI / 2); g.translate(0, -.7, 0);
      var base = mesh(g, lam('#1A1D27'), world); base.receiveShadow = true;
    }
    const plot = mesh(new THREE.BoxGeometry(PX * 2, .02, PZ * 2), lam('#3A4152'), world); plot.position.y = .01; plot.receiveShadow = true;

    /* plot outline: 4 solid ribbons drawn in sequence, plus corner pegs */
    const lineMat = bas(C.agent);
    const EDGE = [[-PX, PZ, PX, PZ], [PX, PZ, PX, -PZ], [PX, -PZ, -PX, -PZ], [-PX, -PZ, -PX, PZ]];
    const edges = inst(unit, lineMat, 4, world);
    const pegs = inst(new THREE.CylinderGeometry(.17, .17, 1, 14), lam('#8A93A6'), 4, world, true);
    /* setback: dashed, drawn by instance count */
    const dashes = []; {
      const sx = PX - SB, sz = PZ - SB, L = .52, G = .36;
      const run = (x1, z1, x2, z2) => { const len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(len / (L + G)), ux = (x2 - x1) / len, uz = (z2 - z1) / len, pad = (len - n * (L + G) + G) / 2;
        for (let i = 0; i < n; i++) { const a = pad + i * (L + G) + L / 2; dashes.push([x1 + ux * a, z1 + uz * a, Math.abs(ux) > .5]); } };
      run(-sx, sz, sx, sz); run(sx, sz, sx, -sz); run(sx, -sz, -sx, -sz); run(-sx, -sz, -sx, sz);
    }
    const dashM = inst(unit, bas(C.agent2), dashes.length, world);
    dashes.forEach((d, i) => setBox(dashM, i, d[0], .032, d[1], d[2] ? .52 : .075, .012, d[2] ? .075 : .52));
    dashM.instanceMatrix.needsUpdate = true;

    /* north arrow on the slab, outside the plot */
    const compass = new THREE.Group(); compass.position.set(11.75, .02, -4.6); world.add(compass);
    { const r = mesh(new THREE.RingGeometry(.78, .88, 40), lineMat, compass); r.rotation.x = -PI / 2;
      const a = mesh(flatShape([[0, -.62], [.3, .34], [0, .16], [-.3, .34]], .02), lineMat, compass); a.position.y = .005; }

    /* trees: their shadows sweep too */
    const TREES = [[-8.9, 6.9, 1], [-8.9, -2.3, 1.12], [8.8, -6.8, .92], [-7.0, 7.0, .7]];
    const trunks = inst(new THREE.CylinderGeometry(.09, .11, 1, 8), lam('#3A4152'), TREES.length, world, true);
    const crowns = inst(new THREE.IcosahedronGeometry(1, 1), lam('#5D6679', { flatShading: true }), TREES.length, world, true);

    /* ---------- the floor-plan sheet ---------- */
    const sheet = new THREE.Group(); world.add(sheet);
    const sheetMat = bas('#1A1D27', { transparent: true });
    const sheetM = mesh(new THREE.BoxGeometry(13.6, .03, 10.6), sheetMat, sheet); sheetM.castShadow = true; sheetM.position.y = -.004;
    const decoMat = bas(C.grey, { transparent: true });
    const deco = inst(unit, decoMat, 8, sheet);
    [[0, 5.05, 13.1, .05], [0, -5.05, 13.1, .05], [6.55, 0, .05, 10.15], [-6.55, 0, .05, 10.15],
     [5.1, 4.55, 2.2, .14], [5.4, 4.2, 1.6, .14], [-5.3, 4.55, 1.9, .14], [-5.65, 4.2, 1.2, .14]].forEach((d, i) => setBox(deco, i, d[0], .02, d[1], d[2], .012, d[3]));
    deco.instanceMatrix.needsUpdate = true;
    const planM = inst(unit, bas('#FFFFFF'), N, sheet); /* tinted per instance */
    const mids = WALLS.map(w => [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2]);
    WALLS.forEach((w, i) => { const ax = w[1] === w[3], len = Math.hypot(w[2] - w[0], w[3] - w[1]) + .13;
      setBox(planM, i, mids[i][0], .03, mids[i][1], ax ? len : .13, .014, ax ? .13 : len); });
    planM.instanceMatrix.needsUpdate = true;
    /* wall end points found by the reader */
    const NODES = []; WALLS.forEach(w => [[w[0], w[1]], [w[2], w[3]]].forEach(p => { if (!NODES.some(n => n[0] === p[0] && n[1] === p[1])) NODES.push(p); }));
    const nodeM = inst(new THREE.CylinderGeometry(.15, .15, 1, 18), bas(C.agent), NODES.length, sheet);
    /* opening marks on the plan */
    const openPos = OPEN.map(o => { const w = WALLS[o.w], ax = w[1] === w[3]; return ax ? [Math.min(w[0], w[2]) + o.s, w[1], true] : [w[0], Math.min(w[1], w[3]) + o.s, false]; });
    const markM = inst(unit, bas(C.live), OPEN.length, sheet);
    /* scan curtain */
    const scan = new THREE.Group(); world.add(scan);
    const scanMat = bas(C.live, { transparent: true, opacity: .14, side: THREE.DoubleSide, depthWrite: false });
    const curtain = mesh(new THREE.PlaneGeometry(10.4, 1.5), scanMat, scan); curtain.rotation.y = PI / 2; curtain.position.y = .78;
    const scanLine = mesh(new THREE.BoxGeometry(.09, .03, 10.4), bas(C.live), scan); scanLine.position.y = .05;
    const scanTop = mesh(new THREE.BoxGeometry(.05, .05, 10.4), bas(C.live), scan); scanTop.position.y = 1.53;

    /* ---------- walls ---------- */
    const pieces = [];   /* {w, ax, c (centre along), len, y0, y1, top} */
    WALLS.forEach((w, i) => {
      const ax = w[1] === w[3], a = ax ? Math.min(w[0], w[2]) : Math.min(w[1], w[3]), L = Math.hypot(w[2] - w[0], w[3] - w[1]);
      const e = TH / 2 + i * .0016, o = OPEN.find(o => o.w === i);
      const add = (s0, s1, y0, y1) => pieces.push({ w: i, ax, fix: ax ? w[1] : w[0], c: a + (s0 + s1) / 2, len: s1 - s0, y0, y1, th: TH + i * .0021 });
      if (!o) add(-e, L + e, 0, H);
      else { add(-e, o.s - o.ow / 2, 0, H); add(o.s + o.ow / 2, L + e, 0, H); add(o.s - o.ow / 2, o.s + o.ow / 2, o.head, H); if (o.sill > 0) add(o.s - o.ow / 2, o.s + o.ow / 2, 0, o.sill); }
    });
    const wallM = inst(unit, lam('#FFFFFF'), pieces.length /* tinted per instance: gold while rising, pearl when set */, world, true);
    const capM = inst(unit, bas(C.agent), pieces.length, world);
    pieces.forEach((p, i) => { wallM.setColorAt(i, cW); });

    /* fittings: windows and the door */
    const glassMat = new THREE.MeshLambertMaterial({ color: C.agent2, transparent: true, opacity: .5 });
    const frameMat = lam('#3A4152');
    const fits = OPEN.map((o, i) => {
      const g = new THREE.Group(), p = openPos[i], hh = o.head - o.sill;
      g.position.set(p[0], o.sill + hh / 2, p[1]); g.rotation.y = o.nx ? PI / 2 : 0; world.add(g);
      if (o.door) {
        const piv = new THREE.Group(); piv.position.set(-o.ow / 2 + .02, -hh / 2, .06); g.add(piv);
        const leaf = mesh(new THREE.BoxGeometry(o.ow - .06, hh - .04, .07), frameMat, piv, true); leaf.position.set((o.ow - .06) / 2, hh / 2, 0);
        const knob = mesh(new THREE.SphereGeometry(.06, 10, 8), bas(C.agent), piv); knob.position.set(o.ow - .22, 1.02, .06);
        g.userData.piv = piv;
      } else {
        const gl = mesh(new THREE.BoxGeometry(o.ow - .02, hh - .02, .05), glassMat, g);
        mesh(new THREE.BoxGeometry(.07, hh, .1), frameMat, g); mesh(new THREE.BoxGeometry(o.ow, .07, .1), frameMat, g);
        const led = mesh(new THREE.BoxGeometry(o.ow + .34, .08, .36), frameMat, g, true); led.position.set(0, -hh / 2, .1);
      }
      return g;
    });
    const step = mesh(new THREE.BoxGeometry(1.7, .14, 1.0), lam(C.tint), world, true);
    const path = mesh(new THREE.BoxGeometry(1.2, .02, 1), lam(C.tint), world); path.receiveShadow = true;

    /* the builder marker: the one thing being worked on right now */
    const cursor = new THREE.Group(); world.add(cursor);
    const gem = mesh(new THREE.OctahedronGeometry(.4, 0), bas(C.live), cursor);
    const beam = mesh(new THREE.CylinderGeometry(.022, .022, 1, 6), bas(C.live), cursor);
    const halo = mesh(new THREE.RingGeometry(.5, .56, 32), bas(C.live, { transparent: true, side: THREE.DoubleSide, depthWrite: false }), cursor); halo.rotation.x = -PI / 2;

    /* ---------- roof ---------- */
    const roof = new THREE.Group(); world.add(roof);
    const OV = .45, RP = o => [[-5.5 - o, -4 - o], [5.5 + o, -4 - o], [5.5 + o, 1.5 + o], [2 + o, 1.5 + o], [2 + o, 4 + o], [-5.5 - o, 4 + o]];
    mesh(flatShape(RP(OV), .2), lam('#3A4152'), roof, true).position.y = .07;
    mesh(flatShape(RP(OV + .035), .075), bas(C.agent), roof).castShadow = true;
    const upstand = inst(unit, lam('#3A4152'), 1, roof, true); setBox(upstand, 0, -2.6, .27 + .2, -1.4, 2.2, .4, 1.6); upstand.instanceMatrix.needsUpdate = true;
    const dust = mesh(new THREE.RingGeometry(.982, 1, 72), bas(C.agent2, { transparent: true, depthWrite: false }), world); dust.rotation.x = -PI / 2; dust.position.y = .06;

    /* green tick: the house is complete */
    const badge = new THREE.Group(); world.add(badge);
    mesh(new THREE.CircleGeometry(.86, 44), bas(C.done), badge);
    { const wm = bas('#08090D'); const a = mesh(new THREE.PlaneGeometry(.4, .15), wm, badge); a.position.set(-.235, -.1, .01); a.rotation.z = -PI / 4;
      const b = mesh(new THREE.PlaneGeometry(.76, .15), wm, badge); b.position.set(.13, .04, .012); b.rotation.z = Math.atan2(.53, .48); }
    const burst = mesh(new THREE.RingGeometry(.93, 1, 56), bas(C.done, { transparent: true, depthWrite: false }), badge); burst.position.z = -.01;
    badge.traverse(o => { if (o.material) { o.material.depthTest = false; o.material.transparent = true; o.renderOrder = 10 + o.position.z * 100; } });

    /* ---------- sun ---------- */
    const LAT = 28.6 * PI / 180, SR = 11, RHO = 1.0;
    const sunDir = (hour, v) => { const h = (hour - 12) * 15 * PI / 180; return v.set(-Math.sin(h), Math.cos(LAT) * Math.cos(h), Math.sin(LAT) * Math.cos(h)).applyAxisAngle(YAX, RHO); };
    const ARC = []; for (let h = 6; h <= 18.01; h += .5) ARC.push(h);
    const arcM = inst(new THREE.SphereGeometry(1, 10, 8), bas('#FFFFFF'), ARC.length, world);
    const sunG = new THREE.Group(); world.add(sunG);
    mesh(new THREE.SphereGeometry(.56, 24, 16), bas(C.live), sunG);
    const sunHalo = mesh(new THREE.RingGeometry(.86, .93, 48), bas(C.live, { transparent: true, depthWrite: false }), sunG);
    const sunHalo2 = mesh(new THREE.RingGeometry(.97, 1, 48), bas(C.live, { transparent: true, depthWrite: false }), sunG);
    const RAYN = 12, rayM = inst(new THREE.SphereGeometry(1, 8, 6), bas(C.live, { transparent: true, opacity: .75 }), RAYN, world);
    const SD = new THREE.Vector3(), SP = new THREE.Vector3();
    const warm = col('#FFE2A8'), white = col('#FFF6E6'), coolSky = col('#5D6679'), daySky = col('#C9D0DE'), gnd = col('#2A2F3D');
    const PHASE = .0604, PERIOD = 17.6, HOUR0 = 13.5;
    const loopHour = now => 5.7 + ((((now / PERIOD + PHASE) % 1) + 1) % 1) * 12.8;

    /* ---------- DOM overlay ---------- */
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const ov = document.createElement('div');
    ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:"Hanken","Segoe UI",sans-serif;color:' + C.ink + ';line-height:1.15;';
    const chip = 'position:absolute;background:rgba(17,19,26,.92);box-shadow:0 0 0 1.5px ' + C.line + ';';
    ov.innerHTML =
      `<div data-o="stats" style="${chip}left:0;top:0">` +
        `<div style="display:flex;align-items:baseline;white-space:nowrap"><i data-o="d1" style="display:inline-block;border-radius:50%;align-self:center;flex:none"></i><b data-o="n1" style="font-weight:600;text-align:right">0</b><span data-o="l1" style="font-weight:600">&nbsp;walls</span></div>` +
        `<div data-o="r2" style="display:flex;align-items:baseline;white-space:nowrap"><i data-o="d2" style="display:inline-block;border-radius:50%;align-self:center;flex:none"></i><b data-o="n2" style="font-weight:600;text-align:right">0</b><span data-o="l2" style="font-weight:600">&nbsp;openings</span></div>` +
      `</div>` +
      `<div data-o="clock" style="${chip}right:0;top:0;display:flex;align-items:center;white-space:nowrap">` +
        `<i data-o="sd" style="display:inline-block;border-radius:50%;background:${C.live};flex:none"></i><b data-o="ck" style="font-weight:600;letter-spacing:-.01em">13:30</b><span data-o="cl" style="font-weight:600;color:${C.ink2}">&nbsp;sun time</span></div>` +
      `<div data-o="cost" style="${chip}left:0;bottom:0">` +
        `<div data-o="cla" style="font-weight:600;white-space:nowrap">Cost, sample rates</div>` +
        `<div data-o="tr" style="position:relative;background:${C.tint};overflow:hidden"><i data-o="fill" style="position:absolute;left:0;top:0;bottom:0;width:100%;background:${C.agent};transform-origin:0 50%;border-radius:inherit"></i></div>` +
      `</div>` +
      `<div data-o="status" style="${chip}left:50%;top:0;transform:translateX(-50%);font-weight:600;white-space:nowrap;color:${C.agent}"></div>`;
    host.appendChild(ov);
    const O = {}; ov.querySelectorAll('[data-o]').forEach(n => { O[n.getAttribute('data-o')] = n; });
    const layout = w => {
      const fs = clamp(w * .0165, 15, 20), big = fs * 1.5, pad = clamp(w * .026, 9, 28), dot = Math.round(fs * .5);
      ov.style.fontSize = fs + 'px';
      const cp = `${Math.round(fs * .42)}px ${Math.round(fs * .7)}px`, rad = Math.round(fs * .75) + 'px';
      [O.stats, O.clock, O.cost, O.status].forEach(e => { e.style.padding = cp; e.style.borderRadius = rad; });
      O.stats.style.left = O.stats.style.top = O.clock.style.top = O.clock.style.right = O.cost.style.left = O.cost.style.bottom = O.status.style.top = pad + 'px';
      [O.n1, O.n2, O.ck].forEach(e => { e.style.fontSize = big + 'px'; });
      const wide = w >= 620;
      [O.n1, O.n2].forEach(e => { e.style.minWidth = wide ? (big * 1.22) + 'px' : '0'; });
      O.stats.style.display = wide ? 'block' : 'flex'; O.r2.style.marginLeft = wide ? '0' : Math.round(fs * .75) + 'px';
      [O.d1, O.d2, O.sd].forEach(e => { e.style.width = e.style.height = dot + 'px'; e.style.marginRight = Math.round(fs * .4) + 'px'; });
      O.r2.style.marginTop = wide ? Math.round(fs * .1) + 'px' : '0';
      O.tr.style.height = Math.round(fs * .5) + 'px'; O.tr.style.borderRadius = Math.round(fs * .25) + 'px'; O.tr.style.marginTop = wide ? Math.round(fs * .38) + 'px' : '0'; O.cost.style.display = wide ? 'block' : 'flex'; O.cost.style.alignItems = 'center'; O.tr.style.flex = 'none'; O.tr.style.width = wide ? 'auto' : '64px'; O.tr.style.marginLeft = wide ? '0' : Math.round(fs * .6) + 'px';
      O.status.style.display = wide ? '' : 'none'; O.cl.style.display = wide ? '' : 'none';
    };
    const STATUS = [[0, 'Plot and setbacks'], [2.7, 'Floor-plan PDF'], [4.6, 'Reading the plan'], [6.6, 'Raising walls'], [15.3, 'Lowering the roof'], [17.3, 'Sun study']];
    const txt = K.text, sS = K.setS;

    /* ---------- camera ---------- */
    let fit = 1, drop = 0;
    const CAM0 = [.3, 1.0, 53, .2];
    const MOVES = [[2.3, 5.2, .5, .86, 45.5, .4], [6.0, 9.4, .74, .6, 38.5, .5], [9.2, 15.2, .96, .56, 38.5, .8], [15.0, 18.4, .8, .5, 43, 2.5]];
    const camAt = (t, now) => {
      let az = CAM0[0], el = CAM0[1], d = CAM0[2], ty = CAM0[3], p0 = az, p1 = el, p2 = d, p3 = ty;
      for (let i = 0; i < MOVES.length; i++) { const m = MOVES[i], k = K.io(seg(t, m[0], m[1])); az += (m[2] - p0) * k; el += (m[3] - p1) * k; d += (m[4] - p2) * k; ty += (m[5] - p3) * k; p0 = m[2]; p1 = m[3]; p2 = m[4]; p3 = m[5]; }
      az += .15 * Math.sin(now * .11 + .6); el += .018 * Math.sin(now * .17);
      ty += K.vib(seg(t, 17.0, 17.6), .1);
      d *= fit; ty += drop;
      camera.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
      camera.lookAt(0, ty, 0);
    };

    /* ---------- frame ---------- */
    /* gl.js repaints at (0,0) from its ResizeObserver when the timeline is frozen (harness);
       after a resize, a (0,0) call that follows a later frame repeats that frame instead */
    let lastT = 0, lastNow = 0, resized = false;
    function frame(t, now) {
      if (resized && t === 0 && now === 0 && lastT > 0) { t = lastT; now = lastNow; }
      resized = false; lastT = t; lastNow = now;
      camAt(t, now);

      /* base, plot, outline, pegs */
      const kb = K.ease(seg(t, 0, .55));
      base.scale.setScalar(.9 + .1 * kb); plot.scale.set(K.back(seg(t, .15, .7)) || 1e-4, 1, K.back(seg(t, .15, .7)) || 1e-4);
      EDGE.forEach((e, i) => { const k = K.io(seg(t, .5 + i * .42, 1.05 + i * .42)), len = Math.hypot(e[2] - e[0], e[3] - e[1]) * k, ax = e[1] === e[3];
        const cx = lerp(e[0], e[2], k / 2), cz = lerp(e[1], e[3], k / 2);
        setBox(edges, i, cx, .034, cz, ax ? len + (k > 0 ? .1 : 0) : .1, k > 0 ? .014 : 0, ax ? .1 : len + (k > 0 ? .1 : 0));
        const kp = K.back(seg(t, .45 + i * .42, .85 + i * .42)); setBox(pegs, i, e[0], .3 * kp, e[1], kp, .6 * kp, kp); });
      edges.instanceMatrix.needsUpdate = true; pegs.instanceMatrix.needsUpdate = true;
      dashM.count = Math.round(dashes.length * K.io(seg(t, 1.1, 2.9)));
      compass.scale.setScalar(K.back(seg(t, 1.5, 1.95)) || 1e-4); compass.rotation.y = 1.0 + (1 - K.ease(seg(t, 1.5, 2.6))) * 2.4;
      TREES.forEach((tr, i) => { const k = K.spr(seg(t, 1.7 + i * .28, 2.6 + i * .28)), s = tr[2] * k, sway = Math.sin(now * 1.1 + i * 2) * .025;
        setBox(trunks, i, tr[0], .65 * s, tr[1], s, 1.3 * s, s); setBox(crowns, i, tr[0] + sway, 1.95 * s, tr[1], 1.0 * s, (1.06 + Math.sin(now * 1.3 + i) * .02) * s, 1.0 * s, i * 1.3 + now * .05); });
      trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true;

      /* plan sheet: flies in, lies down, gets read, melts into the plot */
      const kf = K.io(seg(t, 2.7, 4.5)), kin = seg(t, 2.7, 3.15);
      sheet.visible = t >= 2.7;
      sheet.position.set(lerp(6.5, 0, kf), lerp(8.5, .024, kf) + Math.sin(PI * kf) * 1.6 + (1 - kf) * Math.sin(now * 2) * .12, lerp(5.5, 0, kf));
      sheet.rotation.set(lerp(-.6, 0, kf), lerp(.75, 0, kf), lerp(.32, 0, kf));
      sheet.scale.setScalar(.55 + .45 * K.back(kin));
      const fade = 1 - seg(t, 6.3, 7.0);
      sheetMat.opacity = fade * Math.min(1, kin * 2); decoMat.opacity = fade; sheetM.visible = fade > 0; deco.visible = fade > 0; sheetM.castShadow = kf < 1;
      const ks = seg(t, 4.6, 6.5), sx = lerp(-6.9, 6.9, K.q2(ks));
      scan.visible = ks > 0 && ks < 1; scan.position.x = sx; scanMat.opacity = .16 * K.win(t, 4.6, 6.5, .25, .25);
      scan.scale.y = K.win(t, 4.6, 6.5, .25, .25) || 1e-4;
      const read = x => ks >= 1 ? 1 : ks <= 0 ? 0 : smooth(-.1, .5, sx - x);
      for (let i = 0; i < N; i++) { const r = read(Math.min(WALLS[i][0], WALLS[i][2])); planM.setColorAt(i, cT.lerpColors(cG, r > 0 && r < 1 ? cL : cA, r > 0 && r < 1 ? 1 : r)); }
      planM.instanceColor.needsUpdate = true;
      NODES.forEach((n, i) => { const r = read(n[0]), s = K.back(r) * (1 + (r > 0 && r < 1 ? .5 : 0)); setBox(nodeM, i, n[0], .034, n[1], s, .02, s); });
      nodeM.instanceMatrix.needsUpdate = true;
      OPEN.forEach((o, i) => { const p = openPos[i], r = K.back(read(p[0])) * (1 - seg(t, wallT(o.w) - .1, wallT(o.w) + .1)), pulse = 1 + .12 * Math.sin(now * 6 + i);
        setBox(markM, i, p[0], .04, p[1], p[2] ? o.ow * r : .24 * r * pulse, .02, p[2] ? .24 * r * pulse : o.ow * r); });
      markM.instanceMatrix.needsUpdate = true;

      /* walls rise one by one */
      for (let j = 0; j < pieces.length; j++) {
        const p = pieces[j], k = seg(t, wallT(p.w), wallDone(p.w)), h = H * (k <= 0 ? 0 : K.back(k) * .98 + .02 * k);
        const top = p.y1 >= H ? h : Math.min(p.y1, h), hh = top - p.y0;
        if (hh <= 0) { setBox(wallM, j, 0, -50, 0, 0, 0, 0); setBox(capM, j, 0, -50, 0, 0, 0, 0); }
        else {
          const cx = p.ax ? p.c : p.fix, cz = p.ax ? p.fix : p.c;
          setBox(wallM, j, cx, p.y0 + hh / 2, cz, p.ax ? p.len : p.th, hh, p.ax ? p.th : p.len);
          if (p.y1 >= H) setBox(capM, j, cx, top + .02, cz, (p.ax ? p.len : p.th) + .012, .05, (p.ax ? p.th : p.len) + .012); else setBox(capM, j, 0, -50, 0, 0, 0, 0);
        }
        wallM.setColorAt(j, cT.lerpColors(cL, cW, K.ease(seg(t, wallDone(p.w) - .05, wallDone(p.w) + .55))));
      }
      wallM.instanceMatrix.needsUpdate = true; wallM.instanceColor.needsUpdate = true; capM.instanceMatrix.needsUpdate = true;
      const built = clamp(Math.floor((t - T0 - RISE) / SLOT) + 1, 0, N);

      /* fittings pop in once their wall stands */
      let opens = 0;
      OPEN.forEach((o, i) => { const t1 = wallDone(o.w) + .1, k = seg(t, t1, t1 + .5); if (t >= t1 + .2) opens++;
        fits[i].scale.setScalar(K.back(k) || 1e-4); fits[i].visible = k > 0;
        if (o.door) fits[i].userData.piv.rotation.y = -(.95 * K.ease(seg(t, t1 + .4, t1 + 1.3)) + .06 * Math.sin(now * .9)); });
      const td = wallDone(17) + .3, kst = K.back(seg(t, td, td + .45));
      step.position.set(3.5, .07 * kst, 2.12); step.scale.setScalar(kst || 1e-4); step.visible = kst > 0;
      const kp = K.io(seg(t, td + .3, td + 1.2)), pl = (PZ - 2.62) * kp;
      path.visible = kp > 0; path.scale.z = pl || 1e-4; path.position.set(3.5, .031, 2.62 + pl / 2);

      /* builder marker hops from wall to wall */
      {
        const f = clamp((t - T0) / SLOT, 0, N - .001), i = Math.floor(f), fr = f - i, kh = K.io(seg(fr, .58, 1));
        const A = mids[i], B = mids[Math.min(N - 1, i + 1)], hA = H * Math.min(1, K.back(seg(fr * SLOT, 0, RISE)));
        const x = lerp(A[0], B[0], kh), z = lerp(A[1], B[1], kh), wy = lerp(hA, 0, kh);
        const y = Math.max(wy, 0) + 1.15 + Math.sin(PI * kh) * 1.3 + Math.sin(now * 3.2) * .07;
        const s = K.back(seg(t, 6.35, 6.8)) * (1 - K.ease(seg(t, T0 + N * SLOT + .25, T0 + N * SLOT + .7)));
        cursor.visible = s > .001; cursor.position.set(x, 0, z);
        gem.position.y = y; gem.scale.set(s, s * 1.25, s); gem.rotation.y = now * 2.4;
        const bl = Math.max(.01, y - .45 - wy); beam.position.y = wy + bl / 2; beam.scale.set(s, bl, s);
        const hk = (now * 1.4) % 1; halo.position.y = wy + .09; halo.scale.setScalar(s * (.5 + hk * 1.6)); halo.material.opacity = (1 - hk) * .8;
      }

      /* roof lowers on */
      const kr = seg(t, 15.5, 17.0), kre = kr * kr * (3 - 2 * kr), land = seg(t, 17.0, 17.9);
      roof.visible = t >= 15.3; roof.position.y = H + .045 + 7.5 * (1 - kre) + (land > 0 && land < 1 ? Math.sin(land * PI) * -.0 : 0);
      roof.scale.setScalar(.82 + .18 * K.back(seg(t, 15.3, 15.8))); roof.rotation.y = (1 - kre) * -.22;
      dust.visible = land > 0 && land < 1; dust.scale.setScalar(6.5 + 5.5 * K.ease(land)); dust.material.opacity = (1 - land) * .55;

      /* green tick */
      const kt = seg(t, 17.25, 17.75), kbst = seg(t, 17.3, 18.3);
      badge.visible = kt > 0; badge.position.set(0, H + 2.3 + Math.sin(now * 1.6) * .1, 0); badge.quaternion.copy(camera.quaternion);
      badge.scale.setScalar((K.back(kt) || 1e-4) * (1 - .22 * K.io(seg(t, 19, 20.5))));
      burst.visible = kbst > 0 && kbst < 1; burst.scale.setScalar(1 + 2.2 * K.ease(kbst)); burst.material.opacity = 1 - kbst;

      /* sun: fixed morning light while building, then the real arc on the wall clock */
      const hour = lerp(HOUR0, loopHour(now), K.io(seg(t, 17.5, 19.5)));
      sunDir(hour, SD);
      const up = SD.y, day = smooth(.13, .36, up), hi = smooth(.2, .8, up);
      if (up > .02) sunL.position.copy(SD).multiplyScalar(45); else sunL.position.set(SD.x * 45, 1, SD.z * 45);
      sunL.intensity = 1.8 * day * (1 + .55 * (1 - hi)); sunL.color.lerpColors(warm, white, hi);
      hemi.color.lerpColors(coolSky, daySky, smooth(.05, .6, up)); hemi.groundColor.copy(gnd); hemi.intensity = lerp(2.3, 2.08, day) + .22 * (1 - hi);
      const ksun = K.back(seg(t, 17.6, 18.1)) * smooth(-.06, .06, up);
      SP.copy(SD).multiplyScalar(SR); SP.y += .6;
      sunG.visible = ksun > .001; sunG.position.copy(SP); sunG.scale.setScalar(ksun || 1e-4); sunG.quaternion.copy(camera.quaternion);
      const hp = (now * .7) % 1; sunHalo.scale.setScalar(1 + .12 * Math.sin(now * 2.4)); sunHalo.material.opacity = .9;
      sunHalo2.scale.setScalar(1 + hp * 1.1); sunHalo2.material.opacity = (1 - hp) * .7;
      ARC.forEach((h, i) => { const k = K.back(seg(t, 17.2 + i * .05, 17.55 + i * .05)), r = (h % 1 === 0 ? .13 : .075) * k * (Math.abs(h - hour) < .3 ? 0 : 1);
        sunDir(h, V1).multiplyScalar(SR); setBox(arcM, i, V1.x, V1.y + .6, V1.z, r, r, r); arcM.setColorAt(i, h <= hour ? cA : cG); });
      arcM.instanceMatrix.needsUpdate = true; arcM.instanceColor.needsUpdate = true;
      for (let i = 0; i < RAYN; i++) { const u = ((i + (now * 1.3) % 1) / RAYN), a = .1 + u * .82, r = .1 * ksun * Math.sin(PI * u) * day;
        setBox(rayM, i, lerp(SP.x, 0, a), lerp(SP.y, H + .4, a), lerp(SP.z, 0, a), r, r, r); }
      rayM.instanceMatrix.needsUpdate = true;

      /* overlay */
      txt(O.n1, String(built)); txt(O.n2, String(opens));
      sS(O.d1, 'background', built >= N ? C.done : built > 0 || t > T0 ? C.live : C.grey);
      sS(O.d2, 'background', opens >= 4 ? C.done : opens > 0 ? C.live : C.grey);
      const hr = clamp(hour, 0, 23.99), mm = Math.floor((hr * 60) / 5) * 5, hh2 = Math.floor(mm / 60), m2 = mm % 60;
      txt(O.ck, (hh2 < 10 ? '0' : '') + hh2 + ':' + (m2 < 10 ? '0' : '') + m2);
      const kck = seg(t, 17.2, 17.7); sS(O.clock, 'opacity', (.5 + .5 * kck).toFixed(3)); sS(O.sd, 'background', kck > 0 ? C.live : C.grey); sS(O.sd, 'transform', `scale(${(1 + .22 * kck * Math.sin(now * 3)).toFixed(3)})`); sS(O.sd, 'opacity', up > 0 ? '1' : '.35');
      const cost = .05 * seg(t, .5, 2.6) + .04 * ks + .56 * K.q2(seg(t, T0, T0 + N * SLOT + RISE)) + .02 * opens + .16 * kre;
      sS(O.fill, 'transform', `scaleX(${cost.toFixed(4)})`);
      sS(O.fill, 'background', t > T0 && t < 17 ? C.live : C.agent);
      let st = STATUS[0][1]; for (const s of STATUS) if (t >= s[0]) st = s[1];
      txt(O.status, st);
      const kov = K.ease(seg(t, .3, .9));
      sS(ov, 'opacity', kov.toFixed(3));

      renderer.render(scene, camera);
    }

    function resize(w, h) {
      camera.aspect = w / h; fit = Math.max(1, 1.5 / camera.aspect) * (w < 560 ? .9 : 1); drop = w < 560 ? .9 : 0; camera.updateProjectionMatrix(); layout(w); resized = true;
    }
    return { frame, resize };
  }
});
