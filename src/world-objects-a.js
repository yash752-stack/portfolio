/* STATION OBJECTS, set A: how, classroom, callai, voicekb, eyeside, finrag, focusguard.
   Each builder fills a THREE.Group with a small detailed diorama of that project and returns a per-frame function (now in seconds).
   Colour follows PALETTE.md: bodies are neutral (coal / slate / graphite, steel lines, pearl lit faces);
   gold = the thing being worked on right now; mint = verified or finished, only at the end of a beat.
   Every object runs one loop (work arrives -> gold while processed -> mint when verified -> rests -> repeats), eased, pure in `now`.
   No text, no letters. Repeated parts are InstancedMesh; the per-frame functions allocate nothing. */
(function () {
  'use strict';
  const PF = window.PF = window.PF || {}; const O = PF.worldObj = PF.worldObj || {};
  const sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2, floor = Math.floor, abs = Math.abs, sqrt = Math.sqrt, max = Math.max, min = Math.min, atan2 = Math.atan2, pow = Math.pow;
  const fr = x => x - floor(x);
  const seg = (t, a, b) => t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
  const sm = x => x * x * (3 - 2 * x);
  const io = x => x < .5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2;                 /* ease in-out cubic */
  const ob = x => { const k = x - 1; return 1 + 2.70158 * k * k * k + 1.70158 * k * k; }; /* ease out with a small overshoot */
  const win = (t, a, b, c, d) => sm(seg(t, a, b)) * (1 - sm(seg(t, c, d)));            /* soft in at a..b, soft out at c..d */
  const bump = (x, w) => { const d = abs(x) / w; return d >= 1 ? 0 : sm(1 - d); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const qb = (a, b, c, u) => { const k = 1 - u; return k * k * a + 2 * k * u * b + u * u * c; };
  const hash = n => fr(sin(n * 127.1 + 311.7) * 43758.5453);
  const angTo = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  /* the palette (PALETTE.md); T.C wins once world.js carries the new keys */
  const DEF = { IND: 0x3A4152, VIO: 0x8A93A6, PALE: 0xE8ECF4, DARK: 0x1A1D27, LIVE: 0xFFB84D, DONE: 0x3FE0A5, NIGHT: 0x08090D, GOLD_HI: 0xFFE2A8, COAL: 0x11131A, SEAM: 0x2A2F3D };

  let THREE = null, D = null, TX = null, camW = null, lv = null, camOk = false; const mats = {};
  function setup(T) { if (THREE) return; THREE = T.THREE; D = new THREE.Object3D(); D.rotation.order = 'YXZ'; TX = T.glowTex; camW = new THREE.Vector3(); lv = new THREE.Vector3(); }
  function cols(T) { const h = {}, n = T.C && T.C.COAL != null; for (const k in DEF) h[k] = n && T.C[k] != null ? T.C[k] : DEF[k];
    const C = THREE.Color; return { h, G: new C(h.IND), S: new C(h.VIO), P: new C(h.PALE), K: new C(h.DARK), C: new C(h.COAL), M: new C(h.SEAM), L: new C(h.LIVE), H: new C(h.GOLD_HI), D: new C(h.DONE), N: new C(h.NIGHT), Z: new C(0), t: new C(), u: new C() }; }

  /* ---------- materials ---------- */
  function std(c, met, rou, own) { const k = c + ':' + met + ':' + rou; if (!own && mats[k]) return mats[k];
    const m = new THREE.MeshStandardMaterial({ color: c, metalness: met == null ? .55 : met, roughness: rou == null ? .4 : rou }); if (!own) mats[k] = m; return m; }
  const iStd = (met, rou) => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: met == null ? .55 : met, roughness: rou == null ? .4 : rou });
  const emi = (c, ei) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: ei == null ? .6 : ei, metalness: .3, roughness: .35 });
  const lmat = (c, op, add) => { const tr = op < 1 || !!add; return new THREE.LineBasicMaterial({ color: c, transparent: tr, opacity: op, depthWrite: !tr, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); };
  const basic = (c, op, add) => { const tr = (op != null && op < 1) || !!add; return new THREE.MeshBasicMaterial({ color: c, transparent: tr, opacity: op == null ? 1 : op, depthWrite: !tr, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); };

  /* ---------- small helpers ---------- */
  function outline(mesh, c, op, add) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), lmat(c, op == null ? 1 : op, add)); mesh.add(l); return l; }
  function loopPts(parent, p, c, op, add) { const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(p), lmat(c, op, add)); parent.add(l); return l; }
  function circ(parent, r, y, c, op, n, add) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push(new THREE.Vector3(cos(a) * r, y, sin(a) * r)); } return loopPts(parent, p, c, op, add); }
  function circXY(parent, r, z, c, op, n, add, wob) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, rr = r + (wob ? wob(a) : 0); p.push(new THREE.Vector3(cos(a) * rr, sin(a) * rr, z)); } return loopPts(parent, p, c, op, add); }
  function rectXY(parent, w, hh, x, y, z, c, op, add) { return loopPts(parent, [new THREE.Vector3(x - w / 2, y - hh / 2, z), new THREE.Vector3(x + w / 2, y - hh / 2, z), new THREE.Vector3(x + w / 2, y + hh / 2, z), new THREE.Vector3(x - w / 2, y + hh / 2, z)], c, op, add); }
  function hexL(parent, r, y, c, op, add) { const p = []; for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; p.push(new THREE.Vector3(cos(a) * r, y, sin(a) * r)); } return loopPts(parent, p, c, op, add); }
  function segs(parent, arr, c, op, add) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const l = new THREE.LineSegments(geo, lmat(c, op, add)); parent.add(l); return l; }
  function inst(parent, geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; parent.add(m); return m; }
  function put(m, i, x, y, z, sx, sy, sz, rx, ry, rz) { D.position.set(x, y, z); D.rotation.set(rx || 0, ry || 0, rz || 0); D.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }
  function spr(parent, c, s, x, y, z, op) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX, color: c, transparent: true, opacity: op == null ? 1 : op, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.set(s, s, 1); sp.position.set(x, y, z); parent.add(sp); return sp; }
  function plinth(g, T, r, h, y, n, mat, ec, op) { const m = T.add(g, new THREE.CylinderGeometry(r, r * 1.06, h, n), mat, 0, y + h / 2, 0); if (n === 6) { hexL(g, r, y + h + .003, ec, op); hexL(g, r * .86, y + h + .003, ec, op * .3); } else { circ(g, r, y + h + .003, ec, op, n); circ(g, r * .86, y + h + .003, ec, op * .3, n); } return m; }
  function dline(parent, c, op) { const a = new Float32Array(6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); const l = new THREE.Line(geo, lmat(c, op, true)); l.frustumCulled = false; parent.add(l);
    return { l, set(x1, y1, z1, x2, y2, z2) { a[0] = x1; a[1] = y1; a[2] = z1; a[3] = x2; a[4] = y2; a[5] = z2; geo.attributes.position.needsUpdate = true; } }; }
  /* the same edge outline copied onto many placements [x, y, z, ry, rx] as one LineSegments */
  function edgesAt(parent, geo, places, c, op, add) {
    const e = new THREE.EdgesGeometry(geo, 25).attributes.position.array, out = new Float32Array(e.length * places.length), v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
    places.forEach((pl, k) => { p.set(pl[0], pl[1], pl[2]); eu.set(pl[4] || 0, pl[3] || 0, 0); q.setFromEuler(eu); m.compose(p, q, s);
      for (let i = 0; i < e.length; i += 3) { v.set(e[i], e[i + 1], e[i + 2]).applyMatrix4(m); const o = k * e.length + i; out[o] = v.x; out[o + 1] = v.y; out[o + 2] = v.z; } });
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(out, 3)); const l = new THREE.LineSegments(g2, lmat(c, op, add)); parent.add(l); return l; }
  /* moving edge outlines for n copies of one shape (yaw only), one draw call, colour per copy (additive: black = hidden) */
  function edgeBatch(parent, geo, n) {
    const tp = new THREE.EdgesGeometry(geo, 25).attributes.position.array, m = tp.length, pos = new Float32Array(m * n), col = new Float32Array(m * n), bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const l = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; parent.add(l);
    return { l, set(i, x, y, z, ry, c, k, s) { const cs = cos(ry), sn = sin(ry), o = i * m, sc = s == null ? 1 : s;
        for (let j = 0; j < m; j += 3) { const a = tp[j] * sc, b = tp[j + 1] * sc, d = tp[j + 2] * sc; pos[o + j] = x + a * cs + d * sn; pos[o + j + 1] = y + b; pos[o + j + 2] = z - a * sn + d * cs; col[o + j] = c.r * k; col[o + j + 1] = c.g * k; col[o + j + 2] = c.b * k; } },
      done() { bg.attributes.position.needsUpdate = true; bg.attributes.color.needsUpdate = true; } }; }
  function rrect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  const shapeLoop = (parent, shape, z, c, op, add) => loopPts(parent, shape.getPoints(4).map(p => new THREE.Vector3(p.x, p.y, z)), c, op, add);
  function pts(parent, n, size) { const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: TX, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); p.frustumCulled = false; parent.add(p); return { p, pos, col, geo }; }
  /* camera tracking: a mesh that is always drawn records the camera position; parts that must face the viewer turn to it */
  function track(mesh) { mesh.onBeforeRender = (r, s, cam) => { camW.setFromMatrixPosition(cam.matrixWorld); camOk = true; }; }
  function camYaw(g, x, z, fb) { if (!camOk) return fb; lv.copy(camW); g.worldToLocal(lv); const dx = lv.x - x, dz = lv.z - z; return dx * dx + dz * dz < 1e-6 ? fb : atan2(dx, dz); }
  const setC = (m, i, c, k) => { const t = m.userData.tc || (m.userData.tc = new THREE.Color()); t.copy(c).multiplyScalar(k); m.setColorAt(i, t); };

  /* ================= HOW: the planner core =================
     A glossy cube of 64 tiles is the plan. Its eight corner tiles break off and fly to eight worker pods (gold while worked),
     each pod verifies its piece (mint ring), the tiles fly home, and a mint wave runs over the cube. Then it rests. 12 s. */
  O.how = (g, T) => {
    setup(T); const K = cols(T), h = K.h, P = 12;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .38), mS = std(h.VIO, .85, .28);
    /* pedestal: two hex tiers, a projector puck, a chain of lights on the rim */
    const t1 = T.add(g, new THREE.CylinderGeometry(1.5, 1.6, .16, 6), mC, 0, .38, 0); outline(t1, h.VIO, .55); track(t1);
    const t2 = T.add(g, new THREE.CylinderGeometry(1.16, 1.24, .14, 6), mK, 0, .53, 0); outline(t2, h.VIO, .75);
    hexL(g, 1.04, .603, h.SEAM, 1);
    T.add(g, new THREE.CylinderGeometry(.62, .68, .14, 48), mC, 0, .67, 0);
    circ(g, .62, .743, h.PALE, .9, 64); circ(g, .5, .743, h.VIO, .5, 64); circ(g, .36, .743, h.VIO, .35, 48);
    const lensM = basic(h.SEAM), lens = T.add(g, new THREE.CircleGeometry(.26, 40), lensM, 0, .746, 0); lens.rotation.x = -PI / 2;
    const NL = 48, led = pts(g, NL, .12);
    for (let i = 0; i < NL; i++) { const e = floor(i / 8), u = (i % 8 + .5) / 8, a0 = e * PI / 3 + PI / 6, a1 = a0 + PI / 3, r = 1.38;
      led.pos[i * 3] = lerp(cos(a0) * r, cos(a1) * r, u); led.pos[i * 3 + 1] = .475; led.pos[i * 3 + 2] = lerp(sin(a0) * r, sin(a1) * r, u); }
    led.geo.attributes.position.needsUpdate = true;
    /* the hero cube: 4 x 4 x 4 glossy tiles with glass face plates */
    const CY = 2.62, S = .29, PIT = .325, HALF = 1.5 * PIT, cube = new THREE.Group(); cube.position.y = CY; g.add(cube);
    const cubeGeo = new THREE.BoxGeometry(S, S, S), plateGeo = new THREE.PlaneGeometry(.232, .232), ends = a => a === 0 || a === 3;
    const cells = [], cPl = [];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) { if (ends(a) && ends(b) && ends(c)) continue; cells.push([(a - 1.5) * PIT, (b - 1.5) * PIT, (c - 1.5) * PIT, a, b, c]); }
    const cl = inst(cube, cubeGeo, iStd(.6, .3), cells.length);
    cells.forEach((p, i) => { put(cl, i, p[0], p[1], p[2], 1); const r = hash(i * 3.7); cl.setColorAt(i, r < .45 ? K.K : r < .85 ? K.C : K.G); cPl.push([p[0], p[1], p[2], 0]); });
    edgesAt(cube, cubeGeo, cPl, h.VIO, .5, true);
    /* plates on every outward face of the non-corner tiles: 72 */
    const plX = [], plY = [], plZ = [], plRX = [], plRY = [], plH = [], plPh = [], plB = [], OFF = S / 2 + .004;
    const addPlate = (x, y, z, rx, ry) => { plX.push(x); plY.push(y); plZ.push(z); plRX.push(rx); plRY.push(ry); plH.push((y + HALF + .2) / (2 * HALF + .4)); const k = plX.length; plPh.push(hash(k * 1.9)); const r = hash(k * 5.3 + 1); plB.push(r < .64 ? new THREE.Color(h.SEAM).multiplyScalar(.8) : r < .9 ? new THREE.Color(h.IND) : new THREE.Color(h.VIO).multiplyScalar(.55)); };
    cells.forEach(p => { const [x, y, z, a, b, c] = p;
      if (a === 0) addPlate(x - OFF, y, z, 0, -PI / 2); if (a === 3) addPlate(x + OFF, y, z, 0, PI / 2);
      if (b === 0) addPlate(x, y - OFF, z, PI / 2, 0); if (b === 3) addPlate(x, y + OFF, z, -PI / 2, 0);
      if (c === 0) addPlate(x, y, z - OFF, 0, PI); if (c === 3) addPlate(x, y, z + OFF, 0, 0); });
    const NPl = plX.length, plates = inst(cube, plateGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), NPl);
    for (let i = 0; i < NPl; i++) { put(plates, i, plX[i], plY[i], plZ[i], 1, 1, 1, plRX[i], plRY[i], 0); plates.setColorAt(i, plB[i]); }
    /* the eight corner tiles fly; they live in g, with their own plates and edges */
    const NF = 8, fHX = [], fHY = [], fHZ = [];
    for (let i = 0; i < NF; i++) { fHX.push(i & 1 ? HALF : -HALF); fHY.push(i & 2 ? HALF : -HALF); fHZ.push(i & 4 ? HALF : -HALF); }
    const fBody = inst(g, cubeGeo, iStd(.6, .3), NF); for (let i = 0; i < NF; i++) fBody.setColorAt(i, K.K);
    const fPlate = inst(g, plateGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), NF * 6), fEdge = edgeBatch(g, cubeGeo, NF);
    const FR = [[0, 0], [0, PI / 2], [0, PI], [0, -PI / 2], [-PI / 2, 0], [PI / 2, 0]], FN = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
    /* a fine ring with ticks round the cube, and dust */
    const ringG = new THREE.Group(); ringG.position.y = CY; ringG.rotation.x = .12; g.add(ringG); circ(ringG, 1.2, 0, h.VIO, .45, 128, true);
    const ticks = inst(ringG, new THREE.BoxGeometry(.01, .01, .07), basic(h.PALE, .7, true), 64);
    for (let j = 0; j < 64; j++) { const a = j / 64 * TAU, L = j % 8 === 0 ? 1.8 : 1; put(ticks, j, sin(a) * 1.2, 0, cos(a) * 1.2, 1, 1, L, 0, a, 0); }
    const dg = new THREE.Group(); dg.position.y = CY; dg.rotation.set(.3, 0, .18); g.add(dg); const ND = 64, dd = pts(dg, ND, .06);
    for (let i = 0; i < ND; i++) { const a = i / ND * TAU, rr = 1.45 + .12 * hash(i + 3); dd.pos[i * 3] = cos(a) * rr; dd.pos[i * 3 + 1] = .05 * sin(a * 5); dd.pos[i * 3 + 2] = sin(a) * rr; const b = .2 + .45 * hash(i); dd.col[i * 3] = K.S.r * b; dd.col[i * 3 + 1] = K.S.g * b; dd.col[i * 3 + 2] = K.S.b * b; }
    dd.geo.attributes.position.needsUpdate = true; dd.geo.attributes.color.needsUpdate = true;
    const glow = spr(g, h.VIO, 3.6, 0, CY, 0, .2);
    const beamM = basic(h.VIO, .06, true); beamM.side = THREE.DoubleSide; T.add(g, new THREE.CylinderGeometry(.5, .26, 1.5, 40, 1, true), beamM, 0, 1.55, 0);
    /* eight worker pods on stems */
    const NW = 8, RW = 1.42, WY = 1.3, podGeo = new THREE.BoxGeometry(.42, .16, .36), wa = [], wx = [], wz = [];
    const pod = inst(g, podGeo, iStd(.6, .35), NW), podEdge = edgeBatch(g, podGeo, NW), strip = inst(g, new THREE.BoxGeometry(.28, .036, .012), new THREE.MeshBasicMaterial({ color: 0xffffff }), NW);
    const seat = inst(g, new THREE.BoxGeometry(.32, .012, .3), std(h.COAL, .4, .5), NW), stem = inst(g, new THREE.CylinderGeometry(.02, .02, 1, 8), mS, NW);
    const pulse = inst(g, new THREE.RingGeometry(.2, .225, 48).rotateX(-PI / 2), basic(0xffffff, 1, true), NW);
    const net = [];
    for (let i = 0; i < NW; i++) { const a = i / NW * TAU + PI / 8; wa.push(a); wx.push(sin(a) * RW); wz.push(cos(a) * RW); pod.setColorAt(i, K.K);
      put(stem, i, wx[i], (.46 + WY - .08) / 2, wz[i], 1, WY - .08 - .46, 1); net.push(0, CY - HALF - .2, 0, wx[i], WY + .1, wz[i]); }
    segs(g, net, h.VIO, .16, true);
    /* trails behind flying tiles */
    const trA = new Float32Array(NF * 6), trC = new Float32Array(NF * 6), trG = new THREE.BufferGeometry(); trG.setAttribute('position', new THREE.BufferAttribute(trA, 3)); trG.setAttribute('color', new THREE.BufferAttribute(trC, 3));
    const trail = new THREE.LineSegments(trG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); trail.frustumCulled = false; g.add(trail);
    /* timings */
    const ORD = [3, 0, 6, 2, 7, 1, 5, 4], Lt = [], At = [], Vt = [], Rt = [], Bt = [];
    for (let i = 0; i < NF; i++) { Lt.push(1.0 + ORD[i] * .1); At.push(Lt[i] + 1.15); Vt.push(3.5 + ORD[(i + 3) % 8] * .22); Rt.push(6.0 + ORD[(i + 5) % 8] * .09); Bt.push(Rt[i] + 1.15); }
    const fo = { x: 0, y: 0, z: 0, r: 0 }, fo2 = { x: 0, y: 0, z: 0, r: 0 };
    const yawAt = n => n * .1, bobAt = n => .035 * sin(n * .5);
    function fly(i, n, o) { const tc = n - floor(n / P) * P, yw = yawAt(n), cy = cos(yw), sy = sin(yw);
      const hx = fHX[i] * cy + fHZ[i] * sy, hz = -fHX[i] * sy + fHZ[i] * cy, hy = CY + fHY[i] + bobAt(n), dx = wx[i], dy = WY + .08 + S / 2 + .015, dz = wz[i];
      if (tc < Lt[i] || tc >= Bt[i]) { o.x = hx; o.y = hy; o.z = hz; o.r = yw; return 0; }
      if (tc < At[i]) { const u = io(seg(tc, Lt[i], At[i])); o.x = lerp(hx, dx, u); o.y = lerp(hy, dy, u) + .55 * sin(PI * u); o.z = lerp(hz, dz, u); o.r = yw + angTo(yw, wa[i]) * u; return 1; }
      if (tc < Rt[i]) { o.x = dx; o.y = dy + .012 * sin(n * 2 + i); o.z = dz; o.r = wa[i]; return 2; }
      const u = io(seg(tc, Rt[i], Bt[i])); o.x = lerp(dx, hx, u); o.y = lerp(dy, hy, u) + .45 * sin(PI * u); o.z = lerp(dz, hz, u); o.r = wa[i] + angTo(wa[i], yw) * u; return 3; }
    return now => {
      const tc = fr(now / P) * P, yw = yawAt(now);
      cube.rotation.y = yw; cube.position.y = CY + bobAt(now); ringG.rotation.y = -now * .05; dg.rotation.y = now * .07;
      const plan = win(tc, 0, .5, 1.6, 2.6), fin = win(tc, 7.5, 8.3, 10.6, 11.8);
      /* cube face plates: idle twinkle, a gold scan while planning, a mint wave from the top when everything is back */
      const front = 1.25 - 1.55 * io(seg(tc, .1, 1.5)), mfront = 1.25 - 1.6 * io(seg(tc, 7.5, 8.7)), mOn = (tc >= 7.5 ? 1 : 0) * (1 - sm(seg(tc, 10.6, 11.8)));
      for (let i = 0; i < NPl; i++) { const tw = pow(max(0, sin(now * .45 + plPh[i] * TAU)), 18) * .5, gs = tc < 1.6 ? bump(plH[i] - front, .2) : 0;
        const mm = sm(seg(plH[i] - mfront, 0, .25)) * mOn * (plPh[i] > .6 ? .9 : .14);
        K.t.copy(plB[i]).lerp(K.P, tw).lerp(K.L, gs).lerp(K.D, mm); plates.setColorAt(i, K.t); }
      plates.instanceColor.needsUpdate = true;
      /* flying corner tiles, pods, trails */
      for (let i = 0; i < NF; i++) {
        const st = fly(i, now, fo); fly(i, now - .14, fo2);
        const ga = sm(seg(tc, Lt[i] - .25, Lt[i] + .2)) * (1 - sm(seg(tc, Vt[i], Vt[i] + .45))), ma = sm(seg(tc, Vt[i], Vt[i] + .45)) * (1 - sm(seg(tc, 10.6, 11.8)));
        const work = ga * (st === 2 ? .78 + .22 * sin(now * 3 + i) : 1);
        put(fBody, i, fo.x, fo.y, fo.z, 1, 1, 1, 0, fo.r, 0);
        for (let f = 0; f < 6; f++) { const n = FN[f], cr = cos(fo.r), sr = sin(fo.r), lx = n[0] * OFF, lz = n[2] * OFF;
          put(fPlate, i * 6 + f, fo.x + lx * cr + lz * sr, fo.y + n[1] * OFF, fo.z - lx * sr + lz * cr, 1, 1, 1, FR[f][0], fo.r + FR[f][1], 0);
          K.t.copy(plB[(i * 6 + f) % NPl]).lerp(K.L, work).lerp(K.D, ma * .9); fPlate.setColorAt(i * 6 + f, K.t); }
        K.u.copy(K.S).multiplyScalar(.5).lerp(K.H, ga).lerp(K.D, ma); fEdge.set(i, fo.x, fo.y, fo.z, fo.r, K.u, 1);
        const moving = st === 1 || st === 3 ? 1 : 0, tcol = st === 3 ? K.D : K.L;
        trA[i * 6] = fo2.x; trA[i * 6 + 1] = fo2.y; trA[i * 6 + 2] = fo2.z; trA[i * 6 + 3] = fo.x; trA[i * 6 + 4] = fo.y; trA[i * 6 + 5] = fo.z;
        trC[i * 6] = trC[i * 6 + 1] = trC[i * 6 + 2] = 0; trC[i * 6 + 3] = tcol.r * moving; trC[i * 6 + 4] = tcol.g * moving; trC[i * 6 + 5] = tcol.b * moving;
        /* pod: dips when the tile lands, lifts as it leaves */
        const da = seg(tc, At[i], At[i] + .9), dr = seg(tc, Rt[i], Rt[i] + .7), dip = -.05 * sin(da * PI * 2) * (1 - da) * (1 - da) * (da > 0 && da < 1 ? 1 : 0) + .03 * sin(dr * PI) * (dr > 0 && dr < 1 ? 1 : 0);
        const py = WY + dip; put(pod, i, wx[i], py, wz[i], 1, 1, 1, 0, wa[i], 0); put(seat, i, wx[i], py + .084, wz[i], 1, 1, 1, 0, wa[i], 0);
        put(strip, i, wx[i] + sin(wa[i]) * .182, py, wz[i] + cos(wa[i]) * .182, 1, 1, 1, 0, wa[i], 0);
        const sg = ga * sm(seg(tc, At[i] - .3, At[i])) * (.75 + .25 * sin(now * 3 + i));
        K.t.copy(K.M).lerp(K.L, sg).lerp(K.D, ma); strip.setColorAt(i, K.t);
        K.u.copy(K.S).multiplyScalar(.6).lerp(K.H, sg * .7).lerp(K.D, ma * .8); podEdge.set(i, wx[i], py, wz[i], wa[i], K.u, 1);
        const w = seg(tc, Vt[i], Vt[i] + 1.1), pk = w > 0 && w < 1 ? pow(1 - w, 1.6) : 0; put(pulse, i, wx[i], py + .1, wz[i], 1 + 1.8 * io(w)); setC(pulse, i, K.D, pk);
      }
      fBody.instanceMatrix.needsUpdate = true; fPlate.instanceMatrix.needsUpdate = true; fPlate.instanceColor.needsUpdate = true; fEdge.done();
      trG.attributes.position.needsUpdate = true; trG.attributes.color.needsUpdate = true;
      pod.instanceMatrix.needsUpdate = true; seat.instanceMatrix.needsUpdate = true; strip.instanceMatrix.needsUpdate = true; strip.instanceColor.needsUpdate = true; podEdge.done();
      pulse.instanceMatrix.needsUpdate = true; pulse.instanceColor.needsUpdate = true;
      /* light: projector, beam, glow and the rim chain follow the state */
      K.t.copy(K.S).lerp(K.L, plan).lerp(K.D, fin); glow.material.color.copy(K.t); glow.material.opacity = .14 + .18 * plan + .14 * fin + .03 * sin(now * .8);
      beamM.color.copy(K.t); beamM.opacity = .05 + .07 * plan + .07 * fin;
      K.u.copy(K.M).lerp(K.L, plan).lerp(K.D, fin); lensM.color.copy(K.u);
      const busy = win(tc, 1, 1.6, 6.6, 7.4);
      for (let j = 0; j < NL; j++) { const k = fr(j / NL - now * .12), b = .15 + .85 * pow(k, 8);
        K.t.copy(K.S).multiplyScalar(.6).lerp(K.L, busy).lerp(K.D, fin); led.col[j * 3] = K.t.r * b; led.col[j * 3 + 1] = K.t.g * b; led.col[j * 3 + 2] = K.t.b * b; }
      led.geo.attributes.color.needsUpdate = true;
    };
  };

  /* ================= CLASSROOM: exam hall under CCTV =================
     Candidates write; one turns to a neighbour's paper; the camera locks on, a gold box and pose skeleton analyse him,
     the box turns mint when the flag is confirmed, holds, then clears. 10 s. */
  O.classroom = (G, T) => {
    setup(T); const K = cols(T), h = K.h, P = 10;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .4), mG = std(h.IND, .5, .42), mS = std(h.VIO, .85, .28), mP = std(h.PALE, .3, .35);
    const g = new THREE.Group(); g.scale.setScalar(1.22); G.add(g);
    const fl = T.box(g, 1.5, .12, 1.36, 0, .3, .05, mC); outline(fl, h.VIO, .65); track(fl);
    segs(g, [-.25, .362, -.6, -.25, .362, .72, .25, .362, -.6, .25, .362, .72, -.75, .362, -.2, .75, .362, -.2, -.75, .362, .2, .75, .362, .2], h.VIO, .14, true);
    /* free-standing board with writing lines and a clock */
    const BY = 1.2;   /* the board stands high on two posts so it never hides the room */
    [-.38, .38].forEach(x => T.add(g, new THREE.CylinderGeometry(.013, .016, BY - .19, 8), mS, x, (BY + .36) / 2 - .08, -.6));
    const board = T.box(g, .86, .3, .02, 0, BY, -.6, mK); outline(board, h.PALE, .9, true);
    [[.5, .08], [.36, .03], [.58, -.02], [.28, -.07]].forEach(([w, y]) => T.box(g, w, .012, .004, -.36 + w / 2, BY + y, -.588, basic(h.PALE, .45, true)));
    [[.5, .08], [.3, .02], [.4, -.05]].forEach(([w, y]) => T.box(g, w, .012, .004, .36 - w / 2, BY + y, -.612, basic(h.VIO, .45, true)));
    const clk = T.add(g, new THREE.CylinderGeometry(.055, .055, .02, 24), mP, .3, BY + .04, -.586); clk.rotation.x = PI / 2;
    const hand = new THREE.Group(); hand.position.set(.3, BY + .04, -.574); g.add(hand); T.box(hand, .008, .05, .004, 0, .022, 0, basic(h.COAL));
    /* 9 desks, chairs and seated candidates */
    const XS = [-.5, 0, .5], ZS = [-.2, .2, .6], N = 9, FI = 4;
    const deskG = new THREE.BoxGeometry(.36, .028, .2);
    const dTop = inst(g, deskG, mG, N), dSide = inst(g, new THREE.BoxGeometry(.022, .21, .17), mK, N * 2);
    const paper = inst(g, new THREE.BoxGeometry(.13, .005, .095), basic(h.PALE), N);
    const seatM = inst(g, new THREE.BoxGeometry(.2, .025, .17), mK, N), back = inst(g, new THREE.BoxGeometry(.2, .19, .025), mK, N), leg = inst(g, new THREE.CylinderGeometry(.012, .016, .11, 6), mS, N);
    const mB = std(h.VIO, .45, .4), torso = inst(g, new THREE.CylinderGeometry(.052, .072, .2, 10), mB, N), head = inst(g, new THREE.SphereGeometry(.052, 14, 10), mP, N), arm = inst(g, new THREE.BoxGeometry(.026, .026, .15), mB, N * 2);
    const deskPl = [], hx = [], hz = [];
    for (let i = 0; i < N; i++) { const x = XS[i % 3], zs = ZS[floor(i / 3)], dz = zs - .19, hide = i === FI ? .001 : 1;
      put(dTop, i, x, .56, dz, 1); put(dSide, i * 2, x - .16, .44, dz, 1); put(dSide, i * 2 + 1, x + .16, .44, dz, 1); deskPl.push([x, .56, dz, 0]);
      put(paper, i, x - .03 + .04 * hash(i), .577, dz + .01, 1, 1, 1, 0, .3 * (hash(i + 9) - .5), 0);
      put(seatM, i, x, .45, zs + .02, 1); put(back, i, x, .565, zs + .105, 1); put(leg, i, x, .385, zs + .02, 1);
      put(torso, i, x, .565, zs + .01, hide, hide, hide, -.18, 0, 0);
      hx.push(x); hz.push(zs - .025); put(head, i, x, .735, zs - .025, hide); }
    edgesAt(g, deskG, deskPl, h.PALE, .55, true);
    /* the flagged candidate: body, pose skeleton (bones + joints), gaze line, box, marker */
    const fx = XS[FI % 3], fz = ZS[floor(FI / 3)], fg = new THREE.Group(); fg.position.set(fx, .47, fz); g.add(fg);
    const up = new THREE.Group(); fg.add(up);
    const fTorM = new THREE.MeshStandardMaterial({ color: h.VIO, metalness: .45, roughness: .42, emissive: h.LIVE, emissiveIntensity: 0 });
    T.add(up, new THREE.CylinderGeometry(.052, .072, .2, 10), fTorM, 0, .095, .01).rotation.x = -.1;
    T.add(up, new THREE.SphereGeometry(.052, 14, 10), mP, 0, .265, -.02);
    const boneM = basic(h.LIVE, 0, true), upv = new THREE.Vector3(0, 1, 0), bv = new THREE.Vector3();
    const bone = (par, a, b, r) => { bv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = bv.length(); const m = T.add(par, new THREE.CylinderGeometry(r, r, L, 5), boneM, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(upv, bv.normalize()); };
    const zo = .05, J = [[0, .265, -.02], [0, .19, 0], [-.08, .175, 0], [.08, .175, 0], [-.11, .09, -.06], [.11, .09, -.06], [-.05, .1, -.15], [.05, .1, -.15], [-.045, 0, 0], [.045, 0, 0]].map(p => [p[0], p[1], p[2] + zo]);
    [[0, 1], [1, 2], [1, 3], [2, 4], [4, 6], [3, 5], [5, 7], [1, 8], [1, 9], [8, 9]].forEach(([a, b]) => bone(up, J[a], J[b], .007));
    const jM = basic(h.GOLD_HI, 0, true), jm = inst(up, new THREE.SphereGeometry(.017, 8, 6), jM, J.length); J.forEach((p, i) => put(jm, i, p[0], p[1], p[2], i === 0 ? 1.4 : 1));
    const LJ = [[-.045, 0, zo], [-.05, -.01, -.13 + zo], [-.05, -.12, -.14 + zo], [.045, 0, zo], [.05, -.01, -.13 + zo], [.05, -.12, -.14 + zo]];
    [[0, 1], [1, 2], [3, 4], [4, 5]].forEach(([a, b]) => bone(fg, LJ[a], LJ[b], .006));
    const gaze = dline(g, h.LIVE, 0); gaze.set(fx + .03, .74, fz - .02, XS[2] - .03, .58, ZS[1] - .19);
    const fBoxM = lmat(h.LIVE, 0, true), fBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.36, .56, .46)), fBoxM); fBox.position.set(fx, .63, fz - .07); g.add(fBox);
    const cornerA = [], bw = .18, bh = .28, bd = .23, cl = .06;   /* bright corner brackets on the box */
    [-1, 1].forEach(sx => [-1, 1].forEach(sy => [-1, 1].forEach(sz => { const x = sx * bw, y = sy * bh, z = sz * bd; cornerA.push(x, y, z, x - sx * cl, y, z, x, y, z, x, y - sy * cl, z, x, y, z, x, y, z - sz * cl); })));
    const brk = segs(fBox, cornerA, h.GOLD_HI, 0, true);
    const scanM = lmat(h.GOLD_HI, 0, true), scan = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.18, 0, -.23), new THREE.Vector3(.18, 0, -.23), new THREE.Vector3(.18, 0, .23), new THREE.Vector3(-.18, 0, .23)]), scanM); g.add(scan); scan.position.set(fx, .63, fz - .07);
    const markM = emi(h.DONE, .7); markM.transparent = true; const mark = T.add(g, new THREE.OctahedronGeometry(.07, 0), markM, fx, 1.1, fz - .07); outline(mark, h.PALE, .8, true);
    const markGlow = spr(g, h.DONE, .5, fx, 1.1, fz - .07, 0);
    /* bullet camera on a mast at the front corner, with its view cone */
    const mx = -.66, mz = -.56, MY = 1.62; T.add(g, new THREE.CylinderGeometry(.07, .09, .04, 16), mK, mx, .38, mz);
    T.add(g, new THREE.CylinderGeometry(.02, .024, MY - .38, 10), mS, mx, (MY + .38) / 2, mz); T.add(g, new THREE.SphereGeometry(.036, 14, 10), mK, mx, MY, mz);
    const cam = new THREE.Group(); cam.rotation.order = 'YXZ'; cam.position.set(mx, MY + .02, mz); g.add(cam);
    const hous = T.box(cam, .12, .11, .3, 0, -.02, .1, mP); outline(hous, h.VIO, .8);
    T.box(cam, .16, .016, .34, 0, .045, .11, mK); T.box(cam, .04, .06, .06, 0, -.01, -.06, mK);
    T.add(cam, new THREE.CylinderGeometry(.046, .048, .05, 20), mC, 0, -.02, .26).rotation.x = PI / 2;
    T.add(cam, new THREE.CircleGeometry(.033, 20), basic(h.NIGHT), 0, -.02, .287);
    circXY(cam, .04, .288, h.VIO, .7, 20, true);
    const rec = spr(cam, h.LIVE, .14, .045, .02, -.06, 1);
    const fz2 = 1.3, fw = .55, fh = .34, cone = [], ap = [0, -.02, .29], cs = [[-fw, -fh], [fw, -fh], [fw, fh], [-fw, fh]];
    cs.forEach((c, i) => { const n = cs[(i + 1) % 4]; cone.push(ap[0], ap[1], ap[2], c[0], c[1], fz2, c[0], c[1], fz2, n[0], n[1], fz2); });
    const coneL = segs(cam, cone, h.PALE, .3, true);
    const yaw0 = atan2(-mx + .05, -mz + .2), pitch0 = .72, yawT = atan2(fx - mx, fz - .07 - mz), pitchT = atan2(MY - .65, sqrt((fx - mx) * (fx - mx) + (fz - .07 - mz) * (fz - .07 - mz)));
    /* dome camera on the board */
    T.box(g, .04, .06, .04, -.25, BY + .18, -.6, mK); T.add(g, new THREE.CylinderGeometry(.075, .075, .02, 20), mP, -.25, BY + .22, -.6);
    T.add(g, new THREE.SphereGeometry(.068, 18, 8, 0, TAU, 0, PI / 2), std(h.DARK, .7, .2), -.25, BY + .23, -.6);
    return now => {
      const tc = fr(now / P) * P;
      const lock = win(tc, 1.9, 2.6, 6.6, 7.6), peak = win(tc, 1.4, 2.3, 5.4, 6.3), anal = win(tc, 2.4, 2.9, 5.6, 6.4), ok = sm(seg(tc, 4.8, 5.3)), boxO = win(tc, 2.4, 2.9, 7.8, 8.6);
      cam.rotation.set(lerp(pitch0 + .05 * sin(now * .6), pitchT, io(lock)), lerp(yaw0 + .38 * sin(now * .35), yawT, io(lock)), 0);
      rec.material.opacity = .25 + .75 * pow(.5 + .5 * sin(now * 3.2), 3);
      K.t.copy(K.P).lerp(K.L, lock * (1 - ok)).lerp(K.D, lock * ok); coneL.material.color.copy(K.t); coneL.material.opacity = .22 + .25 * lock;
      hand.rotation.z = -now * .3;
      /* writing: heads bob, arms move a little */
      for (let i = 0; i < N; i++) { if (i === FI) { put(arm, i * 2, 0, -9, 0, .001); put(arm, i * 2 + 1, 0, -9, 0, .001); continue; }
        const x = hx[i], zs = ZS[floor(i / 3)], w = .5 + .5 * sin(now * 1.6 + i * 1.3);
        put(head, i, x, .735 + .006 * sin(now * 1.1 + i * 1.7), hz[i] - .008 * w, 1);
        put(arm, i * 2, x - .058, .59, zs - .08, 1, 1, 1, -.5, 0, 0); put(arm, i * 2 + 1, x + .058 + .012 * w, .59, zs - .08 - .01 * w, 1, 1, 1, -.5 - .08 * w, 0, 0); }
      head.instanceMatrix.needsUpdate = true; arm.instanceMatrix.needsUpdate = true;
      const pk = io(peak); up.rotation.set(-.08 * pk, -.55 * pk, -.3 * pk);
      fTorM.emissiveIntensity = .35 * anal * (1 - ok);
      boneM.opacity = .95 * anal; jM.opacity = anal;
      gaze.l.material.opacity = peak * (1 - ok) * (.5 + .3 * sin(now * 4));
      K.t.copy(K.L).lerp(K.D, ok); fBoxM.color.copy(K.t); fBoxM.opacity = .95 * boxO; brk.material.color.copy(ok > .5 ? K.D : K.H); brk.material.opacity = boxO;
      const sp = seg(tc, 2.9, 4.7), pass = fr(sp * 3); scanM.opacity = sp > 0 && sp < 1 ? sin(PI * pass) * .9 : 0; scan.position.y = .91 - .56 * io(pass);
      const mp = seg(tc, 4.9, 5.5), ms = max(.001, ob(mp) * (1 - sm(seg(tc, 7.8, 8.6))));
      mark.scale.setScalar(ms); mark.rotation.y = now * .9; mark.position.y = 1.1 + .025 * sin(now * 1.8); markGlow.position.y = mark.position.y; markGlow.material.opacity = .7 * min(1, ms);
    };
  };

  /* ================= CALLAI: headset, live waveform, transcript slabs into a scored card =================
     The call plays round the waveform (gold head); each sentence flies off the mic as a gold slab and lands on the tray;
     the card's gauge fills gold as they land, turns mint when the score is final, rests, then clears. 10 s. */
  O.callai = (g, T) => {
    setup(T); const K = cols(T), h = K.h, P = 10;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .38), mG = std(h.IND, .55, .38), mS = std(h.VIO, .85, .28), mP = std(h.PALE, .3, .35);
    const base = plinth(g, T, 1.02, .1, .3, 48, mC, h.PALE, .85); track(base);
    /* round waveform of 56 bars */
    const NB = 56, RB = .91, barG = new THREE.BoxGeometry(.036, 1, .07), bars = inst(g, barG, iStd(.4, .4), NB);
    /* headset on a stand */
    const sx = -.34, sz = -.06;
    T.add(g, new THREE.CylinderGeometry(.16, .2, .04, 28), mK, sx, .42, sz); circ(g, .16, .443, h.VIO, .7, 28).position.set(sx, 0, sz);
    T.add(g, new THREE.CylinderGeometry(.02, .024, 1.54, 10), mS, sx, 1.21, sz); T.box(g, .16, .03, .06, sx, 1.985, sz, mK);
    const hs = new THREE.Group(); hs.position.set(sx, 1.635, sz); g.add(hs);
    const band = T.add(hs, new THREE.TorusGeometry(.34, .032, 10, 48, PI), std(h.VIO, .6, .3), 0, 0, 0);
    T.add(hs, new THREE.TorusGeometry(.312, .012, 6, 36, PI * .62), mP, 0, 0, 0).rotation.z = PI * .19;
    [-1, 1].forEach(s => { T.box(hs, .04, .13, .05, s * .34, -.05, 0, mS);
      const cup = T.add(hs, new THREE.CylinderGeometry(.118, .118, .075, 28), mK, s * .37, -.17, 0); cup.rotation.z = PI / 2;
      const rimR = T.add(hs, new THREE.TorusGeometry(.118, .009, 6, 36), basic(h.PALE), s * .408, -.17, 0); rimR.rotation.y = PI / 2;
      const cush = T.add(hs, new THREE.TorusGeometry(.085, .03, 8, 24), mC, s * .315, -.17, 0); cush.rotation.y = PI / 2;
      const cap = T.add(hs, new THREE.CylinderGeometry(.07, .07, .02, 24), mG, s * .412, -.17, 0); cap.rotation.z = PI / 2;
      const capR = T.add(hs, new THREE.TorusGeometry(.05, .004, 4, 28), basic(h.VIO, .8, true), s * .424, -.17, 0); capR.rotation.y = PI / 2; });
    const boom = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.42, -.2, .04), new THREE.Vector3(-.4, -.42, .3), new THREE.Vector3(-.1, -.34, .32));
    T.add(hs, new THREE.TubeGeometry(boom, 20, .012, 6), mS, 0, 0, 0);
    const micM = emi(h.LIVE, .5); T.add(hs, new THREE.SphereGeometry(.038, 14, 10), micM, -.1, -.34, .32).scale.set(1.3, 1, 1);
    const micGlow = spr(hs, h.LIVE, .32, -.1, -.34, .32, .7);
    const MX = sx - .1, MY = 1.635 - .34, MZ = sz + .32;
    /* tray and transcript slabs */
    const tx = .52, tz = .06; const tray = T.box(g, .58, .03, .38, tx, .425, tz, mK); outline(tray, h.VIO, .7, true);
    const NS = 5, slabG = new THREE.BoxGeometry(.5, .032, .3), slab = inst(g, slabG, mG, NS), lines = inst(g, new THREE.BoxGeometry(1, .006, .03), new THREE.MeshBasicMaterial({ color: 0xffffff }), NS * 3), slabE = edgeBatch(g, slabG, NS);
    const LW = [.34, .26, .38], LT = [], LL = [];
    for (let i = 0; i < NS; i++) { LT.push(.5 + i * .95); LL.push(LT[i] + .85); }
    /* the score card on a post; it turns to face the viewer */
    const CX = tx, CZ = tz - .15, CY = 1.55; T.add(g, new THREE.CylinderGeometry(.012, .012, .9, 8), mS, CX, .9, CZ);
    const card = new THREE.Group(); card.position.set(CX, CY, CZ); g.add(card);
    const cb = T.box(card, .64, .78, .03, 0, 0, 0, mK); const cardEdge = outline(cb, h.PALE, .9, true);
    const NK = 20, FW = [.82, .6, .9], faces = [1, -1].map(sg => {
      const f = new THREE.Group(); f.rotation.y = sg > 0 ? 0 : PI; card.add(f);
      const gk = inst(f, new THREE.BoxGeometry(.016, .05, .01), new THREE.MeshBasicMaterial({ color: 0xffffff }), NK);
      for (let k = 0; k < NK; k++) { const a = 1.25 * PI - k / (NK - 1) * 1.5 * PI; put(gk, k, -.13 + cos(a) * .14, .19 + sin(a) * .14, .02, 1, 1, 1, 0, 0, a - PI / 2); gk.setColorAt(k, K.M); }
      circXY(f, .1, .02, h.VIO, .35, 40, true);
      const gDotM = basic(h.PALE), gDot = T.add(f, new THREE.CircleGeometry(.032, 20), gDotM, -.13, .19, .022);
      const chipM = basic(h.SEAM); T.box(f, .16, .06, .012, .17, .26, .02, chipM); T.box(f, .11, .03, .012, .14, .17, .02, basic(h.VIO, .6)); T.box(f, .07, .03, .012, .12, .11, .02, basic(h.IND));
      const fill = [];
      for (let k = 0; k < 3; k++) { T.box(f, .48, .03, .008, 0, -.07 - k * .09, .018, basic(h.SEAM)); fill.push(T.box(f, 1, .03, .012, 0, -.07 - k * .09, .021, basic(0xffffff))); }
      rectXY(f, .56, .3, 0, -.16, .02, h.VIO, .25, true);
      return { gk, gDot, gDotM, chipM, fill }; });
    return now => {
      const tc = fr(now / P) * P, ha = tc / P * TAU;
      const gone = sm(seg(tc, 8.8, 9.6)), ok = sm(seg(tc, 6.0, 6.6)) * (1 - gone), talk = 1 - sm(seg(tc, 5.4, 6)) + sm(seg(tc, 9.6, 10));
      for (let j = 0; j < NB; j++) { const a = j / NB * TAU, d = fr((ha - a) / TAU), near = max(0, 1 - min(d, 1 - d) * 5);
        const hgt = .05 + .36 * (.3 + .7 * abs(sin(j * 2.39 + now * 2.6)) * abs(sin(j * .7 - now * 1.1))) * (.25 + .75 * near);
        put(bars, j, sin(a) * RB, .4 + hgt / 2, cos(a) * RB, 1, hgt, 1, 0, a, 0);
        const head = bump(d < .5 ? d : d - 1, .05) * talk, said = (d < .5 ? 1 - d * 2 : 0) * (.35 + .65 * talk);
        K.t.copy(K.G).lerp(K.P, said * .8).lerp(K.L, head); bars.setColorAt(j, K.t); }
      bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
      micM.emissiveIntensity = .25 + .5 * talk; micGlow.material.opacity = (.25 + .4 * abs(sin(now * 4.2))) * talk;
      let landed = 0;
      for (let i = 0; i < NS; i++) { const t0 = LT[i], u = seg(tc, t0, LL[i]), ty = .456 + i * .042;
        let x, y, z, s = 1, fly = 0, ry = 0;
        if (tc < t0) { s = .001; x = MX; y = MY; z = MZ; }
        else if (u < 1) { const e = io(u); x = qb(MX, .15, tx, e); y = qb(MY, 2.05, ty, e); z = qb(MZ, .3, tz, e); s = .35 + .65 * sm(min(1, u * 3)); fly = 1; ry = (1 - e) * .9; }
        else { const b = seg(tc, LL[i], LL[i] + .5); x = tx; y = ty + .03 * sin(PI * b) * (1 - b); z = tz; s = max(.001, 1 - gone); landed += sm(seg(tc, LL[i], LL[i] + .4)); }
        put(slab, i, x, y, z, s, s, s, 0, ry, 0);
        const lc = fly ? K.L : K.t.copy(K.L).lerp(K.P, sm(seg(tc, LL[i], LL[i] + .6)));
        for (let k = 0; k < 3; k++) { const ox = -(.38 - LW[k]) / 2 * s, oz = (k - 1) * .075 * s; put(lines, i * 3 + k, x + ox * cos(ry) + oz * sin(ry), y + .019 * s, z - ox * sin(ry) + oz * cos(ry), LW[k] * s, s, s, 0, ry, 0); lines.setColorAt(i * 3 + k, lc); }
        K.u.copy(K.S).multiplyScalar(.5).lerp(K.H, fly); slabE.set(i, x, y, z, ry, K.u, s > .01 ? 1 : 0, s); }
      slab.instanceMatrix.needsUpdate = true; lines.instanceMatrix.needsUpdate = true; lines.instanceColor.needsUpdate = true; slabE.done();
      const score = landed * 3.6 * (1 - gone);
      for (let q = 0; q < 2; q++) { const F = faces[q];
        for (let k = 0; k < NK; k++) { const lit = max(0, min(1, score - k)), mk = sm(seg(tc, 6 + k * .03, 6.35 + k * .03)) * (1 - gone);
          K.t.copy(K.M).lerp(K.L, lit).lerp(K.D, lit * mk); F.gk.setColorAt(k, K.t); }
        F.gk.instanceColor.needsUpdate = true;
        for (let k = 0; k < 3; k++) { const w = max(.001, .48 * FW[k] * io(seg(tc, 1.4 + k * 1.2, 3.2 + k * 1.2)) * (1 - gone)); F.fill[k].scale.x = w; F.fill[k].position.x = -.24 + w / 2; K.t.copy(K.L).lerp(K.D, ok); F.fill[k].material.color.copy(K.t); }
        K.t.copy(K.M).lerp(K.D, ok); F.chipM.color.copy(K.t); F.gDot.scale.setScalar(1 + .25 * ok * (.5 + .5 * sin(now * 3))); }
      K.t.copy(K.P).lerp(K.D, ok); cardEdge.material.color.copy(K.t); cardEdge.material.opacity = .75 + .25 * ok;
      card.rotation.y = camYaw(g, CX, CZ, 0) + .14 * sin(now * .3);
      card.position.y = CY + .02 * sin(now * .7);
    };
  };

  /* ================= VOICEKB: two judges, one knowledge base, a lock when they agree =================
     Two judges of different make float above a rack of knowledge drawers on opposite sides and at different heights.
     Their gold beams search drawer to drawer, converge on the same drawer, turn mint; the drawer slides out, a lock closes,
     the speaker answers in mint rings, then all settles. 10 s. */
  O.voicekb = (g, T) => {
    setup(T); const K = cols(T), h = K.h, P = 10;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .38), mG = std(h.IND, .55, .38), mS = std(h.VIO, .85, .28), mP = std(h.PALE, .3, .35);
    const base = plinth(g, T, 1.08, .1, .3, 6, mC, h.PALE, .8); track(base);
    /* rack */
    const RX = .36, RZ = .25, NR = 10, RY = i => .55 + i * .116, TOPY = RY(NR - 1) + .1;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => T.box(g, .035, TOPY - .43, .035, a * RX, (TOPY + .43) / 2, b * RZ, mS));
    const top = T.box(g, .82, .05, .6, 0, TOPY + .02, 0, mK); outline(top, h.PALE, .85, true); const bot = T.box(g, .82, .06, .6, 0, .43, 0, mK); outline(bot, h.VIO, .8);
    const drG = new THREE.BoxGeometry(.68, .092, .46);
    const dr = inst(g, drG, iStd(.6, .32), NR), hd = inst(g, new THREE.BoxGeometry(.16, .022, .02), new THREE.MeshBasicMaterial({ color: 0xffffff }), NR * 2), tag = inst(g, new THREE.BoxGeometry(.05, .04, .01), new THREE.MeshBasicMaterial({ color: 0xffffff }), NR * 2);
    const drE = edgeBatch(g, drG, NR);
    const place = (i, sl) => { put(dr, i, 0, RY(i), sl, 1); for (let f = 0; f < 2; f++) { const s = f ? -1 : 1; put(hd, i * 2 + f, .1 * s, RY(i), s * .24 + sl, 1); put(tag, i * 2 + f, -.24 * s, RY(i), s * .236 + sl, 1); } };
    for (let i = 0; i < NR; i++) dr.setColorAt(i, i % 2 ? K.K : K.C);
    /* speaker on top and its answer rings */
    T.add(g, new THREE.CylinderGeometry(.2, .22, .06, 32), mK, 0, TOPY + .075, 0); [.06, .11, .16].forEach(r => circ(g, r, TOPY + .107, h.PALE, .55, 32, true));
    const waves = [0, 1, 2].map(() => { const w = T.add(g, new THREE.TorusGeometry(.22, .008, 4, 56), basic(h.DONE, 0, true), 0, TOPY + .11, 0); w.rotation.x = PI / 2; return w; });
    /* judges: an icosahedron mind and a boxy mind; opposite sides, different heights so neither hides the other */
    const JA = [-.36, 2.42, .82], JB = [.36, 1.92, -.82];
    const jA = new THREE.Group(), jB = new THREE.Group(); jA.rotation.order = jB.rotation.order = 'YXZ'; jA.position.set(JA[0], JA[1], JA[2]); jB.position.set(JB[0], JB[1], JB[2]); g.add(jA, jB);
    const hA = T.add(jA, new THREE.IcosahedronGeometry(.2, 0), mG, 0, 0, 0); outline(hA, h.PALE, .85, true);
    const bandA = T.add(jA, new THREE.TorusGeometry(.235, .012, 6, 40), mS, 0, 0, 0); bandA.rotation.x = PI / 2;
    const hB = T.box(jB, .32, .27, .27, 0, 0, 0, mG); outline(hB, h.PALE, .85, true); T.box(jB, .26, .2, .01, 0, 0, .14, basic(h.COAL));
    [-1, 1].forEach(s => T.box(jB, .03, .12, .12, s * .175, 0, 0, mK)); T.add(jB, new THREE.CylinderGeometry(.008, .008, .14, 6), mS, 0, .2, 0); const antTip = spr(jB, h.VIO, .16, 0, .28, 0, .7);
    const eyeM = [0, 1].map(() => basic(h.VIO));
    [jA, jB].forEach((j, k) => { const zz = k ? .15 : .19; const r = T.add(j, new THREE.TorusGeometry(.075, .013, 8, 28), mP, 0, 0, zz); T.add(j, new THREE.CircleGeometry(.062, 24), eyeM[k], 0, 0, zz + .004); spr(j, h.PALE, .1, .02, .02, zz + .02, .45); });
    [JA, JB].forEach(J => { circ(g, .2, J[1] - .3, h.VIO, .45, 40, true).position.set(J[0], 0, J[2]); });
    const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    const beams = [0, 1].map(() => { const m = T.add(g, new THREE.CylinderGeometry(.012, .012, 1, 6), basic(h.LIVE, .9, true), 0, 0, 0); m.frustumCulled = false; return m; });
    const ends = [spr(g, h.LIVE, .24, 0, 0, 0, 1), spr(g, h.LIVE, .24, 0, 0, 0, 1)];
    /* lock */
    const lock = new THREE.Group(); g.add(lock);
    const lockM = emi(h.DONE, .45); const lb = T.box(lock, .15, .12, .06, 0, 0, 0, lockM); outline(lb, h.PALE, .7, true); T.box(lock, .022, .045, .01, 0, -.005, .032, basic(h.NIGHT));
    const shk = new THREE.Group(); lock.add(shk); T.add(shk, new THREE.TorusGeometry(.047, .013, 8, 20, PI), mP, 0, 0, 0);
    const lockGlow = spr(lock, h.DONE, .55, 0, 0, .02, .5);
    const idx = new Float32Array(2);
    const seqv = (k, s) => floor(hash(k * 1.37 + s * 9.1) * NR);
    const ptr = (t, cyc, s) => { const st = (t - .6) / .62, k0 = floor(st), u = io(min(1, fr(st) * 1.6)); return lerp(seqv(k0 + cyc * 17, s), seqv(k0 + 1 + cyc * 17, s), u); };
    const aim = (j, x, y, z) => { const dx = x - j.position.x, dy = y - j.position.y, dz = z - j.position.z; j.rotation.y = atan2(dx, dz); j.rotation.x = -atan2(dy, sqrt(dx * dx + dz * dz)); };
    const jj = [jA, jB];
    return now => {
      const cyc = floor(now / P), t = now - cyc * P, r = 1 + floor(hash(cyc * 3.1 + .7) * (NR - 2));
      const search = win(t, .4, .9, 8.4, 9.2), conv = io(seg(t, 4.2, 5.0)), agree = sm(seg(t, 4.9, 5.4)) * (1 - sm(seg(t, 8.4, 9.2)));
      for (let s = 0; s < 2; s++) idx[s] = t < 4.2 ? ptr(max(.6, t), cyc, s) : lerp(ptr(4.2, cyc, s), r, conv);
      const slide = .2 * ob(seg(t, 5.2, 5.8)) * (1 - io(seg(t, 8.2, 8.9)));
      for (let i = 0; i < NR; i++) { const pt = max(0, 1 - abs(idx[0] - i) * 1.6) + max(0, 1 - abs(idx[1] - i) * 1.6), pg = min(1, pt) * search * (1 - agree), ch = i === r ? agree : 0;
        place(i, i === r ? slide : 0);
        K.t.copy(K.S).multiplyScalar(.45).lerp(K.L, pg).lerp(K.D, ch); hd.setColorAt(i * 2, K.t); hd.setColorAt(i * 2 + 1, K.t);
        K.u.copy(i % 3 ? K.M : K.G).lerp(K.L, pg * .8).lerp(K.D, ch); tag.setColorAt(i * 2, K.u); tag.setColorAt(i * 2 + 1, K.u);
        K.u.copy(K.S).multiplyScalar(.4).lerp(K.D, ch); drE.set(i, 0, RY(i), i === r ? slide : 0, 0, K.u, 1); }
      dr.instanceMatrix.needsUpdate = true; hd.instanceMatrix.needsUpdate = true; tag.instanceMatrix.needsUpdate = true; hd.instanceColor.needsUpdate = true; tag.instanceColor.needsUpdate = true; drE.done();
      jA.position.y = JA[1] + .03 * sin(now * .9); jB.position.y = JB[1] + .03 * sin(now * .8 + 1.7);
      K.t.copy(K.L).lerp(K.D, agree);
      for (let s = 0; s < 2; s++) { const j = jj[s], sideZ = s ? -1 : 1, y = RY(0) + idx[s] * .116, z = sideZ * .25 + (s === 0 ? slide * agree : 0), x = (s ? .1 : -.1) * (1 - conv);
        const idleY = RY(4) + .25 * sin(now * .4 + s * 2), ty = lerp(idleY, y, search), tz = lerp(sideZ * .5, z, search);
        aim(j, x, ty, tz); const b = beams[s]; dir.set(x - j.position.x, y - j.position.y, z - j.position.z); const L = dir.length();
        b.position.set((x + j.position.x) / 2, (y + j.position.y) / 2, (z + j.position.z) / 2); b.scale.set(1, L, 1); b.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / L));
        b.material.color.copy(K.t); b.material.opacity = .85 * search * (.8 + .2 * sin(now * 7 + s)); b.visible = search > .01;
        ends[s].position.set(x, y, z + sideZ * .04); ends[s].material.color.copy(K.t); ends[s].material.opacity = search;
        K.u.copy(K.S).lerp(K.t, search); eyeM[s].color.copy(K.u); }
      bandA.rotation.z = now * .4; antTip.material.color.copy(K.u); antTip.material.opacity = .4 + .4 * search;
      const ls = ob(seg(t, 5.3, 5.8)) * (1 - io(seg(t, 8.2, 8.8)));
      lock.scale.setScalar(max(.001, ls)); lock.position.set(0, RY(r), .3 + slide); shk.position.y = .06 + .045 * (1 - io(seg(t, 5.8, 6.2))); lockGlow.material.opacity = (.3 + .15 * sin(now * 2)) * ls;
      for (let k = 0; k < 3; k++) { const w = fr((t - 6.2) * .55 + k / 3), on = win(t, 6.1, 6.4, 8.2, 8.8); waves[k].scale.setScalar(1 + 2.2 * w); waves[k].position.y = TOPY + .11 + w * .2; waves[k].material.opacity = on * (1 - w) * .8; }
    };
  };

  /* ================= EYESIDE: iris scanner and a left / right gate =================
     The scanner turns to the viewer; a gold line scans the iris, a gold ring fits the iris edge, both model lamps agree (mint),
     a mint token drops into the left or right bin (unsure cases: a gold token into the middle tray). 10 s. */
  O.eyeside = (g, T) => {
    setup(T); const K = cols(T), h = K.h, P = 10;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .38), mG = std(h.IND, .55, .4), mS = std(h.VIO, .85, .28), mP = std(h.PALE, .3, .35);
    const base = plinth(g, T, 1.0, .1, .3, 6, mC, h.PALE, .8); track(base);
    T.add(g, new THREE.CylinderGeometry(.06, .09, .62, 14), mS, 0, .71, 0); T.box(g, .34, .08, .18, 0, 1.03, 0, mK);
    const HY = 1.55, head = new THREE.Group(); head.position.y = HY; g.add(head);
    const hous = T.add(head, new THREE.ExtrudeGeometry(rrect(.96, .96, .12), { depth: .2, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -.1), mK, 0, 0, 0);
    shapeLoop(head, rrect(.99, .99, .13), .118, h.PALE, .7, true); shapeLoop(head, rrect(.99, .99, .13), -.118, h.PALE, .7, true);
    /* model lamps on top: two models must agree */
    T.box(head, .4, .05, .12, 0, .515, 0, mC);
    const modM = [0, 1].map(() => emi(h.VIO, .15)); [-.12, .12].forEach((x, i) => { T.add(head, new THREE.SphereGeometry(.042, 14, 10), modM[i], x, .56, 0); });
    const irisSet = [];
    function iris(face) {
      const p = new THREE.Group(); p.position.z = .12 * face; p.rotation.y = face > 0 ? 0 : PI; head.add(p);
      T.add(p, new THREE.TorusGeometry(.42, .035, 10, 64), mP, 0, 0, 0); T.add(p, new THREE.TorusGeometry(.375, .012, 6, 64), mC, 0, 0, .005);
      T.add(p, new THREE.CircleGeometry(.375, 64), basic(h.COAL), 0, 0, .002);
      T.add(p, new THREE.CircleGeometry(.33, 64), basic(h.DARK), 0, 0, .004);
      const NFb = 132, fa = [], fc = [];
      for (let i = 0; i < NFb; i++) { const a = i / NFb * TAU + .02 * sin(i * 7.3), tw = .18 * sin(i * 1.9), r0 = .108 + .01 * hash(i), r1 = .2 + .12 * hash(i + 3), b = .3 + .6 * hash(i + 11), c = hash(i + 5) > .55 ? K.P : K.S;
        fa.push(cos(a) * r0, sin(a) * r0, .006, cos(a + tw) * r1, sin(a + tw) * r1, .006); fc.push(c.r * b, c.g * b, c.b * b, c.r * b * .35, c.g * b * .35, c.b * b * .35); }
      for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, r0 = .2 + .03 * hash(i + 40), r1 = .31 + .02 * hash(i + 41), b = .2 + .3 * hash(i + 42);
        fa.push(cos(a) * r0, sin(a) * r0, .006, cos(a + .05) * r1, sin(a + .05) * r1, .006); fc.push(K.S.r * b, K.S.g * b, K.S.b * b, K.G.r * b, K.G.g * b, K.G.b * b); }
      const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fa, 3)); fgeo.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
      p.add(new THREE.LineSegments(fgeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
      circXY(p, .19, .008, h.PALE, .6, 96, true, a => .013 * sin(a * 14) + .006 * sin(a * 5));
      const cr = inst(p, new THREE.CircleGeometry(.016, 8), basic(h.NIGHT), 14);
      for (let i = 0; i < 14; i++) { const a = hash(i + 70) * TAU, r = .22 + .08 * hash(i + 71); put(cr, i, cos(a) * r, sin(a) * r, .007, 1.7, 1, 1, 0, 0, a); }
      T.add(p, new THREE.TorusGeometry(.33, .01, 6, 64), mC, 0, 0, .007);
      const pup = T.add(p, new THREE.CircleGeometry(.1, 48), basic(h.NIGHT), 0, 0, .01);
      spr(p, h.PALE, .1, .06, .07, .02, .85);
      const scanM = basic(h.LIVE, 0, true), scanL = T.add(p, new THREE.PlaneGeometry(1, .012), scanM, 0, 0, .014);
      const segR = circXY(p, .34, .016, h.LIVE, 0, 72, true);
      const ticks = inst(p, new THREE.BoxGeometry(.008, .03, .004), basic(h.VIO, .8, true), 36);
      for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; put(ticks, i, cos(a) * .47, sin(a) * .47, .03, 1, i % 9 === 0 ? 1.8 : 1, 1, 0, 0, a - PI / 2); }
      irisSet.push({ pup, scanL, scanM, segR, ticks });
    }
    iris(1); iris(-1);
    /* gate: two bins with lamps, chevrons on the base, a middle tray for unsure cases */
    const BX = .66, BZ = .34, chips = inst(g, new THREE.BoxGeometry(.2, .022, .15), iStd(.4, .4), 16);
    const lamps = [-1, 1].map(s => { const x = s * BX;
      const fl = T.box(g, .3, .02, .26, x, .42, BZ, mK); outline(fl, h.VIO, .8);
      [[.3, .13, .015, 0, -.125], [.3, .13, .015, 0, .125], [.015, .13, .26, -.145, 0], [.015, .13, .26, .145, 0]].forEach(([w, hh, d, ox, oz]) => { const wall = T.box(g, w, hh, d, x + ox, .495, BZ + oz, mG); outline(wall, h.VIO, .35, true); });
      T.add(g, new THREE.CylinderGeometry(.014, .014, .34, 8), mS, x + s * .12, .6, BZ - .2);
      const dM = emi(h.DARK, 0), d = T.add(g, new THREE.SphereGeometry(.06, 16, 8, 0, TAU, 0, PI / 2), dM, x + s * .12, .77, BZ - .2);
      const gl = spr(g, h.DONE, .45, x + s * .12, .8, BZ - .2, 0);
      const cl = []; [-.14, -.02].forEach(o => cl.push(s * (.3 + o), .405, .04, s * (.36 + o), .405, .1, s * (.36 + o), .405, .1, s * (.3 + o), .405, .16));
      const chev = segs(g, cl, h.VIO, .5, true);
      return { dM, gl, chev }; });
    T.add(g, new THREE.CylinderGeometry(.12, .12, .03, 28), mG, 0, .415, .62); circ(g, .12, .432, h.PALE, .8, 36, true).position.z = .62; const trayRing = circ(g, .14, .435, h.LIVE, 0, 36, true); trayRing.position.z = .62;
    const tokM = basic(h.DONE), tok = T.box(g, .11, .025, .08, 0, 0, 0, tokM), tokGlow = spr(g, h.DONE, .3, 0, 0, 0, 0);
    const side = k => hash(k * 1.91 + .3) < .5 ? -1 : 1, unsure = k => hash(k * .77 + 2) < .16;
    return now => {
      const k = floor(now / P), t = now - k * P, s = side(k), un = unsure(k);
      head.rotation.y = camYaw(g, 0, 0, 0) + .1 * sin(now * .3); head.rotation.x = .03 * sin(now * .5);
      const sv = io(seg(t, .6, 2.6)), sy = .32 - .64 * sv, chord = 2 * sqrt(max(0, .1156 - sy * sy)), scanO = win(t, .5, .8, 2.4, 2.7);
      const ringO = win(t, 1.0, 1.4, 6.6, 7.4), shrink = 1.32 - .32 * io(seg(t, 1.0, 2.6)), dec = sm(seg(t, 3.0, 3.4)) * (1 - sm(seg(t, 6.6, 7.4)));
      const pupS = 1 - .28 * io(seg(t, .4, 1.4)) + .28 * io(seg(t, 6.2, 7.4));
      K.t.copy(K.L).lerp(un ? K.L : K.D, dec);
      for (let f = 0; f < 2; f++) { const I = irisSet[f];
        I.scanL.position.y = sy; I.scanL.scale.x = max(.01, chord); I.scanM.opacity = scanO;
        I.segR.scale.setScalar(shrink); I.segR.material.color.copy(K.t); I.segR.material.opacity = ringO;
        I.pup.scale.setScalar(pupS); I.ticks.rotation.z = now * .08; }
      K.u.copy(K.S).multiplyScalar(.5).lerp(K.D, dec); modM[0].color.copy(K.u); modM[0].emissive.copy(K.u); modM[0].emissiveIntensity = .2 + .5 * dec;
      K.u.copy(K.S).multiplyScalar(.5).lerp(un ? K.L : K.D, dec); modM[1].color.copy(K.u); modM[1].emissive.copy(K.u); modM[1].emissiveIntensity = .2 + .5 * dec;
      /* token flight */
      const u = seg(t, 3.6, 4.8), tx = un ? 0 : s * BX, tz = un ? .62 : BZ, land = t >= 4.8;
      let n0 = 2, n1 = 2; const b0 = floor(k / 6) * 6; for (let q = b0; q < k; q++) if (!unsure(q)) { if (side(q) < 0) n0++; else n1++; }
      if (land && !un) { if (s < 0) n0++; else n1++; }
      const ty = un ? .45 : .44 + (s < 0 ? n0 : n1) * .025;
      if (t >= 3.4 && t < 4.8) { const e = io(u), gs = sm(seg(t, 3.4, 3.6)); tok.position.set(qb(0, tx * .5, tx, e), qb(1.05, 1.3, ty, e), qb(.25, .6, tz, e)); tok.rotation.y = e * PI; tok.scale.setScalar(gs); }
      else tok.scale.setScalar(.001);
      tokM.color.copy(un ? K.L : K.D); tokGlow.material.color.copy(un ? K.L : K.D); tokGlow.position.copy(tok.position); tokGlow.material.opacity = t >= 3.4 && t < 4.8 ? .8 : 0;
      const wipe = k % 6 === 5 ? 1 - io(seg(t, 8.6, 9.6)) : 1, landPop = ob(seg(t, 4.8, 5.2));
      for (let q = 0; q < 8; q++) { const last0 = land && !un && s < 0 && q === n0 - 1, last1 = land && !un && s > 0 && q === n1 - 1;
        put(chips, q, -BX, .44 + q * .025, BZ, q < n0 ? max(.001, (last0 ? landPop : 1) * wipe) : .001); chips.setColorAt(q, last0 ? K.t.copy(K.D).lerp(K.P, sm(seg(t, 6, 7.5))) : q % 2 ? K.P : K.S);
        put(chips, 8 + q, BX, .44 + q * .025, BZ, q < n1 ? max(.001, (last1 ? landPop : 1) * wipe) : .001); chips.setColorAt(8 + q, last1 ? K.t.copy(K.D).lerp(K.P, sm(seg(t, 6, 7.5))) : q % 2 ? K.P : K.S); }
      chips.instanceMatrix.needsUpdate = true; chips.instanceColor.needsUpdate = true;
      for (let q = 0; q < 2; q++) { const on = !un && (q === 0 ? s < 0 : s > 0) ? win(t, 4.8, 5.1, 6.8, 7.6) : 0, L = lamps[q];
        L.gl.material.opacity = on * (.6 + .15 * sin(now * 3)); L.dM.color.copy(K.u.copy(K.K).lerp(K.D, on)); L.dM.emissive.copy(K.u); L.dM.emissiveIntensity = .6 * on;
        L.chev.material.color.copy(K.u.copy(K.S).lerp(K.D, on)); L.chev.material.opacity = .45 + .5 * on; }
      trayRing.material.opacity = un ? win(t, 4.8, 5.1, 6.8, 7.6) * (.6 + .3 * sin(now * 3)) : 0;
    };
  };

  /* ================= FINRAG: documents, retrieved passages, an answer card with a chart =================
     A gold query scans the filings; three passages lift out in gold and dock into the answer card's cited slots,
     the chart grows, each citation checks mint and the card edge turns mint; rest; clear. 10 s. */
  O.finrag = (g, T) => {
    setup(T); const K = cols(T), h = K.h, P = 10;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .38), mG = std(h.IND, .55, .4), mS = std(h.VIO, .85, .28), mP = std(h.PALE, .25, .45);
    const base = plinth(g, T, 1.05, .1, .3, 6, mC, h.PALE, .8); track(base);
    /* the composition (stack left, card right) turns slowly toward the viewer so the card is never hidden or edge-on */
    const G0 = g; g = new THREE.Group(); G0.add(g);
    const DX = -.4, DZ = -.08, NS = 16, sheetG = new THREE.BoxGeometry(.7, .024, .9), sheets = inst(g, sheetG, iStd(.35, .5), NS), shPl = [];
    for (let i = 0; i < NS; i++) { const cover = i === 0 || i === 7 || i === 12, ry = .09 * (hash(i + 8) - .5), x = DX + .025 * (hash(i) - .5), z = DZ + .025 * (hash(i + 4) - .5);
      put(sheets, i, x, .42 + i * .04, z, 1, cover ? 1.6 : 1, 1, 0, ry, 0); sheets.setColorAt(i, cover ? K.G : K.t.copy(K.P).multiplyScalar(i % 2 ? .5 : .38)); if (cover) shPl.push([x, .42 + i * .04, z, ry]); }
    const topY = .42 + (NS - 1) * .04 + .014;
    edgesAt(g, sheetG, [[DX, topY - .014, DZ, .09 * (hash(NS - 1 + 8) - .5)]], h.VIO, .8);
    edgesAt(g, new THREE.BoxGeometry(.7, .038, .9), shPl, h.VIO, .5, true);
    const NLn = 9, tl = inst(g, new THREE.BoxGeometry(1, .004, .028), new THREE.MeshBasicMaterial({ color: 0xffffff }), NLn), TW = [];
    for (let i = 0; i < NLn; i++) { const w = i % 4 === 0 ? .3 : .42 + .14 * hash(i + 20); TW.push(w); put(tl, i, DX - .27 + w / 2, topY + .002, DZ - .34 + i * .075, w, 1, 1); tl.setColorAt(i, K.G); }
    T.box(g, .14, .05, .05, DX + .2, topY + .02, DZ - .45, mK); T.add(g, new THREE.TorusGeometry(.05, .006, 4, 16, PI), mS, DX + .2, topY + .045, DZ - .42).rotation.x = -PI / 2.5;
    /* query orb above the stack */
    const QX = DX, QZ = DZ, orbM = emi(h.LIVE, .3), orb = T.add(g, new THREE.IcosahedronGeometry(.075, 1), orbM, QX, 1.8, QZ), orbGlow = spr(g, h.LIVE, .55, QX, 1.8, QZ, .6);
    const orbCage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.13, 0)), lmat(h.PALE, .6, true)); g.add(orbCage);
    const beam = dline(g, h.LIVE, .8);
    const emb = inst(g, new THREE.BoxGeometry(.028, .028, .028), mP, 10);
    /* answer card: turns to the viewer; always shows its structure (header, three cited slots, a chart with ghost bars) */
    const CX = .5, CY = 1.55, CZ = .1, card = new THREE.Group(); card.position.set(CX, CY, CZ); g.add(card);
    const cb = T.box(card, .78, 1.06, .03, 0, 0, 0, mK); const cardEdge = outline(cb, h.PALE, .9, true);
    const stand = new THREE.Group(); stand.position.set(CX, 0, CZ); g.add(stand); T.add(stand, new THREE.CylinderGeometry(.014, .014, CY - .53 - .4, 8), mS, 0, (CY - .53 + .4) / 2, 0); const foot = T.add(stand, new THREE.CylinderGeometry(.1, .12, .03, 20), mK, 0, .415, 0); outline(foot, h.VIO, .5, true);
    const FZ = .018;
    T.box(card, .3, .035, .006, -.19, .45, FZ, basic(h.PALE)); T.box(card, .16, .02, .006, -.26, .405, FZ, basic(h.VIO, .7)); T.add(card, new THREE.CircleGeometry(.03, 20), basic(h.IND), .3, .44, FZ);
    segs(card, [-.35, .375, FZ, .35, .375, FZ], h.VIO, .35, true);
    const slotY = [.3, .17, .04], marks = inst(card, new THREE.BoxGeometry(.045, .045, .01), new THREE.MeshBasicMaterial({ color: 0xffffff }), 3), slotF = [];
    slotY.forEach((y, i) => { put(marks, i, -.31, y, FZ + .004, 1); marks.setColorAt(i, K.M); T.box(card, .5, .1, .006, .04, y, FZ - .002, basic(h.COAL));
      [.3, .22].forEach((w, k) => T.box(card, w, .012, .004, -.17 + w / 2, y + .02 - k * .04, FZ + .002, basic(h.SEAM)));
      slotF.push(rectXY(card, .5, .1, .04, y, FZ + .003, h.VIO, .35, true)); });
    /* chart panel */
    rectXY(card, .66, .36, 0, -.26, FZ, h.VIO, .3, true); segs(card, [-.3, -.42, FZ + .002, .3, -.42, FZ + .002, -.3, -.42, FZ + .002, -.3, -.11, FZ + .002], h.VIO, .6, true);
    const NB = 6, BH = [.1, .16, .13, .21, .18, .26], ghost = inst(card, new THREE.BoxGeometry(.06, 1, .004), basic(h.SEAM), NB), cbar = inst(card, new THREE.BoxGeometry(.06, 1, .03), new THREE.MeshBasicMaterial({ color: 0xffffff }), NB);
    for (let j = 0; j < NB; j++) put(ghost, j, -.24 + j * .095, -.42 + BH[j] / 2, FZ + .001, 1, BH[j], 1);
    const trend = dline(card, h.PALE, .9); trend.l.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 3), 3)); const tArr = trend.l.geometry.attributes.position.array;
    /* back face: a few quiet lines */
    const bk = new THREE.Group(); bk.rotation.y = PI; card.add(bk);
    [.4, .3, .36, .22, .3].forEach((w, i) => T.box(bk, w, .028, .006, -.3 + w / 2, .36 - i * .09, FZ, basic(i ? h.SEAM : h.VIO)));
    rectXY(bk, .62, .4, 0, -.2, FZ, h.VIO, .3, true);
    /* passages */
    const NP = 3, pasG = new THREE.BoxGeometry(.42, .022, .1), pas = inst(g, pasG, mP, NP), pln = inst(g, new THREE.BoxGeometry(1, .004, .018), new THREE.MeshBasicMaterial({ color: 0xffffff }), NP * 2), pasE = edgeBatch(g, pasG, NP);
    const tgt = [0, 0, 0]; let cC = 1, sC = 0;
    const toG = (lx, ly, lz, o) => { o[0] = card.position.x + lx * cC + lz * sC; o[1] = card.position.y + ly; o[2] = card.position.z - lx * sC + lz * cC; return o; };
    return now => {
      const tc = fr(now / P) * P, gone = sm(seg(tc, 8.8, 9.6));
      g.rotation.y = camYaw(G0, 0, 0, 0) + .3 * sin(now * .18);
      const CR = -.25 - .25 * sin(now * .18); cC = cos(CR); sC = sin(CR); card.rotation.y = CR; card.position.y = CY + .02 * sin(now * .7);
      const oy = 1.8 + .05 * sin(now * .9); orb.position.y = oy; orbGlow.position.y = oy; orbCage.position.set(QX, oy, QZ); orb.rotation.set(now * .5, now * .35, 0); orbCage.rotation.set(-now * .2, now * .3, 0);
      const searching = win(tc, .3, .7, 4.2, 4.8), sl = floor(fr(now * .5) * NLn), slu = fr(fr(now * .5) * NLn);
      beam.set(QX, oy - .08, QZ, DX - .27 + TW[sl] * io(min(1, slu * 1.4)), topY + .01, DZ - .34 + sl * .075); beam.l.material.opacity = .7 * searching;
      orbM.emissiveIntensity = .2 + .5 * searching; orbGlow.material.opacity = .2 + .5 * searching;
      for (let i = 0; i < NLn; i++) { const hit = i === sl ? searching : 0, kept = (i === 2 || i === 5 || i === 7) ? sm(seg(tc, 1.3 + (i === 2 ? 0 : i === 5 ? 1 : 2), 1.7 + (i === 2 ? 0 : i === 5 ? 1 : 2))) * (1 - gone) : 0;
        K.t.copy(K.G).lerp(K.P, kept * .7).lerp(K.L, hit); tl.setColorAt(i, K.t); }
      tl.instanceColor.needsUpdate = true;
      for (let e = 0; e < 10; e++) { const a = e / 10 * TAU + now * .35; put(emb, e, QX + cos(a) * .24, oy + .04 * sin(a * 2 + now * .5), QZ + sin(a) * .24, 1, 1, 1, now * .4, a, 0); } emb.instanceMatrix.needsUpdate = true;
      let ok = 0;
      for (let i = 0; i < NP; i++) { const t0 = 1.3 + i * 1.0, out = io(seg(tc, t0, t0 + .4)), u = io(seg(tc, t0 + .4, t0 + 1.3)), srcY = .42 + (3 + i * 3) * .04, s = max(.001, sm(seg(tc, t0 - .1, t0 + .1)) * (1 - gone));
        toG(.04, slotY[i], .03, tgt);
        const sx = DX + .1 + .32 * out, x = lerp(sx, tgt[0], u), y = qb(srcY + .1 * out, 2.0 + i * .05, tgt[1], u), z = lerp(DZ, tgt[2], u), rx = u * PI / 2, ry = u * CR;
        put(pas, i, x, y, z, s, s, s, rx, ry, 0);
        const fly = out > 0 && u < 1 ? 1 : 0, vf = sm(seg(tc, 5.9 + i * .25, 6.3 + i * .25)) * (1 - gone); ok += vf;
        for (let k = 0; k < 2; k++) { const w = k ? .2 : .3, ly = .016, lx = -.16 + w / 2, lz = (k - .5) * .04;
          const cy = cos(ry), syy = sin(ry), cp = cos(rx), sp = sin(rx), y1 = ly * cp - lz * sp, z1 = ly * sp + lz * cp, xg = lx * cy + z1 * syy, zg = -lx * syy + z1 * cy;
          put(pln, i * 2 + k, x + xg * s, y + y1 * s, z + zg * s, w * s, s, s, rx, ry, 0); K.t.copy(K.G).lerp(K.L, fly); pln.setColorAt(i * 2 + k, K.t); }
        K.u.copy(K.H).multiplyScalar(fly).lerp(K.S, (1 - fly) * .4); pasE.set(i, x, y, z, ry, K.u, s > .01 && u < .03 ? 1 : 0, s);
        const docked = u >= 1 ? 1 : 0; K.t.copy(K.M).lerp(K.L, docked * (1 - vf)).lerp(K.D, vf); marks.setColorAt(i, K.t);
        slotF[i].material.color.copy(K.t.copy(K.S).lerp(K.D, vf)); slotF[i].material.opacity = .35 + .4 * docked * (1 - gone); }
      /* passage edges follow yaw only, so they show only until the passage starts to pitch onto the card */
      pas.instanceMatrix.needsUpdate = true; pln.instanceMatrix.needsUpdate = true; pln.instanceColor.needsUpdate = true; marks.instanceColor.needsUpdate = true; pasE.done();
      const gr = io(seg(tc, 4.6, 5.8)) * (1 - gone);
      for (let j = 0; j < NB; j++) { const hh = max(.001, BH[j] * gr); put(cbar, j, -.24 + j * .095, -.42 + hh / 2, FZ + .012, 1, hh, 1);
        K.t.copy(K.S).lerp(K.P, .6); if (j === NB - 1) K.t.copy(K.L).lerp(K.D, sm(seg(tc, 6.7, 7.1)) * (1 - gone)); cbar.setColorAt(j, K.t);
        tArr[j * 3] = -.24 + j * .095; tArr[j * 3 + 1] = -.42 + hh + .03; tArr[j * 3 + 2] = FZ + .03; }
      cbar.instanceMatrix.needsUpdate = true; cbar.instanceColor.needsUpdate = true; trend.l.geometry.attributes.position.needsUpdate = true; trend.l.material.opacity = .9 * gr;
      const fin = sm(seg(tc, 6.8, 7.3)) * (1 - gone); K.t.copy(K.P).lerp(K.D, fin); cardEdge.material.color.copy(K.t); cardEdge.material.opacity = .8 + .2 * fin;
    };
  };

  /* ================= FOCUSGUARD: a phone, locked apps behind shields, a coach that acts =================
     The phone always faces the viewer. The coach orb charges gold and fires a packet at a distracting app; the app pulses gold,
     a mint shield snaps over it, the focus ring fills mint; rest; the shield lifts and the next loop picks another app. 10 s. */
  O.focusguard = (g, T) => {
    setup(T); const K = cols(T), h = K.h, P = 10;
    const mC = std(h.COAL, .5, .45), mK = std(h.DARK, .55, .36), mG = std(h.IND, .55, .4), mS = std(h.VIO, .85, .28), mP = std(h.PALE, .3, .35);
    const base = plinth(g, T, 1.0, .1, .3, 48, mC, h.PALE, .8); track(base);
    const PY = 1.4, PS = 1.1, ph = new THREE.Group(); ph.position.set(0, PY, 0); ph.scale.setScalar(PS); g.add(ph);
    const cradle = T.add(g, new THREE.CylinderGeometry(.3, .34, .1, 40), mK, 0, .45, 0); circ(g, .3, .502, h.PALE, .8, 48, true); circ(g, .5, .403, h.VIO, .3, 48, true);
    T.add(g, new THREE.CylinderGeometry(.03, .03, .2, 10), mS, 0, .58, 0);
    const bodyG = new THREE.ExtrudeGeometry(rrect(.8, 1.56, .11), { depth: .06, bevelEnabled: true, bevelSize: .014, bevelThickness: .014, bevelSegments: 3, curveSegments: 8 }); bodyG.translate(0, 0, -.03);
    T.add(ph, bodyG, mK, 0, 0, 0);
    shapeLoop(ph, rrect(.83, 1.59, .118), .046, h.PALE, .85, true); shapeLoop(ph, rrect(.83, 1.59, .118), -.046, h.VIO, .6, true);
    T.add(ph, new THREE.ShapeGeometry(rrect(.72, 1.46, .08), 8), basic(0x0B0D12), 0, 0, .045);
    T.add(ph, new THREE.CircleGeometry(.018, 12), basic(h.NIGHT), 0, .68, .047);
    [[-.27, .05], [.2, .03], [.25, .03], [.3, .04]].forEach(([x, w]) => T.box(ph, w, .016, .003, x, .67, .047, basic(h.PALE, .6)));
    T.box(ph, .22, .012, .004, 0, -.69, .047, basic(h.PALE, .7));
    T.box(ph, .015, .16, .03, .415, .35, 0, mS); T.box(ph, .015, .08, .03, .415, .14, 0, mS);
    /* back: camera bump */
    const bump0 = T.add(ph, new THREE.ExtrudeGeometry(rrect(.26, .3, .06), { depth: .02, bevelEnabled: false }), mC, -.2, .56, -.065); bump0.rotation.y = PI;
    [[-.26, .62], [-.14, .62], [-.26, .5]].forEach(([x, y]) => { const l = T.add(ph, new THREE.CylinderGeometry(.04, .04, .02, 18), mC, x, y, -.085); l.rotation.x = PI / 2; T.add(ph, new THREE.TorusGeometry(.04, .006, 4, 24), mP, x, y, -.096); });
    /* screen: focus ring at the top */
    const FRY = .38, NTk = 48, ftk = inst(ph, new THREE.BoxGeometry(.012, .045, .004), new THREE.MeshBasicMaterial({ color: 0xffffff }), NTk);
    for (let i = 0; i < NTk; i++) { const a = PI / 2 - i / NTk * TAU; put(ftk, i, cos(a) * .2, FRY + sin(a) * .2, .05, 1, 1, 1, 0, 0, a - PI / 2); ftk.setColorAt(i, K.M); }
    circXY(ph, .15, .05, h.VIO, .35, 48, true).position.y = FRY; const fdot = T.add(ph, new THREE.CircleGeometry(.05, 24), basic(h.PALE), 0, FRY, .05);
    T.box(ph, .012, .06, .003, 0, FRY + .02, .052, basic(h.NIGHT)); T.box(ph, .04, .012, .003, .014, FRY, .052, basic(h.NIGHT));
    /* app grid 3 x 3 and a dock of 4 */
    const tileG = new THREE.ExtrudeGeometry(rrect(.17, .17, .045), { depth: .016, bevelEnabled: false, curveSegments: 4 });
    const tx = [], ty = [], NT = 13;
    for (let i = 0; i < 9; i++) { tx.push((i % 3 - 1) * .22); ty.push(.05 - floor(i / 3) * .22); }
    for (let i = 0; i < 4; i++) { tx.push((i - 1.5) * .165); ty.push(-.58); }
    const tiles = inst(ph, tileG, iStd(.2, .42), NT), glyph = inst(ph, new THREE.CircleGeometry(.036, 18), new THREE.MeshBasicMaterial({ color: 0xffffff }), NT), tileBase = [];
    for (let i = 0; i < NT; i++) { const s = i >= 9 ? .78 : 1; put(tiles, i, tx[i], ty[i], .046, s, s, 1); const r = hash(i * 2.3 + .4), c = r > .78 ? K.P : r > .4 ? K.S : K.G; tileBase.push(c); tiles.setColorAt(i, c);
      put(glyph, i, tx[i], ty[i], .064, (i % 3 === 0 ? .8 : 1) * s, (i % 3 === 1 ? .55 : 1) * s, 1); glyph.setColorAt(i, K.N); }
    T.box(ph, .7, .19, .006, 0, -.58, .045, basic(0x15181F)); segs(ph, [-.35, .16, .049, .35, .16, .049], h.VIO, .25, true);
    edgesAt(ph, new THREE.BoxGeometry(.17, .17, .016), tx.slice(0, 9).map((x, i) => [x, ty[i], .054, 0]), h.VIO, .3, true);
    /* shields */
    const shS = new THREE.Shape(); shS.moveTo(0, .08); shS.quadraticCurveTo(.035, .062, .068, .062); shS.lineTo(.064, -.005); shS.quadraticCurveTo(.055, -.06, 0, -.088); shS.quadraticCurveTo(-.055, -.06, -.064, -.005); shS.lineTo(-.068, .062); shS.quadraticCurveTo(-.035, .062, 0, .08);
    const shG = new THREE.ExtrudeGeometry(shS, { depth: .018, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 6 });
    const mkShield = (x, y, sc) => { const s = new THREE.Group(); s.position.set(x, y, .08); s.scale.setScalar(sc); ph.add(s); const m = emi(h.DONE, .35); T.add(s, shG, m, 0, 0, 0); shapeLoop(s, shS, .031, h.PALE, .9, true); T.add(s, new THREE.CircleGeometry(.014, 10), basic(h.NIGHT), 0, .01, .032); T.box(s, .01, .03, .002, 0, -.01, .032, basic(h.NIGHT)); return { s, m }; };
    const LOCKED = [2, 6]; LOCKED.forEach(i => mkShield(tx[i] + .05, ty[i] - .05, .8));
    const TG = [4, 0, 7, 5, 3, 8, 1], shield = mkShield(0, 0, 1.4);
    /* coach orb */
    const orb = new THREE.Group(); g.add(orb);
    const coreM = emi(h.VIO, .25); T.add(orb, new THREE.SphereGeometry(.085, 20, 14), coreM, 0, 0, 0);
    const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.16, 1)), lmat(h.PALE, .65, true)); orb.add(cage);
    const oring = T.ring(orb, .21, .005, 0, 0, 0, h.VIO); const oGlow = spr(orb, h.VIO, .6, 0, 0, 0, .35);
    const pktM = basic(h.LIVE), pkt = T.add(g, new THREE.OctahedronGeometry(.045, 0), pktM, 0, 0, 0); const pGlow = spr(g, h.LIVE, .34, 0, 0, 0, 0); const trail = dline(g, h.LIVE, 0);
    const hit = spr(g, h.LIVE, .5, 0, 0, 0, 0);
    /* gym and food on the base */
    const db = new THREE.Group(); db.position.set(.58, .45, .42); db.rotation.y = -.6; g.add(db);
    T.add(db, new THREE.CylinderGeometry(.014, .014, .44, 8), mS, 0, 0, 0).rotation.z = PI / 2;
    [-.17, -.13, .13, .17].forEach((x, i) => { const p = T.add(db, new THREE.CylinderGeometry(i % 3 ? .06 : .072, i % 3 ? .06 : .072, .035, 22), i % 3 ? mG : mK, x, 0, 0); p.rotation.z = PI / 2; if (!(i % 3)) outline(p, h.VIO, .35, true); });
    const fd = new THREE.Group(); fd.position.set(-.58, .42, .4); g.add(fd);
    T.add(fd, new THREE.CylinderGeometry(.15, .12, .025, 32), mP, 0, 0, 0); T.add(fd, new THREE.CylinderGeometry(.1, .1, .01, 28), mK, 0, .016, 0);
    const fRing = new THREE.Group(); fd.add(fRing);
    [[0, 2.4, mG], [2.4, 1.9, mS], [4.3, 1.98, mP]].forEach(([a0, l, m]) => { const t = T.add(fRing, new THREE.TorusGeometry(.2, .018, 6, 36, l), m, 0, .02, 0); t.rotation.set(PI / 2, 0, a0); });
    return now => {
      const k = floor(now / P), t = now - k * P, ti = TG[k % TG.length];
      const yaw = camYaw(g, 0, 0, 0) + .1 * sin(now * .3), cy = cos(yaw), sy = sin(yaw); ph.rotation.y = yaw; ph.position.y = PY + .02 * sin(now * .6);
      /* orb circles above-behind the phone, in front when acting */
      const oa = now * .3, ox = cy * .62 + sin(oa) * .1 + sy * .15, oy = 2.4 + .06 * sin(now * .8), oz = -sy * .62 + cos(oa) * .1 + cy * .15; orb.position.set(ox, oy, oz);
      cage.rotation.set(now * .3, now * .45, 0); oring.rotation.set(PI / 2 + .4 * sin(now * .4), now * .5, 0);
      const charge = win(t, .5, 1.1, 1.5, 2.2); K.t.copy(K.S).lerp(K.L, charge); coreM.color.copy(K.t); coreM.emissive.copy(K.t); coreM.emissiveIntensity = .25 + .6 * charge; oGlow.material.color.copy(K.t); oGlow.material.opacity = .3 + .35 * charge;
      /* the target tile, in g coordinates */
      const lx = tx[ti] * PS, ly = ty[ti] * PS, lz = .08 * PS, gx = lx * cy + lz * sy, gy = ph.position.y + ly, gz = -lx * sy + lz * cy;
      const u = seg(t, 1.3, 2.2);
      if (u > 0 && u < 1) { const e = io(u), px = qb(ox, (ox + gx) / 2 + sy * .5, gx, e), py = qb(oy, oy + .25, gy, e), pz = qb(oz, (oz + gz) / 2 + cy * .5, gz, e);
        pkt.position.set(px, py, pz); pkt.scale.setScalar(1); pkt.rotation.set(now * 2, now * 1.5, 0); pGlow.position.set(px, py, pz); pGlow.material.opacity = .85; trail.set(ox, oy, oz, px, py, pz); trail.l.material.opacity = .3 * (1 - e); }
      else { pkt.scale.setScalar(.001); pGlow.material.opacity = 0; trail.l.material.opacity = 0; }
      const hw = seg(t, 2.2, 3.0); hit.position.set(gx + sy * .02, gy, gz + cy * .02); hit.scale.setScalar(.3 + .5 * hw); hit.material.opacity = hw > 0 && hw < 1 ? .8 * (1 - hw) : 0;
      /* tiles: the target pulses gold, then a shield snaps on; it dims while locked */
      const gold = win(t, 2.1, 2.4, 3.1, 3.5) * (.7 + .3 * sin((t - 2.1) * 9)), locked = win(t, 3.1, 3.6, 8.6, 9.4);
      for (let i = 0; i < NT; i++) { const perm = i === LOCKED[0] || i === LOCKED[1], on = i === ti;
        K.t.copy(tileBase[i]); if (perm) K.t.multiplyScalar(.35); if (on) { K.t.multiplyScalar(1 - .65 * locked); K.t.lerp(K.L, gold); } tiles.setColorAt(i, K.t); }
      tiles.instanceColor.needsUpdate = true;
      const sp = seg(t, 3.1, 3.6), ss = max(.001, ob(sp) * (1 - io(seg(t, 8.6, 9.3))));
      shield.s.position.set(tx[ti] + .05, ty[ti] - .05, .08); shield.s.scale.setScalar(ss * .95); shield.m.emissiveIntensity = .35 + .4 * (1 - sp);
      /* focus ring fills mint while the app is held off */
      const fill = io(seg(t, 3.4, 8.2)) * (1 - io(seg(t, 8.8, 9.6)));
      for (let i = 0; i < NTk; i++) { const lit = max(0, min(1, fill * NTk - i)); K.t.copy(K.M).lerp(K.D, lit); ftk.setColorAt(i, K.t); }
      ftk.instanceColor.needsUpdate = true; fdot.scale.setScalar(1 + .12 * sm(seg(t, 8.0, 8.3)) * (1 - sm(seg(t, 8.6, 9.2))));
      fRing.rotation.y = now * .25;
    };
  };
  /* DEBUG-OAT: ?oat=<seconds> freezes these objects at one moment (screenshots only) */
  const OAT = parseFloat(new URLSearchParams(location.search).get('oat'));
  if (OAT === OAT) ['how', 'classroom', 'callai', 'voicekb', 'eyeside', 'finrag', 'focusguard'].forEach(id => { const b = O[id]; O[id] = (g, T) => { const f = b(g, T); return () => f(OAT); }; });
})();
