/* HERO: a living agent swarm, in 3D.
   One job cycle (22.5 s, repeats forever on the wall clock):
     0.0  a job lands on the planner, which pulses and splits it into one task packet per agent
     1.3  packets fan out along curved paths to three tiers of worker agents set back in depth
     2.8+ each worker lights gold while it works, then sends its result down to the checker ring
          a checker docks the result, scans it, and either passes it (mint) or sends it back (gold)
          passed results stream through the ring and land as facets of one solid, bottom to top
    ~18   last facet lands, the solid locks shut and flashes; 20.9 it ships, and the next job arrives
   Graphite, steel and pearl carry structure, gold = being worked on, mint = verified. Nothing else. */
PF.gl({
  id: 'hero', dur: 20.5,
  init(ctx) {
    const { THREE, K, renderer, mobile } = ctx;
    const { clamp, lerp, seg, ease, io, back, win } = K;

    /* ---------- counts and timing ---------- */
    const NW = mobile ? 24 : 36, COLS = NW / 3, NC = mobile ? 8 : 12, SIDES = NW / 6;
    const CY = 22.5, T0 = 1.3, DT = 5.4 / NW, TA = 1.5, TB = 1.4, TK = .75, TD = 1.3, TRW = 1.9, TC = 1.15, SHIP = 20.9;
    const DUR = 20.5, D = 30, FOV = 35, HH = D * Math.tan(FOV * Math.PI / 360);
    const SEG = mobile ? 16 : 22, TR = 5, ND = mobile ? 26 : 60, NSP = 24, BS = mobile ? .84 : 1, TAU = .47;
    const hash = (a, b = 0, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + 13.37) * 43758.5453; return x - Math.floor(x); };
    const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

    /* palette: THREE colours for lit meshes, raw display triples for the additive shaders */
    /* ink ground, graphite/steel/pearl structure, gold = being worked on, mint = verified */
    const C = { ind: new THREE.Color(0x3A4152), vio: new THREE.Color(0x8A93A6), live: new THREE.Color(0x6FC3FF), done: new THREE.Color(0xE8ECF4),
      pale: new THREE.Color(0xE8ECF4), white: new THREE.Color(0xF4F6FA), idle: new THREE.Color(0x4A5266), black: new THREE.Color(0x000000) };
    const S = { ind: [.36, .4, .475], vio: [.541, .576, .651], live: [1, .722, .302], done: [.247, .878, .647], pale: [.91, .925, .957] };

    /* ---------- scene ---------- */
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08090D);
    scene.fog = new THREE.Fog(0x08090D, 27, 64);
    const camera = new THREE.PerspectiveCamera(FOV, ctx.w / ctx.h, 1, 160);
    const world = new THREE.Group(); scene.add(world);
    scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 4.2); sun.position.set(-5, 8, 10); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x8A93A6, 1.8); rim.position.set(7, -6, -2); scene.add(rim);

    const V = () => new THREE.Vector3();
    const tmp = V(), tmp2 = V(), tmp3 = V(), scl = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(),
      col = new THREE.Color(), col2 = new THREE.Color(), ZA = new THREE.Vector3(0, 0, 1), QI = new THREE.Quaternion(), eu = new THREE.Euler();
    const put = (mesh, i, x, y, z, quat, sx, sy, sz) => { tmp.set(x, y, z); scl.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); m4.compose(tmp, quat, scl); mesh.setMatrixAt(i, m4); };
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < n; i++) { put(m, i, 0, 0, 0, QI, 0); m.setColorAt(i, C.ind); } m.instanceColor.setUsage(THREE.DynamicDrawUsage); world.add(m); return m; };
    const lit = () => new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const flat = () => new THREE.MeshBasicMaterial({ color: 0xffffff });

    /* soft glow sprite, drawn once on a canvas */
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [.08, .82], [.2, .36], [.42, .12], [.7, .03], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(255,255,255,${a})`));
    g2.fillStyle = '#000'; g2.fillRect(0, 0, 128, 128); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(cv);

    /* ---------- bodies ---------- */
    const workers = inst(new THREE.IcosahedronGeometry(.33 * BS, 0), lit(), NW);                       /* worker agents */
    const arcs = inst(new THREE.TorusGeometry(.5 * BS, .02 * BS, 6, 40, 4.5), flat(), NW);              /* their status rings */
    const checkers = inst(new THREE.OctahedronGeometry(.3 * BS, 0), lit(), NC);                       /* checker layer: diamonds */
    const frames = inst(new THREE.TorusGeometry(.6 * BS, .024 * BS, 4, 4), flat(), NC);                 /* square scan frames */
    const gyros = inst(new THREE.TorusGeometry(1, .012, 6, 72), flat(), 3);                            /* planner gimbals */
    const packets = inst(new THREE.OctahedronGeometry(.13 * BS, 0), flat(), NW + 1);                  /* task / result packets */
    const NB = NW + NC + 7;
    const bursts = inst(new THREE.RingGeometry(.975, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), NB);
    const planner = new THREE.Mesh(new THREE.IcosahedronGeometry(.82 * BS, 0), new THREE.MeshLambertMaterial({ color: 0x3A4152, flatShading: true, emissive: 0x6FC3FF, emissiveIntensity: 0 }));
    world.add(planner);

    /* checker ring: thin torus, inner torus, a dial of ticks that turns the other way */
    const ringG = new THREE.Group(); ringG.rotation.x = -(Math.PI / 2 - TAU); world.add(ringG);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x8A93A6 });
    ringG.add(new THREE.Mesh(new THREE.TorusGeometry(1, .0075, 6, 120), ringMat));
    ringG.add(new THREE.Mesh(new THREE.TorusGeometry(.7, .004, 6, 96), new THREE.MeshBasicMaterial({ color: 0x3A4152 })));
    const NT = 60, ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(.01, .05, .01), new THREE.MeshBasicMaterial({ color: 0x8A93A6 }), NT);
    for (let i = 0; i < NT; i++) { const a = i / NT * Math.PI * 2, L = i % 5 ? 1 : 2.1; q.setFromAxisAngle(ZA, a - Math.PI / 2);
      tmp.set(Math.cos(a) * (.86 - (L - 1) * .012), Math.sin(a) * (.86 - (L - 1) * .012), 0); scl.set(1, L, 1); m4.compose(tmp, q, scl); ticks.setMatrixAt(i, m4); }
    ticks.frustumCulled = false; ringG.add(ticks);

    /* the finished object: a cut solid with 6 x SIDES triangular facets, one per verified result */
    const NF = NW, FV = new Float32Array(NF * 9), FC = new Float32Array(NF * 3);
    const gemG = new THREE.Group(); world.add(gemG);
    const edgeArr = [];
    (() => {
      const top = [0, 1.26, 0], bot = [0, -1.3, 0], ring = (y, r, o) => Array.from({ length: SIDES }, (_, j) => { const a = (j + o) / SIDES * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
      const A = ring(.62, .64, 0), B = ring(.04, 1, .5), Cc = ring(-.62, .6, 0), n = j => (j + 1) % SIDES, F = [];
      for (let j = 0; j < SIDES; j++) F.push([bot, Cc[n(j)], Cc[j]]);
      for (let j = 0; j < SIDES; j++) { F.push([Cc[j], Cc[n(j)], B[j]]); F.push([B[j], Cc[n(j)], B[n(j)]]); }
      for (let j = 0; j < SIDES; j++) { F.push([A[j], B[j], A[n(j)]]); F.push([B[j], B[n(j)], A[n(j)]]); }
      for (let j = 0; j < SIDES; j++) F.push([top, A[j], A[n(j)]]);
      F.forEach((f, i) => { for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) { FV[i * 9 + v * 3 + k] = f[v][k]; FC[i * 3 + k] += f[v][k] / 3; } });
      const E = (a, b) => edgeArr.push(...a, ...b);
      for (let j = 0; j < SIDES; j++) { E(top, A[j]); E(bot, Cc[j]); E(A[j], A[n(j)]); E(B[j], B[n(j)]); E(Cc[j], Cc[n(j)]); E(A[j], B[j]); E(B[j], A[n(j)]); E(Cc[j], B[j]); E(B[j], Cc[n(j)]); }
    })();
    const gemGeo = new THREE.BufferGeometry(), gemPos = new Float32Array(NF * 9), gemCol = new Float32Array(NF * 9);
    gemGeo.setAttribute('position', new THREE.BufferAttribute(gemPos, 3).setUsage(THREE.DynamicDrawUsage));
    gemGeo.setAttribute('color', new THREE.BufferAttribute(gemCol, 3).setUsage(THREE.DynamicDrawUsage));
    const gemMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: 0xE8ECF4, emissiveIntensity: .1 });
    gemMat.color.setScalar(.62); /* keeps lit facets near mint #E8ECF4 instead of blowing out to white */
    const gem = new THREE.Mesh(gemGeo, gemMat); gem.frustumCulled = false; gemG.add(gem);
    const edgeGeo = new THREE.BufferGeometry(); edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edgeArr), 3));
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x8A93A6, transparent: true, opacity: .4, depthWrite: false });
    const edges = new THREE.LineSegments(edgeGeo, edgeMat); edges.scale.setScalar(1.012); edges.frustumCulled = false; gemG.add(edges);

    /* two very soft backdrop glows for depth */
    const halo = (size, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x2A2F3D, blending: THREE.AdditiveBlending, transparent: true, opacity: op, depthWrite: false, fog: false })); world.add(m); return m; };
    const haloA = halo(30, .34), haloB = halo(17, .26);

    /* ---------- paths: every curve is a quadratic, recomputed each frame into one line buffer ---------- */
    const cA = 0, cB = NW, cD = 2 * NW, cC = 3 * NW, cE = 3 * NW + NC, NCV = 4 * NW + NC, NDRAW = 3 * NW + NC;
    const CP = new Float32Array(NCV * 9), hiU = new Float32Array(NDRAW), hiC = new Array(NDRAW).fill(S.pale);
    const setC = (ci, a, bx, by, bz, c) => { const k = ci * 9; CP[k] = a.x; CP[k + 1] = a.y; CP[k + 2] = a.z; CP[k + 3] = bx; CP[k + 4] = by; CP[k + 5] = bz; CP[k + 6] = c.x; CP[k + 7] = c.y; CP[k + 8] = c.z; };
    const bez = (ci, u, o) => { const k = ci * 9, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      o.x = a * CP[k] + b * CP[k + 3] + c * CP[k + 6]; o.y = a * CP[k + 1] + b * CP[k + 4] + c * CP[k + 7]; o.z = a * CP[k + 2] + b * CP[k + 5] + c * CP[k + 8]; return o; };
    const NRAIL = 3 * (COLS - 1), NLV = (NDRAW * SEG + NRAIL) * 2;
    const lPos = new Float32Array(NLV * 3), lCol = new Float32Array(NLV * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3).setUsage(THREE.DynamicDrawUsage));
    lineGeo.setAttribute('aCol', new THREE.BufferAttribute(lCol, 3).setUsage(THREE.DynamicDrawUsage));
    const addBlend = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false };
    const lines = new THREE.LineSegments(lineGeo, new THREE.ShaderMaterial(Object.assign({
      vertexShader: 'attribute vec3 aCol;varying vec3 vC;void main(){vC=aCol;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}' }, addBlend)));
    lines.frustumCulled = false; world.add(lines);
    const sx = new Float32Array(SEG + 1), sy = new Float32Array(SEG + 1), sz = new Float32Array(SEG + 1), sr = new Float32Array(SEG + 1), sg = new Float32Array(SEG + 1), sb = new Float32Array(SEG + 1);

    /* ---------- glow points: one draw call for every halo, trail, spark and dust mote ---------- */
    const oDust = 0, oW = oDust + ND, oCk = oW + NW, oPk = oCk + NC, oTr = oPk + NW + 1, oSp = oTr + NW * TR, oX = oSp + NSP, NP = oX + 6;
    const pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pSize = new Float32Array(NP), pKind = new Float32Array(NP);
    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
    ptGeo.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
    ptGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage));
    ptGeo.setAttribute('aKind', new THREE.BufferAttribute(pKind, 1));
    const ptU = { map: { value: glowTex }, uScale: { value: 500 } };
    const points = new THREE.Points(ptGeo, new THREE.ShaderMaterial(Object.assign({ uniforms: ptU,
      vertexShader: 'attribute vec3 aCol;attribute float aSize;attribute float aKind;uniform float uScale;varying vec3 vC;varying float vK;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float d=-mv.z;gl_PointSize=max(aSize*uScale/d,aSize>0.?1.5:0.);vC=aCol*(1.-.8*smoothstep(27.,64.,d));vK=aKind;}',
      fragmentShader: 'uniform sampler2D map;varying vec3 vC;varying float vK;void main(){float a=texture2D(map,gl_PointCoord).r;float d=length(gl_PointCoord-.5);a=mix(a,smoothstep(.5,.3,d),vK);gl_FragColor=vec4(vC*a,1.);}' }, addBlend)));
    points.frustumCulled = false; world.add(points);
    const pt = (i, x, y, z, size, c, I) => { const k = i * 3; pPos[k] = x; pPos[k + 1] = y; pPos[k + 2] = z; pSize[i] = size; pCol[k] = c[0] * I; pCol[k + 1] = c[1] * I; pCol[k + 2] = c[2] * I; };
    for (let i = 0; i < ND; i++) pKind[oDust + i] = 1;

    /* ---------- layout (desktop: weight right and top; phone: a compact block in the upper part) ---------- */
    const PL = V(), RC = V(), G = V(), WB = new Float32Array(NW * 3), WP = new Float32Array(NW * 3), CKP = new Float32Array(NC * 3), dust = new Float32Array(ND * 3);
    let RR = 2.9, GS = 1.5, mode = '', WS = 1;
    const P = (o, x, y, z) => o.set(x * (D - z) / D, y * (D - z) / D, z);
    function layout(m) {
      mode = m; let tz, ty, x0, x1;
      if (m === 'd') { tz = [-11, -5, 1.5]; ty = [7, 5.4, 3.5]; x0 = [-.6, -2.6, -4.4]; x1 = [13.3, 13.7, 14]; P(PL, -8.6, 6.1, -3); P(RC, 10.6, .9, 0); RR = 3.25; P(G, 10.6, -3.9, 0); GS = 1.8; }
      else { tz = [-8, -3.5, 1]; ty = [4.75, 3.3, 1.8]; x0 = [-1.7, -2.7, -3.6]; x1 = [5.9, 6, 6.1]; P(PL, -4.5, -1.9, -1.5); P(RC, 1.9, -.9, 0); RR = 2.6; P(G, 1.9, -4.15, 0); GS = 1.3; }
      for (let i = 0; i < NW; i++) { const r = Math.floor(i / COLS), j = i % COLS, u = (j + (r === 1 ? .5 : 0)) / (COLS - .5);
        P(tmp, lerp(x0[r], x1[r], u) + (hash(i, 7) - .5) * .3, ty[r] + .28 * Math.sin(Math.PI * u) * (1 - r * .5) + (hash(i, 8) - .5) * .26, tz[r] + (hash(i, 9) - .5) * 1.6);
        WB[i * 3] = tmp.x; WB[i * 3 + 1] = tmp.y; WB[i * 3 + 2] = tmp.z; }
      for (let i = 0; i < ND; i++) { let x, y, tries = 0; const z = -18 + hash(i, 21) * 24;
        do { x = m === 'd' ? -15 + hash(i, 22 + tries) * 31 : -7 + hash(i, 22 + tries) * 14; y = m === 'd' ? -9 + hash(i, 23 + tries) * 18.5 : -6 + hash(i, 23 + tries) * 12; tries++; }
        while (m === 'd' && x < 6.5 && y < 2.4 && tries < 8);
        P(tmp, x, y, z); dust[i * 3] = tmp.x; dust[i * 3 + 1] = tmp.y; dust[i * 3 + 2] = tmp.z; }
      ringG.position.copy(RC); ringG.scale.setScalar(RR);
      haloA.position.set(RC.x - 1, RC.y - .5, -15); haloA.scale.setScalar(m === 'd' ? 1 : .55); haloB.position.set(PL.x, PL.y, PL.z - 9);
    }

    /* ---------- one cycle's plan: a pure function of the cycle number ---------- */
    const eD = new Float32Array(NW), eA = new Float32Array(NW), eR = new Float32Array(NW), eK1 = new Float32Array(NW), eV1 = new Float32Array(NW), eBn = new Uint8Array(NW),
      eB1 = new Float32Array(NW), eR2 = new Float32Array(NW), eK2 = new Float32Array(NW), eVF = new Float32Array(NW), eL = new Float32Array(NW), eF = new Uint8Array(NW), owner = new Uint8Array(NW), hs = new Float32Array(NW);
    const ckOf = i => ((i % COLS) * (NC / COLS) + Math.floor(i / COLS) * Math.floor(NC / 3)) % NC;
    const ordOf = i => (i % COLS) * 3 + Math.floor(i / COLS);
    let planN = -1, cDone = 22;
    function plan(n) {
      if (n === planN) return; planN = n;
      for (let i = 0; i < NW; i++) { hs[i] = ordOf(i) < NW * .4 ? hash(n, i, 3) : 8; eBn[i] = 0; }
      const nb = (mobile ? 2 : 3) + Math.floor(hash(n, 99) * (mobile ? 2 : 3));
      for (let b = 0; b < nb; b++) { let best = 0; for (let i = 1; i < NW; i++) if (hs[i] < hs[best]) best = i; eBn[best] = 1; hs[best] = 9; }
      cDone = 0;
      for (let i = 0; i < NW; i++) {
        const d = T0 + ordOf(i) * DT, a = d + TA, r = a + 2 + 2.6 * hash(n, i, 1), k1 = r + TB, v1 = k1 + TK;
        eD[i] = d; eA[i] = a; eR[i] = r; eK1[i] = k1; eV1[i] = v1;
        if (eBn[i]) { eB1[i] = v1 + TD; eR2[i] = eB1[i] + TRW; eK2[i] = eR2[i] + TB; eVF[i] = eK2[i] + TK; } else { eB1[i] = eR2[i] = eK2[i] = eVF[i] = v1; }
        eL[i] = eVF[i] + TC; cDone = Math.max(cDone, eL[i] + .45);
      }
      for (let i = 0; i < NW; i++) { let rk = 0; for (let j = 0; j < NW; j++) if (eL[j] < eL[i] || (eL[j] === eL[i] && j < i)) rk++; eF[i] = rk; owner[rk] = i; }
    }

    /* pointer parallax (desktop only), lerped in frame */
    let tx = 0, ty2 = 0, px = 0, py = 0, pNow = 0, off = 0, capK = -1, lastT = -1, lastNow = 0;
    if (!mobile && window.matchMedia && matchMedia('(pointer:fine)').matches)
      window.addEventListener('pointermove', e => { tx = e.clientX / window.innerWidth * 2 - 1; ty2 = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });

    const ckBusy = new Float32Array(NC), ckAge = new Float32Array(NC), ckType = new Uint8Array(NC), orbP = V(), pk = V(), fogOf = z => 1 - .8 * sm((camera.position.z - world.position.z - z * WS - 27) / 37);
    const orbit = (i, time, k, o) => { const a = ordOf(i) / NW * Math.PI * 2 + time * .9, R = 1.75 * BS * k; return o.set(PL.x + Math.cos(a) * R, PL.y + Math.sin(a) * R * .5, PL.z + Math.sin(a) * R * .86); };
    const burst = (i, x, y, z, k, r0, r1, c, I) => { if (k <= 0 || k >= 1) { put(bursts, i, 0, 0, 0, QI, 0); return; }
      put(bursts, i, x, y, z, camera.quaternion, lerp(r0, r1, ease(k))); col.copy(c).multiplyScalar((1 - k) * (1 - k) * I); bursts.setColorAt(i, col); };

    /* one curve into the line buffer. base colour x intensity, plus a comet highlight behind a packet at hu */
    let lv = 0;
    function strand(ci, base, I, rv) {
      const hu = hiU[ci], hc = hiC[ci];
      for (let s = 0; s <= SEG; s++) { const u = s / SEG; bez(ci, u, tmp); sx[s] = tmp.x; sy[s] = tmp.y; sz[s] = tmp.z;
        const f = fogOf(tmp.z), e = Math.min(1, u / .08, (1 - u) / .08) * clamp((rv * 1.12 - u) * 9, 0, 1), b = I * e * f;
        const h = hu >= 0 && u <= hu + .03 ? Math.exp(-(hu - u) * 6.5) * .9 * f * e * (ci < NW ? sm(u / .3) : 1) : 0;
        sr[s] = base[0] * b + hc[0] * h; sg[s] = base[1] * b + hc[1] * h; sb[s] = base[2] * b + hc[2] * h; }
      for (let s = 0; s < SEG; s++) for (let e = 0; e < 2; e++) { const k = lv * 3, p = s + e; lPos[k] = sx[p]; lPos[k + 1] = sy[p]; lPos[k + 2] = sz[p]; lCol[k] = sr[p]; lCol[k + 1] = sg[p]; lCol[k + 2] = sb[p]; lv++; }
    }
    const mixS = (a, b, k, o) => { o[0] = lerp(a[0], b[0], k); o[1] = lerp(a[1], b[1], k); o[2] = lerp(a[2], b[2], k); return o; };
    const sc3 = [0, 0, 0];

    function frame(t, now) {
      /* the runner repaints at (0,0) after a resize when it is not looping (frozen harness, reduced motion): keep the frame we were on */
      if (t === 0 && now === 0 && lastT > 0) { t = lastT; now = lastNow; } else { lastT = t; lastNow = now; }
      if (t < DUR - 1e-3) off = now - t;
      const T = Math.max(0, now - off), n = Math.floor(T / CY), c = T - n * CY;
      plan(n);
      const reset = sm(seg(c, SHIP + .2, CY - .5)), done = c >= cDone, flashK = seg(c, cDone, cDone + 1.4), ship = seg(c, SHIP, SHIP + 1.2);

      /* camera: slow drift, small pointer parallax, a push-in over the first three seconds */
      const pk0 = 1 - Math.exp(-clamp(now - pNow, 0, .1) * 3.2); pNow = now; px += (tx - px) * pk0; py += (ty2 - py) * pk0;
      const amp = mode === 'm' ? .55 : 1;
      camera.position.set((Math.sin(now * .13) * 1.5 + px * 1.3) * amp, (Math.sin(now * .1 + 1) * .8 - py * .8) * amp, D + (1 - ease(seg(t, 0, 3.2))) * 6);
      camera.lookAt(0, 0, 0);

      /* moving anchors */
      for (let i = 0; i < NW; i++) { const k = i * 3; WP[k] = WB[k]; WP[k + 1] = WB[k + 1] + Math.sin(T * .8 + i * 1.7) * .08; WP[k + 2] = WB[k + 2]; }
      const th0 = T * .045, st = Math.sin(TAU), ct = Math.cos(TAU);
      for (let k = 0; k < NC; k++) { const a = th0 + k / NC * Math.PI * 2; CKP[k * 3] = RC.x + Math.cos(a) * RR; CKP[k * 3 + 1] = RC.y + Math.sin(a) * RR * st; CKP[k * 3 + 2] = RC.z - Math.sin(a) * RR * ct; ckBusy[k] = 0; ckAge[k] = 9; ckType[k] = 0; }
      ticks.rotation.z = -T * .1; ringG.scale.setScalar(RR * Math.max(1e-3, back(seg(t, .5, 1.15))));

      /* the solid: turns slowly, kicks when it locks, lifts off when it ships */
      const gs = GS * (1 + .16 * Math.sin(Math.PI * seg(c, cDone, cDone + .7)) * (1 - seg(c, cDone, cDone + .7))) * (1 - io(ship)) * back(seg(t, 1.2, 1.9));
      gemG.position.set(G.x, G.y + ship * ship * 2.2, G.z); gemG.rotation.set(.3, T * .22 + n * .4 + 2.4 * ease(seg(c, cDone, cDone + 3)), 0); gemG.scale.setScalar(Math.max(gs, 1e-4));
      gemMat.emissiveIntensity = .1 + 1.1 * (1 - flashK) * (done ? 1 : 0);
      edgeMat.opacity = done ? lerp(.95, .55, flashK) : .38; edgeMat.color.copy(done ? col.copy(C.white).lerp(C.done, .25 + .5 * flashK) : C.vio);
      edges.scale.setScalar(1.012 / Math.max(1e-3, (1 - io(ship)))); /* the blueprint stays behind when the solid ships */
      edges.position.y = -ship * ship * 2.2 / Math.max(gs, 1e-3);

      /* curves */
      for (let i = 0; i < NW; i++) { const k = i * 3, r = Math.floor(i / COLS), ck = ckOf(i), kk = ck * 3;
        tmp2.set(WP[k], WP[k + 1], WP[k + 2]); tmp3.set(CKP[kk] + (r - 1) * .26, CKP[kk + 1] + .8 * BS, CKP[kk + 2]);
        setC(cA + i, PL, (PL.x + tmp2.x) / 2, (PL.y + tmp2.y) / 2 + .7 - r * .55, (PL.z + tmp2.z) / 2 + 4 + r * .6, tmp2);
        setC(cB + i, tmp2, (tmp2.x + tmp3.x) / 2 + (hash(i, 31) - .5) * 1.6, (tmp2.y + tmp3.y) / 2 - .4, (tmp2.z + tmp3.z) / 2 + 2.6 + hash(i, 32) * 1.6, tmp3);
        setC(cD + i, tmp3, (tmp2.x + tmp3.x) / 2 + 2.6, (tmp2.y + tmp3.y) / 2 + .5, (tmp2.z + tmp3.z) / 2 - 2.2, tmp2);
        hiU[cA + i] = hiU[cB + i] = hiU[cD + i] = -1; }
      tmp3.set(G.x, G.y + GS * 1.05, G.z);
      for (let k = 0; k < NC; k++) { tmp2.set(CKP[k * 3], CKP[k * 3 + 1] + .8 * BS, CKP[k * 3 + 2]); setC(cC + k, tmp2, RC.x, RC.y - .1, RC.z, tmp3); hiU[cC + k] = -1; }

      /* workers, their packets, and what each checker is doing */
      let queued = 0, working = 0, checked = 0, sentBack = 0, landed = 0;
      for (let i = 0; i < NW; i++) {
        const k = i * 3, wx = WP[k], wy = WP[k + 1], wz = WP[k + 2], r = Math.floor(i / COLS), ord = ordOf(i), ck = ckOf(i), kk = ck * 3;
        const d = eD[i], a = eA[i], rr = eR[i], k1 = eK1[i], v1 = eV1[i], bn = eBn[i], b1 = eB1[i], r2 = eR2[i], k2 = eK2[i], vf = eVF[i], land = eL[i];
        const heat = Math.max(win(c, a, rr, .22, .4), bn ? win(c, b1, r2, .22, .4) : 0), ver = seg(c, vf, vf + .45) * (1 - reset);
        const fl = Math.max(c >= a ? 1 - seg(c, a, a + .55) : 0, bn && c >= b1 ? 1 - seg(c, b1, b1 + .55) : 0);
        if (c < d) queued++; if ((c >= a && c < rr) || (bn && c >= b1 && c < r2)) working++; if (c >= vf) checked++; if (bn && c >= v1) sentBack++; if (c >= land) landed++;
        const pop = back(seg(t, .25 + ord * .035, .7 + ord * .035));
        /* body */
        eu.set(T * .35 + i, T * .5 + i * 2.1, 0); q.setFromEuler(eu);
        put(workers, i, wx, wy, wz, q, pop * (1 + .1 * heat * Math.sin(T * 9 + i) + .3 * fl));
        col.copy(C.idle).lerp(C.live, heat).lerp(C.white, fl * .45); workers.setColorAt(i, col);
        /* status ring: steel idle, gold and fast while working, mint once its result is verified */
        const spun = clamp(c - a, 0, rr - a) + (bn ? clamp(c - b1, 0, r2 - b1) : 0);
        q2.setFromAxisAngle(ZA, -(T * .45 + i * 1.3 + spun * 5.2)); eu.set((hash(i, 41) - .5) * .9, (hash(i, 42) - .5) * .9, 0); q.setFromEuler(eu); q.premultiply(camera.quaternion).multiply(q2);
        put(arcs, i, wx, wy, wz, q, pop * (1 + .12 * heat));
        col.copy(C.vio).multiplyScalar(.8).lerp(C.live, heat).lerp(C.done, ver); arcs.setColorAt(i, col);
        mixS(mixS(S.ind, S.live, heat, sc3), S.done, ver * (1 - heat), sc3);
        pt(oW + i, wx, wy, wz, (1.5 + 2.1 * heat + 1.2 * fl + .5 * ver) * BS * pop, sc3, .3 + .5 * heat + .5 * fl + .12 * ver);
        burst(i, wx, wy, wz, c >= b1 && bn ? (c - b1) / .8 : (c - a) / .8, .45 * BS, 1.3 * BS, C.live, .9);

        /* packet: where is this agent's piece of the job right now? */
        let vis = 0, u = -1, cur = -1, pc = S.pale, size = 1, dock = 0, flying = 0;
        if (c < d) { vis = back(seg(c, .3 + ord * .012, .75 + ord * .012)); orbit(i, T, vis, pk); pc = S.vio; size = .85; }
        else if (c < a) { u = io((c - d) / TA); cur = cA + i; flying = 1; }
        else if (c < rr) vis = 0;
        else if (c < k1) { u = io((c - rr) / TB); cur = cB + i; pc = S.live; flying = 1; }
        else if (c < v1) { dock = 1; pc = S.live; }
        else if (bn && c < b1) { u = io((c - v1) / TD); cur = cD + i; pc = S.live; flying = 1; }
        else if (bn && c < r2) vis = 0;
        else if (bn && c < k2) { u = io((c - r2) / TB); cur = cB + i; pc = S.live; flying = 1; }
        else if (bn && c < vf) { dock = 1; pc = S.live; }
        else if (c < land) { /* verified: through the ring and down to its facet on the turning solid */
          const f = eF[i]; tmp2.set(FC[f * 3], FC[f * 3 + 1], FC[f * 3 + 2]).multiplyScalar(gs).applyQuaternion(gemG.quaternion).add(gemG.position);
          tmp3.set(CKP[kk] + (r - 1) * .26, CKP[kk + 1] + .8 * BS, CKP[kk + 2]); setC(cE + i, tmp3, RC.x, RC.y - .1, RC.z, tmp2);
          u = sm((c - vf) / TC); cur = cE + i; pc = S.done; flying = 1; hiU[cC + ck] = u; hiC[cC + ck] = S.done; }
        const dx = CKP[kk] + (r - 1) * .26, dy = CKP[kk + 1] + .8 * BS, dz = CKP[kk + 2];
        if (dock) { vis = 1; pk.set(dx, dy + Math.sin(T * 14 + i) * .03, dz); size = 1.15 + .2 * Math.sin(T * 12 + i); }
        ckBusy[ck] = Math.max(ckBusy[ck], win(c, k1, v1, .2, .25), bn ? win(c, k2, vf, .2, .25) : 0);
        if (c >= v1 && c - v1 < ckAge[ck]) { ckAge[ck] = c - v1; ckType[ck] = bn ? 2 : 1; }
        if (bn && c >= vf && c - vf < ckAge[ck]) { ckAge[ck] = c - vf; ckType[ck] = 1; }
        if (flying) { vis = 1; bez(cur, u, pk);
          if (cur === cA + i) { orbit(i, n * CY + d, 1, orbP); pk.lerp(orbP, 1 - sm(u / .35)); }
          if (cur < NDRAW) { hiU[cur] = u; hiC[cur] = pc; } }
        const sp = flying ? sm(u / .22) : 0;
        for (let m = 0; m < TR; m++) { const um = u - (m + 1) * .045, j = oTr + i * TR + m;
          if (!flying || um <= 0) { pSize[j] = 0; continue; }
          bez(cur, um, tmp2); if (cur === cA + i) tmp2.lerp(orbP, 1 - sm(um / .35));
          pt(j, tmp2.x, tmp2.y, tmp2.z, (.95 - m * .13) * BS * sp, pc, (.75 - m * .12) * sp); }
        eu.set(T * 2.3 + i, T * 1.7 + i * .7, 0); q.setFromEuler(eu);
        put(packets, i, pk.x, pk.y, pk.z, q, vis * size);
        col.setRGB(pc[0], pc[1], pc[2], THREE.SRGBColorSpace).lerp(C.white, .25); packets.setColorAt(i, col);
        pt(oPk + i, pk.x, pk.y, pk.z, vis ? (flying ? lerp(.8, 2.1, sp) : dock ? 1.4 : .7) * BS * size : 0, pc, flying ? lerp(.6, .95, sp) : .6);
      }

      /* the next job arriving at the planner near the end of the cycle */
      const inb = seg(c, CY - 1.5, CY - .15), inbK = inb > 0 && inb < 1 ? 1 : 0;
      tmp2.set(PL.x - 7, PL.y + 4.5, PL.z + 6).lerp(PL, ease(inb)); eu.set(T * 2, T * 1.3, 0); q.setFromEuler(eu);
      put(packets, NW, tmp2.x, tmp2.y, tmp2.z, q, inbK * 2.6); packets.setColorAt(NW, C.pale);
      pt(oPk + NW, tmp2.x, tmp2.y, tmp2.z, inbK * 3.2 * BS, S.pale, .9);

      /* planner: turning core in three gimbals, pulsing while it plans and on every dispatch */
      const planning = Math.max(win(c, 0, 1.2, .1, .4), seg(c, CY - .3, CY)), dispK = c > T0 && c < T0 + NW * DT ? Math.pow(1 - ((c - T0) / DT) % 1, 2) : 0;
      const pp = back(seg(t, .05, .6));
      planner.position.copy(PL); planner.rotation.set(T * .31, T * .43, 0); planner.scale.setScalar(pp * (1 + .1 * planning * Math.sin(T * 10) + .07 * dispK));
      planner.material.emissiveIntensity = .03 + .6 * planning + .3 * dispK;
      for (let m = 0; m < 3; m++) { eu.set(T * (.5 + .17 * m) + m * 1.3, T * (.36 + .13 * m) + m * 2.1, 0); q.setFromEuler(eu);
        put(gyros, m, PL.x, PL.y, PL.z, q, pp * (1.2 + m * .24) * BS); gyros.setColorAt(m, m === 0 ? C.pale : m === 1 ? C.vio : C.idle); }
      for (let m = 0; m < 3; m++) burst(NW + NC + m, PL.x, PL.y, PL.z, (c - .05 - m * .38) / 1.1, .9 * BS, 3 * BS, C.vio, .7);
      pt(oX, PL.x, PL.y, PL.z, (5.5 + 3 * planning + 1.2 * dispK) * BS * pp, S.vio, .42 + .4 * planning + .2 * dispK);
      pt(oX + 1, PL.x, PL.y, PL.z, 2.2 * BS * pp, S.pale, .35 + .3 * planning);

      /* checkers: diamonds on the ring; the square frame lifts over a docked result and spins while it scans */
      for (let k = 0; k < NC; k++) { const x = CKP[k * 3], y = CKP[k * 3 + 1], z = CKP[k * 3 + 2], busy = ckBusy[k], vk = 1 - seg(ckAge[k], 0, .7), vc = ckType[k] === 2 ? C.live : C.done;
        const pop = back(seg(t, .8 + k * .05, 1.3 + k * .05)), shake = ckType[k] === 2 ? Math.sin(ckAge[k] * 40) * .07 * vk : 0;
        eu.set(0, T * .6 + k, 0); q.setFromEuler(eu); put(checkers, k, x + shake, y, z, q, pop * (1 + .22 * vk), pop * 1.4 * (1 + .22 * vk), pop * (1 + .22 * vk));
        col.copy(C.vio).lerp(vc, vk * .85); checkers.setColorAt(k, col);
        q2.setFromAxisAngle(ZA, Math.PI / 4 + T * .25 + k + busy * T * 5); q.copy(camera.quaternion).multiply(q2);
        put(frames, k, x, y + .8 * BS * sm(busy), z, q, pop * (1 - .3 * sm(busy) + .25 * vk));
        col.copy(C.vio).lerp(C.live, busy * .9).lerp(vc, vk); frames.setColorAt(k, col);
        burst(NW + k, x, y + .8 * BS, z, ckAge[k] / .75, .3 * BS, 1.35 * BS, vc, 1.1);
        mixS(S.vio, ckType[k] === 2 ? S.live : S.done, vk, sc3); pt(oCk + k, x, y + .4 * BS * (busy + vk > 0 ? 1 : 0), z, (1.5 + 1.6 * vk + .7 * busy) * BS * pop, sc3, .26 + .6 * vk + .2 * busy); }
      ringMat.color.copy(C.vio).lerp(C.done, done ? .7 * (1 - reset) : 0);

      /* the solid's facets: each lands, flashes pearl, settles mint; gaps close when the last one is in */
      const gap = lerp(.9, 1, ease(seg(c, cDone, cDone + .5)));
      for (let f = 0; f < NF; f++) { const land = eL[owner[f]], kf = back(seg(c, land - .05, land + .4)) * gap, w = c >= land ? Math.max(1 - seg(c, land + .1, land + 1), .8 * (1 - flashK) * (done ? 1 : 0)) : 1;
        col.copy(C.done).lerp(C.white, w * .85);
        for (let v = 0; v < 3; v++) { const o = f * 9 + v * 3;
          gemPos[o] = FC[f * 3] + (FV[o] - FC[f * 3]) * kf; gemPos[o + 1] = FC[f * 3 + 1] + (FV[o + 1] - FC[f * 3 + 1]) * kf; gemPos[o + 2] = FC[f * 3 + 2] + (FV[o + 2] - FC[f * 3 + 2]) * kf;
          gemCol[o] = col.r; gemCol[o + 1] = col.g; gemCol[o + 2] = col.b; } }
      gemGeo.attributes.position.needsUpdate = true; gemGeo.attributes.color.needsUpdate = true;
      const fill = landed / NF * (1 - ship);
      pt(oX + 2, gemG.position.x, gemG.position.y, gemG.position.z - .4, (2 + 6 * fill + 3 * (done ? 1 - flashK : 0)) * GS, S.done, (.12 + .34 * fill + .5 * (done ? 1 - flashK : 0)) * (1 - ship));
      pt(oX + 3, G.x, G.y, G.z, 3.5 * GS, S.vio, .16);
      for (let m = 0; m < 3; m++) burst(NW + NC + 3 + m, G.x, G.y, G.z, (c - cDone - m * .2) / 1.3, GS * .9, GS * (2.5 + m * .7), C.done, 1.2);
      burst(NW + NC + 6, G.x, G.y + ship * ship * 2.2, G.z, (c - SHIP - .5) / 1, GS * .2, GS * 2.2, C.done, 1);
      for (let s = 0; s < NSP; s++) { const kS = seg(c, cDone, cDone + 1.25), a = hash(s, 51) * Math.PI * 2, e2 = (hash(s, 52) - .5) * 2.2, R = GS * (1 + (1.6 + hash(s, 53) * 2.2) * ease(kS));
        pt(oSp + s, G.x + Math.cos(a) * Math.cos(e2) * R, G.y + Math.sin(e2) * R, G.z + Math.sin(a) * Math.cos(e2) * R, kS > 0 && kS < 1 ? (.5 + hash(s, 54) * .5) * (1 - kS) * BS : 0, S.done, 1); }

      /* dust: a few crisp motes at different depths, so the camera drift reads as parallax */
      for (let i = 0; i < ND; i++) pt(oDust + i, dust[i * 3], dust[i * 3 + 1] + Math.sin(now * .2 + i) * .15, dust[i * 3 + 2], .07 + .05 * hash(i, 61), i % 4 ? S.ind : S.vio, .5 + .3 * Math.sin(now * .7 + i * 2.3));
      ptGeo.attributes.position.needsUpdate = true; ptGeo.attributes.aCol.needsUpdate = true; ptGeo.attributes.aSize.needsUpdate = true;

      /* lines: dispatch fan, result weave, bounce arcs (only while in use), ring-to-solid funnel, tier rails */
      lv = 0; const glowAll = 1 + .7 * (done ? 1 - flashK : 0);
      for (let i = 0; i < NW; i++) { const ord = ordOf(i), ver = seg(c, eVF[i], eVF[i] + .6) * (1 - reset), bn = eBn[i];
        strand(cA + i, S.ind, .3 * glowAll, seg(t, .45 + ord * .03, 1.1 + ord * .03));
        strand(cB + i, mixS(S.ind, S.done, ver, sc3), (.27 + .12 * ver) * glowAll, seg(t, 1.2 + ord * .02, 2 + ord * .02));
        strand(cD + i, S.live, bn ? .55 * win(c, eV1[i] - .1, eB1[i] + .5, .25, .5) : 0, 1); }
      for (let k = 0; k < NC; k++) strand(cC + k, mixS(S.vio, S.done, done ? 1 - reset : 0, sc3), .3 * glowAll, seg(t, 1.9 + k * .03, 2.6 + k * .03));
      for (let r = 0; r < 3; r++) for (let j = 0; j < COLS - 1; j++) { const rv = seg(t, .4 + j * .06, .8 + j * .06);
        for (let e = 0; e < 2; e++) { const i = (r * COLS + j + e) * 3, k = lv * 3, f = fogOf(WP[i + 2]) * .2 * rv;
          lPos[k] = WP[i]; lPos[k + 1] = WP[i + 1]; lPos[k + 2] = WP[i + 2]; lCol[k] = S.vio[0] * f; lCol[k + 1] = S.vio[1] * f; lCol[k + 2] = S.vio[2] * f; lv++; } }
      lineGeo.attributes.position.needsUpdate = true; lineGeo.attributes.aCol.needsUpdate = true;

      workers.instanceMatrix.needsUpdate = arcs.instanceMatrix.needsUpdate = checkers.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = gyros.instanceMatrix.needsUpdate = packets.instanceMatrix.needsUpdate = bursts.instanceMatrix.needsUpdate = true;
      workers.instanceColor.needsUpdate = arcs.instanceColor.needsUpdate = checkers.instanceColor.needsUpdate = frames.instanceColor.needsUpdate = gyros.instanceColor.needsUpdate = packets.instanceColor.needsUpdate = bursts.instanceColor.needsUpdate = true;

      /* live readout: the same counters that drive the picture */
      const ph = c < T0 + TA ? 0 : checked === 0 ? 1 : c < cDone ? 2 : c < SHIP ? 3 : 4, key = ph * 10000 + (ph === 0 ? queued : ph === 1 ? working : ph === 2 ? checked : 0) * 100 + (ph === 2 || ph === 3 ? sentBack : 0);
      if (key !== capK && PF.heroCap) { capK = key;
        PF.heroCap(ph === 0 ? `${NW} agents, ${queued} tasks waiting` : ph === 1 ? `${NW} agents, ${working} working`
          : ph === 2 ? `${NW} agents, ${checked} checked, ${sentBack} sent back` : ph === 3 ? `All ${NW} checked, ${sentBack} redone, job done` : `${NW} agents, next job arriving`); }

      renderer.render(scene, camera);
    }

    function resize(w, h) {
      const asp = w / h, m = asp < .9 ? 'm' : 'd', hw = HH * asp;
      if (m !== mode) layout(m);
      camera.aspect = asp; camera.updateProjectionMatrix();
      if (m === 'd') { WS = Math.min(1, hw / 15.15); world.position.set(asp > 1.6 ? (hw - 15.15) * .8 : hw - 15.15 * WS, (1 - WS) * HH * .9, 0); }
      else { WS = Math.min(hw * 1.86 / 13, HH * .78 / 10.4); world.position.set(-.1 * WS, HH * .5, 0); }
      world.scale.setScalar(WS);
      ptU.uScale.value = h * renderer.getPixelRatio() / (2 * Math.tan(FOV * Math.PI / 360)) * WS;
    }
    layout(ctx.w / ctx.h < .9 ? 'm' : 'd'); resize(ctx.w, ctx.h);
    return { frame, resize };
  }
});
