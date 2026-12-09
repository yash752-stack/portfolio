/* THE WORLD: one small star system that the whole site lives in.
   The planner core ("how") sits on a deck above the system's star. Every project is its own kind of planet on the orbit around it,
   with an outpost deck on a short pylon where the project's small object stands.
   Gold dotted light lanes carry work out of the star to every outpost; faint steel transfer orbits join projects that share a technique.
   The camera flies between worlds; the page opens a station's panel when the camera arrives.

   PF.world.init(canvas, data, labels, reduce, state) -> { screenOf(id), hover(id), seen(id), onPick(fn) } or null
   state = { p, map, focus, dim } is owned by the page and read here every frame: p = scroll position in stops (0 = home, i = station i-1)
   data = { stations:[{id, slot}], links:[[a, b, reason]], groups:[{slot}] }   slot -1 = centre, 0..15 = place on the orbit
   labels = { id: element }, positioned here every frame.
   Object contract: an object group's origin is the station position; objects stand on a flat deck at y = 0.3, radius ~1.3 (1.7x for the core).
   Planet geometry stays below y = 0.2 under that deck, and outside a cylinder of radius 1.4 (core 2.3) above it.
   Colour (PALETTE.md): ink space, graphite/steel/pearl surfaces; gold = flowing / in focus / the star, mint = visited. No other hue.
   Surfaces are procedural shaders (value noise, fbm, cells), lit by a camera-relative key plus a thin limb light from the star.
   Glow: the scene renders to a half-float target, a two-level bloom is added, then ACES + sRGB + a faint vignette.
   Bloom is off on phones, switches itself off for the session if frames average over ~24 ms, and ?fx=off|on forces it. */
(function () {
  'use strict';
  const PF = window.PF = window.PF || {};
  PF.world = { init(canvas, data, labels, reduce, state) {
    const THREE = window.THREE; if (!THREE) return null;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    const fxq = new URLSearchParams(location.search).get('fx');
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
    const io = t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    /* palette: IND graphite, VIO steel, PALE pearl, DARK slate, LIVE gold, DONE mint, NIGHT ink (+ GOLD_HI, COAL, SEAM) */
    const IND = 0x3A4152, VIO = 0x8A93A6, PALE = 0xE8ECF4, LIVE = 0xFFB84D, DONE = 0x3FE0A5, DARK = 0x1A1D27, NIGHT = 0x08090D;
    const GOLD_HI = 0xFFE2A8, COAL = 0x11131A, SEAM = 0x2A2F3D;
    const cVio = new THREE.Color(VIO), cLive = new THREE.Color(LIVE), cDone = new THREE.Color(DONE), cInd = new THREE.Color(IND), cPale = new THREE.Color(PALE), cHi = new THREE.Color(GOLD_HI);
    const R = 13, SLOT = Math.PI * 2 / 16, FOV = 30;
    const sin = Math.sin, cos = Math.cos, PI = Math.PI;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(NIGHT);
    scene.fog = new THREE.Fog(NIGHT, 40, 120);
    const camera = new THREE.PerspectiveCamera(FOV, 1, .5, 800);

    /* environment: a tiny studio of glowing panels (big soft pearl key overhead, a warm gold strip low on one side, a dim cool fill),
       prefiltered once. Every MeshStandardMaterial reflects it, so dark metal reads as glossy instead of flat. */
    (function () {
      const es = new THREE.Scene(), pg = new THREE.PlaneGeometry(1, 1);
      const panel = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
        m.scale.set(w, h, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
      panel(PALE, 2.6, 9, 6, 1.5, 7, 3.5);       /* key: large, soft, above and in front */
      panel(PALE, .9, 14, 2.2, 0, 9, -2);         /* top light bar, gives long highlights on top faces */
      panel(LIVE, .6, 9, .4, -7, 1.6, -3);      /* warm strip low on the left-back: the gold rim on edges */
      panel(VIO, .35, 8, 6, 7, 2.5, -4);          /* cool dim fill */
      panel(SEAM, .5, 30, 30, 0, -6, 0);          /* a faint floor bounce so undersides are not pure black */
      /* a dim horizon band all round: every vertical face gets a soft line of light, whichever way it faces */
      es.add(new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 3.5, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(.22), side: THREE.BackSide })));
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(es, .035).texture; pm.dispose();
      es.traverse(o => { if (o.material) o.material.dispose(); }); pg.dispose();
    })();
    /* light: neutral key, a subtle warm rim and a cool fill that keep their angle to the camera */
    scene.add(new THREE.HemisphereLight(PALE, NIGHT, .55), new THREE.AmbientLight(0xffffff, .12));
    const key = new THREE.DirectionalLight(0xF4F6FA, 2.4), rim = new THREE.DirectionalLight(0xFFC98A, 1.5), fill = new THREE.DirectionalLight(VIO, .5);
    scene.add(key, rim, fill);

    /* soft glow dot, drawn once */
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 1], [.2, .75], [.5, .18], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(255,255,255,${a})`));
    g2.fillStyle = '#000'; g2.fillRect(0, 0, 64, 64); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(cv);

    /* ---------- small builders ---------- */
    /* T.M: neutral colours become metal whose gloss rises as they darken (dark graphite = crisp highlights),
       pearl is a satin paint, and the two light colours (gold, mint) get a little self-glow so they feed the bloom. */
    const shared = {}, hsl = {};
    const stdFor = (c, own) => {
      const col = new THREE.Color(c); col.getHSL(hsl);
      const lit = hsl.s > .45 && hsl.l > .3, L = hsl.l;
      const m = new THREE.MeshStandardMaterial({ color: col, flatShading: true,
        metalness: lit ? 0 : lerp(.72, .08, clamp((L - .05) / .8, 0, 1)), roughness: lit ? .35 : lerp(.26, .46, clamp(L / .9, 0, 1)), envMapIntensity: lit ? .6 : 1.15 });
      if (lit && !own) { m.emissive.copy(col); m.emissiveIntensity = .35; }
      return m;
    };
    const M = (c, own) => own ? stdFor(c, true) : (shared[c] || (shared[c] = stdFor(c, false)));
    const add = (g, geo, c, x, y, z, own) => { const m = new THREE.Mesh(geo, typeof c === 'number' ? M(c, own) : c); m.position.set(x, y, z); g.add(m); return m; };
    const box = (g, w, h, d, x, y, z, c, own) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, own);
    const ball = (g, r, x, y, z, c, own) => add(g, new THREE.SphereGeometry(r, 14, 10), c, x, y, z, own);
    const ring = (g, r, tube, x, y, z, c) => add(g, new THREE.TorusGeometry(r, tube, 6, 56), new THREE.MeshBasicMaterial({ color: c }), x, y, z);

    const T = { THREE, M, add, box, ball, ring, glowTex, clamp, lerp, io, C: { IND, VIO, PALE, LIVE, DONE, DARK, NIGHT, GOLD_HI, COAL, SEAM } };
    /* fallback objects (the real ones come from world-objects-a/-b via PF.worldObj). Returns a per-frame function. */
    const OBJ = {
      how(g) { const core = add(g, new THREE.IcosahedronGeometry(1, 0), IND, 0, 2.1, 0);
        const rs = [0, 1, 2].map(() => ring(g, 1.6, .016, 0, 2.1, 0, VIO));
        return n => { core.rotation.set(n * .23, n * .4, 0); core.scale.setScalar(1 + .04 * sin(n * 2)); rs.forEach((r, i) => r.rotation.set(n * (.3 + i * .17) + i, n * (.21 + i * .1), 0)); }; },
      classroom(g) { add(g, new THREE.CylinderGeometry(.05, .05, 1), VIO, 0, .8, 0);
        const head = new THREE.Group(); head.position.y = 1.42; g.add(head);
        box(head, .95, .38, .42, 0, 0, 0, PALE); box(head, 1.05, .05, .5, .02, .22, 0, IND);
        const lens = add(head, new THREE.CylinderGeometry(.15, .15, .2, 16), DARK, .55, 0, 0); lens.rotation.z = PI / 2;
        const rec = ball(head, .07, -.3, .06, .23, LIVE);
        return n => { head.rotation.y = sin(n * .6) * .7; head.rotation.z = -.16; rec.visible = (n * 1.4) % 1 < .6; }; },
      callai(g) { const bars = [0, 1, 2, 3, 4, 5, 6].map(i => box(g, .13, 1, .13, (i - 3) * .21, 1, 0, i % 2 ? VIO : PALE));
        return n => bars.forEach((b, i) => { const h = .22 + .95 * Math.abs(sin(n * 2.1 + i * .8)); b.scale.y = h; b.position.y = .55 + h / 2; }); },
      voicekb(g) { const a = add(g, new THREE.OctahedronGeometry(.36, 0), VIO, -.5, 1.25, 0), b = add(g, new THREE.OctahedronGeometry(.36, 0), PALE, .5, 1.25, 0);
        const r = ring(g, .98, .018, 0, 1.25, 0, VIO); r.rotation.x = PI / 2; const ok = ball(g, .15, 0, 1.25, 0, DONE);
        return n => { const k = sin(n * 1.3); a.position.x = -.5 - .1 * k; b.position.x = .5 + .1 * k; a.rotation.y = n; b.rotation.y = -n; ok.scale.setScalar(.01 + clamp(-k, 0, 1)); }; },
      eyeside(g) { const e = new THREE.Group(); e.position.y = 1.3; g.add(e);
        const o = ring(e, .62, .05, 0, 0, 0, PALE); o.scale.y = .62; const iris = ball(e, .27, 0, 0, 0, IND), pup = ball(e, .12, 0, 0, .2, DARK);
        return n => { iris.position.x = pup.position.x = sin(n * .9) * .22; }; },
      finrag(g) { const s = [0, 1, 2, 3].map(i => { const m = box(g, .9, .07, 1.15, 0, .62 + i * .2, 0, i % 2 ? VIO : PALE); m.rotation.y = i * .14; return m; });
        const q = ball(g, .09, 0, 0, 0, LIVE);
        return n => { s[3].position.y = 1.3 + .1 * sin(n * 1.5); q.position.set(cos(n * 1.2) * .85, 1.05 + .3 * sin(n * .7), sin(n * 1.2) * .85); }; },
      focusguard(g) { box(g, .62, 1.15, .09, 0, 1.28, 0, DARK); box(g, .5, .95, .02, 0, 1.28, .055, PALE); const r = ring(g, .86, .028, 0, 1.28, 0, VIO);
        return n => { r.rotation.y = n * .9; }; },
      vektor(g) { box(g, 1.5, .06, 1.2, 0, .5, 0, DARK); box(g, .9, .55, .7, 0, .8, 0, PALE);
        const roof = add(g, new THREE.ConeGeometry(.74, .42, 4), VIO, 0, 1.29, 0); roof.rotation.y = PI / 4; roof.scale.z = .8; const s = ball(g, .11, 0, 0, 0, PALE);
        return n => { const a = n * .5; s.position.set(cos(a) * 1.15, 1.25 + Math.abs(sin(a)) * .75, -.2); }; },
      jobhunter(g) { const fm = stdFor(VIO, true); fm.side = THREE.DoubleSide; const f = add(g, new THREE.ConeGeometry(.75, .85, 6, 1, true), fm, 0, 1.35, 0); f.rotation.x = PI;
        add(g, new THREE.CylinderGeometry(.09, .09, .34, 8), VIO, 0, .78, 0); const drops = [0, 1, 2].map(() => ball(g, .09, 0, 0, 0, PALE)); const out = ball(g, .12, 0, .5, 0, DONE);
        return n => { drops.forEach((d, i) => { const k = (n * .45 + i / 3) % 1; d.position.set(sin(i * 2.1) * .3 * (1 - k), 2.3 - k * .95, cos(i * 2.1) * .3 * (1 - k)); d.scale.setScalar(k < .9 ? 1 : .01); }); out.scale.setScalar(.6 + .4 * Math.abs(sin(n * 1.4))); }; },
      renewal(g) { const c = new THREE.Group(); c.position.y = 1.3; g.add(c);
        const d = add(c, new THREE.CylinderGeometry(.62, .62, .1, 28), PALE, 0, 0, 0); d.rotation.x = PI / 2; ring(c, .64, .045, 0, 0, 0, IND);
        const h1 = new THREE.Group(), h2 = new THREE.Group(); h1.position.z = h2.position.z = .075; c.add(h1, h2); box(h1, .05, .44, .03, 0, .2, 0, DARK); box(h2, .06, .3, .03, 0, .13, 0, DARK);
        const bell = ball(g, .1, 0, 2.2, 0, LIVE);
        return n => { h1.rotation.z = -n * 1.2; h2.rotation.z = -n * .1; bell.scale.setScalar((n % 4) < .9 ? 1 + .5 * Math.abs(sin(n * 9)) : .01); }; },
      camview(g) { const tiles = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) tiles.push(box(g, .34, .24, .06, (c - 1) * .4, .78 + r * .3, 0, IND, true));
        return n => { const k = (Math.floor(n * .8) * 5) % 9; tiles.forEach((t, i) => t.material.color.set(i === k ? LIVE : i % 2 ? IND : DARK)); }; },
      cardcheck(g) { const cards = [0, 1, 2, 3, 4].map(i => box(g, .22, .36, .05, (i - 2) * .3, 1.15, 0, PALE, true));
        return n => { const p = (n * .8) % 7; cards.forEach((c, i) => { c.material.color.set(p > i + 1 ? DONE : p > i ? LIVE : PALE); c.position.y = 1.15 + (p > i && p <= i + 1 ? .12 : 0); }); }; },
      decks(g) { const s = [DARK, VIO, PALE].map((c, i) => box(g, 1, .62, .03, 0, 1.15 + i * .05, (i - 1) * .22, c));
        return n => s.forEach((m, i) => { m.rotation.y = (i - 1) * (.2 + .12 * sin(n * .8)); }); },
      catbook(g) { const L = new THREE.Group(), Rr = new THREE.Group(); L.position.y = Rr.position.y = 1.05; g.add(L, Rr);
        box(L, .56, .05, .82, -.28, 0, 0, PALE); box(Rr, .56, .05, .82, .28, 0, 0, PALE); box(g, .07, .07, .82, 0, 1.03, 0, VIO); const pg = new THREE.Group(); pg.position.y = 1.08; g.add(pg); box(pg, .5, .015, .76, .25, 0, 0, VIO);
        return n => { const a = .26 + .1 * sin(n * .9); L.rotation.z = -a; Rr.rotation.z = a; pg.rotation.z = a + (PI - 2 * a) * io(((n * .35) % 1) * 1.6); }; },
      hire(g) { const o = add(g, new THREE.OctahedronGeometry(.7, 0), LIVE, 0, 1.6, 0); const r = ring(g, 1.08, .022, 0, 1.6, 0, LIVE);
        return n => { o.rotation.y = n * .7; o.position.y = 1.6 + .12 * sin(n * 1.3); r.rotation.set(PI / 2 + .3 * sin(n * .6), n * .4, 0); }; }
    };


    /* ---------- shared helpers ---------- */
    const D2R0 = PI / 180;
    const addMat = o => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }, o));
    const inst = (geo, mat, n, order) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; if (order) m.renderOrder = order; scene.add(m); return m; };
    const metal = (c, mt, rg) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, metalness: mt, roughness: rg, envMapIntensity: 1.2 });
    const v = new THREE.Vector3(), v2 = new THREE.Vector3(), dum = new THREE.Object3D();

    /* ---------- shaders: shared noise ---------- */
    const NOISE = `
      vec3 gCell;
      float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1., 0., 0.)), f.x), mix(h31(i + vec3(0., 1., 0.)), h31(i + vec3(1., 1., 0.)), f.x), f.y),
                   mix(mix(h31(i + vec3(0., 0., 1.)), h31(i + vec3(1., 0., 1.)), f.x), mix(h31(i + vec3(0., 1., 1.)), h31(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
      const mat3 RT = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
      float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = RT * p * 2.03; a *= .5; } return s / .97; }
      float fbm3(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * vn(p); p = RT * p * 2.03; a *= .5; } return s / .875; }
      vec3 vor(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.; gCell = i;
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec3 g = vec3(float(x), float(y), float(z)), c = i + g, r = g + vec3(h31(c), h31(c + 17.1), h31(c + 41.7)) - f; float d = dot(r, r);
          if (d < d1) { d2 = d1; d1 = d; id = h31(c + 7.3); gCell = c; } else if (d < d2) d2 = d; }
        return vec3(sqrt(d1), sqrt(d2), id); }
      vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
      vec3 rotA(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
    `;
    const OUT = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    `;
    const VS_W = `varying vec3 vP, vN, vW;
      void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        vN = normalize((vec4(normalMatrix * normal, 0.) * viewMatrix).xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
    /* one surface shader, fourteen surfaces: uKind picks the recipe, uC0..uC2 are the planet's dark / mid / light neutrals */
    const FS_PLANET = `
      uniform float uTime, uKind, uBump, uFogN, uFogF;
      uniform vec3 uC0, uC1, uC2, uRim, uKey, uSun, uSeed, uSpot, uFogC, uGold, uGoldHi;
      varying vec3 vP, vN, vW;
      ${NOISE}
      vec3 ramp(float h){ h = clamp(h, 0., 1.); return h < .5 ? mix(uC0, uC1, h * 2.) : mix(uC1, uC2, h * 2. - 1.); }
      float crater(vec3 x){ vec3 i = floor(x), f = fract(x); float hh = 0.;   /* every crater in reach adds its own bowl and rim: no seams at cell borders */
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) { vec3 g = vec3(float(k), float(y), float(z)), c = i + g; float id = h31(c + 7.3); if (id < .4) continue;
          float e = length(g + vec3(h31(c), h31(c + 17.1), h31(c + 41.7)) - f) / (.22 + .28 * id); if (e < 1.7) hh += (e < 1. ? (e * e - 1.) * .8 : 0.) + .45 * exp(-pow((e - 1.) * 4.5, 2.)); }
        return hh; }
      vec3 bumpN(vec3 N, float hh){ vec3 dpx = dFdx(vW), dpy = dFdy(vW); float dhx = dFdx(hh), dhy = dFdy(hh);
        vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
        vec3 g = sign(det) * (dhx * r1 + dhy * r2); return normalize(abs(det) * N - g); }
      #define IS(n) (abs(uKind - n) < .5)
      void main(){
        vec3 p = normalize(vP), q = p + uSeed; float t = uTime, fw = length(fwidth(p)), af = smoothstep(.014, .004, fw), ab = smoothstep(.03, .008, fw);   /* af: fades detail finer than a pixel or two */
        vec3 Ng = normalize(vN), N = Ng, V = normalize(cameraPosition - vW), S = normalize(uSun - vW), L = normalize(uKey + S * .55);
        float dg = dot(Ng, L), h = 0., spec = 0., shin = 30., bk = uBump; vec3 alb = uC1, emi = vec3(0.), emiN = vec3(0.);
        if (IS(0.)) {            /* banded gas giant */
          vec3 r = rotY(p, t * .02 * sin(p.y * 6.)); float w = fbm(r * vec3(2., 5.5, 2.) + uSeed), lat = r.y + (w - .5) * .22;
          float b1 = .5 + .5 * sin(lat * 13. + 1.), b2 = .5 + .5 * sin(lat * 38. + w * 5.);
          h = b1 * .6 + b2 * .25 + w * .15; alb = ramp(h); spec = .06; shin = 12.;
        } else if (IS(1.)) {     /* storm world with one great oval storm */
          vec3 s0 = uSpot, e = normalize(cross(vec3(0., 1., 0.), s0)), nn = cross(s0, e), dv = p - s0;
          float dd = length(vec2(dot(dv, e) * .62, dot(dv, nn) * 1.15)), sr = .3, k = clamp(1. - dd / (sr * 1.7), 0., 1.);
          vec3 r = rotA(p, s0, k * k * 7. + t * .35 * k); r = rotY(r, t * .015 * sin(r.y * 5.));
          float w = fbm(r * vec3(2.4, 6.5, 2.4) + uSeed), lat = r.y + (w - .5) * .3, bands = .5 + .5 * sin(lat * 10. + w * 4.);
          h = mix(bands, w, .45) * .8;
          float inS = smoothstep(sr, sr * .55, dd), ring = exp(-pow((dd - sr) / .03, 2.));
          alb = mix(ramp(h), mix(uC1, uC2, w * 1.2), inS) * (1. - .45 * ring);
          vec3 v = vor(r * 6.); float ws = smoothstep(.18, .08, v.x) * step(.82, v.z); alb = mix(alb, uC2, ws * .7);
          h += inS * .3 + ws * .2; spec = .05;
        } else if (IS(2.)) {     /* ocean world: dark glossy sea, a few islands, swirling cloud */
          float isl = smoothstep(.6, .63, fbm(q * 2.3));
          vec3 r = rotY(p, t * .018), wq = r * 2.1; wq += 1.2 * vec3(fbm3(wq + 1.7), fbm3(wq + 9.2), fbm3(wq + 3.3));
          float cloud = smoothstep(.5, .74, fbm(wq * 1.4 + uSeed));
          alb = mix(mix(uC0, uC1, fbm3(q * 5.) * .8), mix(uC1, uC2, .35), isl); alb = mix(alb, uC2, cloud * .95);
          spec = (1. - cloud) * (1. - isl) * .9; shin = 70.; h = cloud * .35 + smoothstep(.55, .7, fbm(q * 2.3)) * .3;
        } else if (IS(3.)) {     /* ice world: polar caps and two scales of cracks */
          float n = fbm(q * 3.), cap = smoothstep(.6, .78, abs(p.y) + (n - .5) * .3);
          vec3 v = vor(q * 4. + (fbm3(q * 2.5) - .5) * 1.1); float e1 = v.y - v.x, cr = 1. - smoothstep(0., .045 + fwidth(e1), e1);
          vec3 v2 = vor(q * 10. + 5.); float e2 = v2.y - v2.x, cr2 = (1. - smoothstep(0., .035 + fwidth(e2), e2)) * smoothstep(.06, .02, fwidth(e2));
          float c = max(cr, cr2 * .55 * af) * (1. - cap * .8);
          alb = mix(mix(uC0, uC1, n), uC2, cap); alb = mix(alb, uC0 * .45, c * .8);
          h = n * .35 + cap * .25 - (1. - smoothstep(0., .14, e1)) * .4 * (1. - cap); spec = .45; shin = 45.;
        } else if (IS(4.)) {     /* continents and seas under thin cloud (the twin pair) */
          float land = smoothstep(.48, .53, fbm(q * 1.7)), m = fbm(q * 6.);
          alb = mix(uC0 * (.8 + .4 * fbm3(q * 8.)), mix(uC1, uC2, smoothstep(.4, .8, m)), land);
          float cl = smoothstep(.58, .8, fbm(rotY(p, t * .015) * 3. + uSeed + 3.)); alb = mix(alb, uC2, cl * .7);
          h = smoothstep(.42, .6, fbm(q * 1.7)) * (.3 + m * .6) + cl * .2; spec = (1. - land) * (1. - cl) * .55; shin = 50.;
        } else if (IS(5.)) {     /* cratered moon: maria and three sizes of crater */
          float n = fbm(q * 2.6), mare = smoothstep(.52, .62, fbm3(q * 1.3 + 4.));
          float cr = crater(q * 2.6) * .7 + crater(q * 6. + 3.) * .4 + crater(q * 14. + 9.) * .22 * af;
          h = n * .3 + cr; alb = mix(mix(uC1, uC2, clamp(n * 1.1 + cr * .35 - .25, 0., 1.)), uC0, mare * .75); spec = .04;
        } else if (IS(6.)) {     /* desert: long dune ridges in wide fields, dark mesas */
          float n = fbm(q * 2.); vec3 wq = q * 3. + (fbm3(q * 3.5) - .5) * 1.8;
          float dl = sin(dot(wq, vec3(.78, .35, .52)) * 11.), field = smoothstep(.3, .65, fbm3(q * 1.2 + 2.)) * af, crest = pow(1. - abs(dl), 4.);
          float mesa = smoothstep(.6, .68, fbm(q * 3.2 + 8.));
          alb = mix(uC1, uC2, clamp(n * .9, 0., 1.)) * (1. - .28 * (.5 - .5 * dl) * field); alb = mix(alb, uC2, crest * field * .45); alb = mix(alb, uC0, mesa * .75);
          h = n * .3 + (.5 + .5 * dl) * field * .22; spec = .03;
        } else if (IS(7.)) {     /* crystalline: faceted body, every cell its own facet, bright edges */
          vec3 Nf = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(Nf, Ng) < 0.) Nf = -Nf;
          vec3 v = vor(q * 2.6 + (fbm3(q * 2.) - .5) * .9); vec3 rv = vec3(h31(gCell), h31(gCell + 3.1), h31(gCell + 7.7)) - .5;
          N = normalize(Nf + rv * .8); float edge = (1. - smoothstep(0., .025 + fwidth(v.y - v.x), v.y - v.x)) * af;
          vec3 rf = reflect(-V, N); float env = smoothstep(.1, .9, rf.y) * .22 + pow(max(dot(rf, L), 0.), 24.) * .5;
          alb = mix(mix(uC0, uC1, .15 + .85 * v.z), uC2 * .85, step(.86, v.z)); emi = uC2 * (edge * .3 + env * (.4 + .6 * v.z)); spec = 1.8; shin = 120.; bk = 0.;
        } else if (IS(8.)) {     /* machined world: panels, grooves, an equatorial trench with running lights */
          float lon = atan(p.z, p.x), lat = asin(clamp(p.y, -1., 1.)), cl = max(cos(lat), .05);
          vec2 g = vec2(lon * 44. / 6.2832, lat * 7.), id = floor(g), f = fract(g);
          if (h31(vec3(id, 3.)) > .55) { g *= 2.; id = floor(g) + 100.; f = fract(g); }
          float ph = h31(vec3(id, 1.)), gl = min(min(f.x, 1. - f.x) * cl, min(f.y, 1. - f.y)), groove = (1. - smoothstep(.025, .07, gl)) * (.35 + .65 * af);
          float trench = 1. - smoothstep(.035, .05, abs(lat));
          alb = mix(mix(uC0, uC1, .25 + .6 * ph), uC2, step(.985, ph) * .35) * (1. - .7 * groove); alb = mix(alb, uC0 * .4, trench);
          float win = step(.985, h31(vec3(id, 7.))) * step(.3, f.x) * step(f.x, .7) * step(.35, f.y) * step(f.y, .65);
          float tl = trench * step(.6, fract(lon * 24. + t * .5)) * (1. - smoothstep(0., .02, abs(lat)));
          spec = .6; emi = uC2 * (win * .45 + tl * .8); h = ph * .15 - (1. - smoothstep(0., .16, gl)) * .45 * af - (1. - smoothstep(.03, .09, abs(lat))) * .6; shin = 45.;
        } else if (IS(9.)) {     /* molten world: dark crust plates split by thin gold seams */
          vec3 wq = q * 2.3 + (fbm3(q * 3.) - .5) * .9, v = vor(wq); float e = v.y - v.x;
          float seam = 1. - smoothstep(0., .05 + fwidth(e), e), core = 1. - smoothstep(0., .018 + fwidth(e) * .5, e);
          vec3 v2 = vor(wq * 2.6 + 3.); float s2 = (1. - smoothstep(0., .035, v2.y - v2.x)) * smoothstep(.45, .6, fbm3(q * 2. + 1.));
          float n = fbm(q * 5.), pulse = .7 + .3 * sin(t * 1.1 + v.z * 6.283);
          alb = mix(uC0, uC2, n * .8) * (1. - seam * .7);
          emi = (uGold * (seam * .5 + s2 * .45) + uGoldHi * core * .9) * pulse * 1.05 + uGold * (1. - smoothstep(0., .2, e)) * .04;
          h = n * .45 - (1. - smoothstep(0., .2, e)) * .5; spec = .25;
        } else if (IS(10.)) {    /* plated world: a mosaic of plates in different tones */
          vec3 v = vor(q * 3.4); float n = fbm(q * 4.), line = 1. - smoothstep(0., .05, v.y - v.x);
          alb = mix(mix(uC0, uC2, .05 + .9 * v.z * v.z), uC1, n * .3) * (1. - .7 * line);
          h = n * .35 - (1. - smoothstep(0., .16, v.y - v.x)) * .5; spec = .1;
        } else if (IS(11.)) {    /* stretched hazy world: long wind streaks */
          vec3 r = rotY(p, t * .03); float s = fbm(vec3(r.x * 1.5, r.y * 7., r.z * 1.5) + uSeed), sw = fbm3(r * 3. + s);
          h = s * .7 + sw * .3; alb = ramp(h); spec = .08;
        } else {                 /* the destination: bright cloud world, lights of settlements on its night side */
          vec3 r = rotY(p, t * .02), wq = r * 1.8; wq += vec3(fbm3(wq + 2.), fbm3(wq + 5.), fbm3(wq + 8.));
          float c = fbm(wq + uSeed), land = smoothstep(.5, .56, fbm(q * 1.6));
          alb = mix(mix(uC1, uC0, land * .6), uC2, smoothstep(.45, .7, c));
          vec3 v = vor(q * 22.); emiN = uGold * land * step(.75, v.z) * (1. - smoothstep(.05, .12, v.x)) * 1.2;
          h = c * .2; spec = (1. - land) * .5; shin = 60.;
        }
        if (bk > 0.) N = bumpN(N, h * bk * ab);
        float dif = max(dot(N, L), 0.) * smoothstep(-.12, .3, dg), nv = max(dot(Ng, V), 0.);
        vec3 H = normalize(L + V); float sp = spec * pow(max(dot(N, H), 0.), shin) * smoothstep(0., .2, dg);
        vec3 col = alb * (vec3(1., .97, .93) * 1.3 * dif + .02 + .07 * nv) + sp * vec3(1., .97, .92) + emi + emiN * (1. - smoothstep(-.15, .2, dg));
        col += uRim * pow(1. - nv, 3.) * (.3 + .7 * smoothstep(-.35, .6, dg));
        col += vec3(1., .92, .78) * pow(1. - nv, 5.) * max(dot(Ng, S), 0.) * .3;
        gl_FragColor = vec4(mix(col, uFogC, smoothstep(uFogN, uFogF, length(vW - cameraPosition))), 1.);
        ${OUT}
      }`;
    /* uniforms every surface shares (one object each, so one write per frame updates all) */
    const SU = { uTime: { value: 0 }, uKey: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Vector3() }, uFogN: { value: 40 }, uFogF: { value: 120 },
      uFogC: { value: new THREE.Color(NIGHT) }, uGold: { value: new THREE.Color(LIVE) }, uGoldHi: { value: new THREE.Color(GOLD_HI) } };
    const KIND = { gas: 0, storm: 1, ocean: 2, ice: 3, twin: 4, crater: 5, desert: 6, crystal: 7, machine: 8, molten: 9, plates: 10, haze: 11, home: 12 };
    const planetMat = (kind, c, bump, seed, spot) => new THREE.ShaderMaterial({ vertexShader: VS_W, fragmentShader: FS_PLANET, extensions: { derivatives: true },
      uniforms: Object.assign({}, SU, { uKind: { value: KIND[kind] }, uBump: { value: bump }, uC0: { value: new THREE.Color(c[0]) }, uC1: { value: new THREE.Color(c[1]) }, uC2: { value: new THREE.Color(c[2]) },
        uRim: { value: new THREE.Color(0) }, uSeed: { value: new THREE.Vector3(seed * 3.1, seed * 1.7, seed * 2.3) }, uSpot: { value: spot || new THREE.Vector3(1, 0, 0) } }) });

    /* the worlds: kind, radius, axial tilt, spin (rad/s), dark/mid/light neutrals, bump strength, and extras */
    const WORLD = {
      classroom: { k: 'storm', r: 1.75, tilt: 0, spin: .006, c: [0x141720, 0x3A4152, 0xB8BFCC], b: .05 },
      callai: { k: 'ocean', r: 1.6, tilt: .3, spin: .03, c: [0x10131B, 0x262B38, 0xEEF1F6], b: .06 },
      voicekb: { k: 'twin', r: 1.4, tilt: .2, spin: .05, c: [0x1A1D27, 0x5D6679, 0xC9D0DE], b: .08, twin: [0x2A2F3D, 0x8A93A6, 0xE8ECF4] },
      eyeside: { k: 'ice', r: 1.5, tilt: .25, spin: .025, c: [0x707A8E, 0xB8BFCC, 0xF2F4F8], b: .12 },
      finrag: { k: 'gas', r: 1.6, tilt: .12, spin: .05, c: [0x2A2F3D, 0x707A8E, 0xD5DAE4], b: .03, ring: true },
      focusguard: { k: 'machine', r: 1.55, tilt: .1, spin: .04, c: [0x161922, 0x3A4152, 0xC9D0DE], b: .1, band: true },
      vektor: { k: 'desert', r: 1.7, tilt: .2, spin: .02, c: [0x2A2F3D, 0x7D8698, 0xC2C8D4], b: .1 },
      jobhunter: { k: 'plates', r: 1.35, tilt: .15, spin: .03, c: [0x2A2F3D, 0x5D6679, 0xA9B1C2], b: .1, belt: true },
      renewal: { k: 'haze', r: 1.3, tilt: 0, spin: .03, c: [0x1A1D27, 0x3A4152, 0x8A93A6], b: .02, moons: true, stretch: 1.18, halo: 1.3 },
      camview: { k: 'crater', r: 1.7, tilt: .1, spin: .015, c: [0x2A2F3D, 0x5D6679, 0xB8BFCC], b: .16 },
      cardcheck: { k: 'crystal', r: 1.55, tilt: .2, spin: .03, c: [0x11131A, 0x3A4152, 0xE8ECF4], b: 0, shards: true },
      decks: { k: 'molten', r: 1.6, tilt: .15, spin: .02, c: [0x08090D, 0x161922, 0x3A4152], b: .1 },
      hire: { k: 'home', r: 1.6, tilt: .2, spin: .03, c: [0x5D6679, 0xA9B1C2, 0xF4F6FA], b: .04, beacon: true, halo: 1.22 }
    };
    const TOPY = -.2, SUN_Y = -3.4, SUN_R = 2.8, GEO_SEG = mobile ? [48, 32] : [72, 48];
    const sphereGeo = new THREE.SphereGeometry(1, GEO_SEG[0], GEO_SEG[1]), crystalGeo = new THREE.IcosahedronGeometry(1, 3);
    SU.uSun.value.set(0, SUN_Y, 0);
    const steelLine = k => new THREE.LineBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const ellipse = (n, f) => { const p = []; for (let i = 0; i < n; i++) { const a = f(i / n * PI * 2), b = f((i + 1) / n * PI * 2); p.push(a[0], a[1], a[2], b[0], b[1], b[2]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };
    /* gas giant rings: radial bands from noise, one clear gap, the planet's shadow across them */
    const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: Object.assign({}, SU, { uIn: { value: 1 }, uOut: { value: 2 }, uPr: { value: 1 }, uC1: { value: new THREE.Color(0x5D6679) }, uC2: { value: new THREE.Color(0xC9D0DE) } }),
      vertexShader: `varying vec3 vL, vW, vCen, vNr; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        vCen = (modelMatrix * vec4(0., 0., 0., 1.)).xyz; vNr = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uIn, uOut, uPr, uFogN, uFogF; uniform vec3 uC1, uC2, uKey, uSun; varying vec3 vL, vW, vCen, vNr; ${NOISE}
        void main(){ float r = (length(vL.xy) - uIn) / (uOut - uIn);
          float n = vn(vec3(r * 60., 0., 0.)) * .5 + vn(vec3(r * 170., 3., 0.)) * .3 + vn(vec3(r * 9., 9., 0.)) * .2;
          float dens = smoothstep(0., .06, r) * smoothstep(1., .9, r) * (.2 + .8 * n) * (1. - .9 * exp(-pow((r - .62) / .022, 2.)));
          vec3 S = normalize(uSun - vCen), L = normalize(uKey + S * .55), toC = vCen - vW; float tca = dot(toC, L), sh = 1.;
          if (tca > 0.) sh = smoothstep(uPr * uPr * .9, uPr * uPr * 1.06, dot(toC, toC) - tca * tca);
          vec3 col = mix(uC1, uC2, n * n) * (.35 + .65 * abs(dot(vNr, L))) * (.2 + .8 * sh) * .75;
          float fog = 1. - smoothstep(uFogN, uFogF, length(vW - cameraPosition));
          gl_FragColor = vec4(col, dens * .7 * fog); ${OUT} }` });

    /* ---------- stations: each project is a world; its object stands on an outpost deck (top y = 0.3) on a short pylon ---------- */
    const byId = {};
    const stations = data.stations.map((s, i) => {
      const big = s.slot < 0 ? 1.7 : 1, grp = new THREE.Group(), obj = new THREE.Group();
      grp.add(obj); scene.add(grp);
      const tick = ((PF.worldObj && PF.worldObj[s.id]) || OBJ[s.id] || OBJ.hire)(obj, T);
      const st = { id: s.id, slot: s.slot, big, a: s.slot < 0 ? .45 : s.slot * SLOT, pos: new THREE.Vector3(), grp, obj, tick, hs: 0, seen: false, top: s.slot < 0 ? 3.8 : 2.4, ph: i * 1.7, el: labels[s.id], w: null };
      byId[s.id] = st; return st;
    });
    const NS = stations.length;
    const core = byId.how || stations[0];

    /* build each planet: pg (origin at the planet's top, scaled on portrait) > body (planet centre) > tilt > spin > surface */
    const worlds = [];
    stations.forEach((s, si) => {
      if (s === core) return;
      const W0 = WORLD[s.id] || WORLD.hire, w = { s, d: W0, r: W0.r, pg: new THREE.Group(), body: new THREE.Group(), tilt: new THREE.Group(), spinG: new THREE.Group(), mats: [], moons: [], pulses: [] };
      s.grp.add(w.pg); w.pg.add(w.body); w.body.add(w.tilt); w.tilt.add(w.spinG); w.body.position.y = -w.r;
      w.tilt.rotation.set(0, s.a, W0.tilt);
      let spot = null;
      if (W0.k === 'storm') { spot = new THREE.Vector3(.25, .42, 1).normalize(); }   /* the storm faces the camera's resting view (local +z after the tilt group's turn) */
      const m = planetMat(W0.k, W0.c, W0.b, si * .37 + .5, spot); w.mats.push(m);
      w.mesh = new THREE.Mesh(W0.k === 'crystal' ? crystalGeo : sphereGeo, m); w.mesh.scale.setScalar(w.r); w.spinG.add(w.mesh);
      if (W0.stretch) w.mesh.scale.set(w.r, w.r * .94, w.r * W0.stretch);
      if (W0.ring) {   /* rings in the tilt group, leaning toward the camera so they read as an ellipse */
        const rg = new THREE.Mesh(new THREE.RingGeometry(w.r * 1.32, w.r * 2.12, 160, 1), ringMat); rg.rotation.x = -PI / 2 + .42; w.tilt.add(rg);
        ringMat.uniforms.uIn.value = w.r * 1.32; ringMat.uniforms.uOut.value = w.r * 2.12; w.ringMesh = rg;
      }
      if (W0.band) {   /* a machined collar round the equator */
        const tb = add(w.spinG, new THREE.TorusGeometry(w.r * 1.035, .028, 6, 128), metal(0x3A4152, .8, .25), 0, 0, 0); tb.rotation.x = PI / 2;
        const tb2 = add(w.spinG, new THREE.TorusGeometry(w.r * 1.1, .012, 4, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(.5) }), 0, 0, 0); tb2.rotation.x = PI / 2;
      }
      if (W0.belt) {   /* asteroid belt: one instanced draw, turned as a whole */
        const NB = mobile ? 140 : 260, belt = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, metalness: .35, roughness: .6 }), NB);
        const c3 = new THREE.Color();
        for (let i = 0; i < NB; i++) { const a = Math.random() * PI * 2, rr = w.r * 1.45 + Math.pow(Math.random(), .8) * .4, sc = .025 + Math.pow(Math.random(), 3) * .1;
          dum.position.set(cos(a) * rr, (Math.random() - .5) * .12, sin(a) * rr); dum.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
          dum.scale.set(sc * (.7 + Math.random() * .6), sc * (.6 + Math.random() * .5), sc); dum.updateMatrix(); belt.setMatrixAt(i, dum.matrix);
          belt.setColorAt(i, c3.set([0x3A4152, 0x5D6679, 0x8A93A6, 0x2A2F3D][i % 4])); }
        const bg = new THREE.Group(); bg.rotation.x = .16; bg.add(belt); w.tilt.add(bg); w.belt = belt;
        const dustG = ellipse(160, a => [cos(a) * w.r * 1.68, 0, sin(a) * w.r * 1.68]); bg.add(new THREE.LineSegments(dustG, steelLine(.16)));
      }
      if (W0.shards) {   /* crystal spires on the lower slopes */
        const NC = 30, sh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xC9D0DE, flatShading: true, metalness: .55, roughness: .14, emissive: 0x1A1D27 }), NC);
        const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
        let cy = 0, ca = 0;   /* six clusters of five, each leaning a little its own way */
        for (let i = 0; i < NC; i++) { if (i % 5 === 0) { cy = -.75 + Math.random() * 1.05; ca = Math.random() * PI * 2; }
          const y = clamp(cy + (Math.random() - .5) * .16, -.95, .3), a = ca + (Math.random() - .5) * .22, rr = Math.sqrt(1 - y * y); dir.set(cos(a) * rr, y, sin(a) * rr);
          dum.position.copy(dir).multiplyScalar(w.r * .96); dir.x += (Math.random() - .5) * .5; dir.z += (Math.random() - .5) * .5; dir.normalize();
          dum.quaternion.setFromUnitVectors(up, dir); const L0 = (i % 5 === 0 ? .32 : .1) + Math.random() * .18; dum.scale.set(.035 + L0 * .12, L0, .035 + L0 * .12);
          dum.updateMatrix(); sh.setMatrixAt(i, dum.matrix); }
        dum.quaternion.identity(); w.spinG.add(sh);
      }
      if (W0.twin) {   /* binary: a twin world on a slow elliptical orbit, radial 3.0, tangential 2.55, rising .9 */
        const tm = planetMat('twin', W0.twin, .08, si * .91 + 2.2); w.mats.push(tm);
        w.twin = new THREE.Mesh(sphereGeo, tm); w.twin.scale.setScalar(1); w.body.add(w.twin);
        const ra = s.slot * SLOT, rx = sin(ra), rz = cos(ra);
        w.tw = [rx, rz]; w.body.add(new THREE.LineSegments(ellipse(120, a => [rx * cos(a) * 3 + rz * sin(a) * 2.55, sin(a) * .9, rz * cos(a) * 3 - rx * sin(a) * 2.55]), steelLine(.2)));
      }
      if (W0.moons) {   /* four small cratered moons on tilted orbits */
        const MO = [[1.95, .2, .35, .27, .5], [2.2, .32, 1.6, .2, -.36], [2.42, .12, 2.7, .15, .27], [2.55, .3, 4.4, .19, .2]];
        MO.forEach((o, i) => { const mm = planetMat('crater', [0x3A4152, 0x707A8E, 0xC9D0DE], .14, i * 1.3 + 4.1); w.mats.push(mm);
          const me = new THREE.Mesh(sphereGeo, mm); me.scale.setScalar(o[3]); w.body.add(me); w.moons.push({ me, rad: o[0], inc: o[1], node: o[2], sp: o[4], ph: i * 1.9 });
          w.body.add(new THREE.LineSegments(ellipse(110, a => { const x = cos(a) * o[0], z0 = sin(a) * o[0], y = z0 * sin(o[1]), z = z0 * cos(o[1]);
            return [x * cos(o[2]) + z * sin(o[2]), y, -x * sin(o[2]) + z * cos(o[2])]; }), steelLine(.12))); });
      }
      if (W0.beacon) {   /* the destination calls out: gold rings pulse outward from its equator */
        for (let i = 0; i < 2; i++) { const pm = addMat({ color: new THREE.Color(LIVE), opacity: 0 }), pr = new THREE.Mesh(new THREE.RingGeometry(.975, 1, 128), pm);
          pr.rotation.x = -PI / 2; w.tilt.add(pr); w.pulses.push(pr); }
      }
      s.w = w; worlds.push(w);
    });

    /* atmospheres: one instanced back-face shell per world (and the twin); colour per instance = the station's edge colour */
    const NA = worlds.length + 1, atmRatio = new Float32Array(NA), atmGeo = new THREE.SphereGeometry(1, 48, 32);
    atmGeo.setAttribute('aRatio', new THREE.InstancedBufferAttribute(atmRatio, 1));
    const atm = new THREE.InstancedMesh(atmGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
      uniforms: SU,
      vertexShader: `attribute float aRatio; varying vec3 vN, vW, vC, vCen; varying float vR;
        void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.); vW = w.xyz; vCen = (m * vec4(0., 0., 0., 1.)).xyz;
          vN = normalize(vW - vCen); vC = instanceColor; vR = aRatio; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uKey, uSun; uniform float uFogN, uFogF; varying vec3 vN, vW, vC, vCen; varying float vR;
        void main(){ vec3 V = normalize(cameraPosition - vW); float a = clamp(-dot(vN, V) / sqrt(1. - vR * vR), 0., 1.);
          vec3 S = normalize(uSun - vCen), L = normalize(uKey + S * .55); float lit = .3 + .7 * smoothstep(-.4, .7, dot(vN, L));
          float fog = 1. - smoothstep(uFogN, uFogF, length(vW - cameraPosition));
          gl_FragColor = vec4(vC * a * a * a * lit * fog, 1.); ${OUT} }` }), NA);
    atm.frustumCulled = false; atm.renderOrder = 2; scene.add(atm);
    worlds.forEach((w, i) => { w.ai = i; atm.setColorAt(i, new THREE.Color(0)); });
    atm.setColorAt(NA - 1, new THREE.Color(0));

    /* ---------- the star: granulated gold-white surface, sunspots, limb darkening; a camera-facing corona of slow rays ---------- */
    const starMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, SU, { uDeep: { value: new THREE.Color(0xB8791F) } }), vertexShader: VS_W,
      fragmentShader: `uniform float uTime; uniform vec3 uDeep, uGold, uGoldHi; varying vec3 vP, vN, vW; ${NOISE}
        void main(){ vec3 p = normalize(vP), r = rotY(p, uTime * .02); float t = uTime;
          float g = fbm(r * 4.5 + vec3(0., t * .04, 0.)), f2 = fbm3(r * 14. + vec3(t * .06)); vec3 v = vor(r * 26. + vec3(t * .05)); float gran = smoothstep(0., .3, v.y - v.x);
          float spots = smoothstep(.78, .84, fbm3(r * 3.5 + 11.)), mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.), limb = .35 + .65 * pow(mu, .5);
          float I = (.5 + .5 * g) * (.84 + .16 * gran) * (.8 + .35 * f2) * (1. - .4 * spots);
          float il = I * limb; vec3 col = mix(uDeep, uGold, smoothstep(.12, .55, il)); col = mix(col, uGoldHi, smoothstep(.5, .9, il)); col = mix(col, vec3(1., .97, .9), smoothstep(.85, 1., mu) * .3 * I);
          gl_FragColor = vec4(col * (.22 + .95 * il), 1.); ${OUT} }` });
    const star = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 48), starMat); star.position.y = SUN_Y; scene.add(star);
    const CORONA = SUN_R * 3.2;
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(CORONA * 2, CORONA * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: Object.assign({}, SU, { uK: { value: CORONA / SUN_R } }),
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime, uK; uniform vec3 uGold, uGoldHi; varying vec2 vUv; ${NOISE}
        void main(){ vec2 uv = vUv * 2. - 1.; float r = length(uv) * uK, t = uTime; vec2 dir = uv / max(length(uv), 1e-4); float o = max(r - 1., 0.);
          float rays = vn(vec3(dir * 3.2, o * 1.4 - t * .12)) * vn(vec3(dir * 7.5 + 3., o * .7 - t * .07));
          float I = exp(-o * 2.4) * .5 + pow(rays, 1.6) * exp(-o * 1.05) * 1.1;
          I *= smoothstep(uK, uK * .55, r) * smoothstep(.85, 1., r);
          gl_FragColor = vec4(mix(uGold, uGoldHi, exp(-o * 3.)) * I * .22, 1.); ${OUT} }` }));
    corona.position.y = SUN_Y; corona.renderOrder = 1; scene.add(corona);
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(LIVE).multiplyScalar(.06), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sunGlow.scale.set(18, 18, 1); sunGlow.position.y = SUN_Y; sunGlow.renderOrder = 1; scene.add(sunGlow);
    const sunLight = new THREE.PointLight(GOLD_HI, 26, 12, 2); sunLight.position.y = SUN_Y; scene.add(sunLight);

    /* ---------- outposts: deck, pylon, glowing rim band, deck outlines and three lights. Each piece is one draw call for all stations ---------- */
    const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
    const annulus = (r0, r1, inner, outer, n) => { const p = [], c = [], ix = [];   /* flat ring band, colour fading from one edge to the other */
      for (let k = 0; k < n; k++) { const a = k / n * PI * 2; p.push(sin(a) * r1, 0, cos(a) * r1, sin(a) * r0, 0, cos(a) * r0); c.push(outer, outer, outer, inner, inner, inner); }
      for (let k = 0; k < n; k++) { const o = k * 2, m = ((k + 1) % n) * 2; ix.push(o, m, o + 1, m, m + 1, o + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; };
    const deck = inst(lathe([[0, .02], [.32, .02], [.62, .1], [1.38, .18], [1.46, .215], [1.46, .275], [1.4, .3], [0, .3]], 64),
      new THREE.MeshStandardMaterial({ color: 0x1A1D27, metalness: .75, roughness: .3, envMapIntensity: 1.2 }), NS);
    const pylon = inst(new THREE.CylinderGeometry(.13, .2, 1, 16, 1, true), new THREE.MeshStandardMaterial({ color: COAL, metalness: .7, roughness: .35, envMapIntensity: 1.2 }), NS);
    const rimBand = inst(annulus(1.12, 1.4, 0, 1, 64), addMat({ vertexColors: true, side: THREE.DoubleSide }), NS, 2);
    const leds = inst(new THREE.BoxGeometry(.075, .028, .02), new THREE.MeshBasicMaterial(), NS * 3, 2);
    const CIRC = [[1.4, .303, 1], [1.08, .303, .22], [1.462, .275, .4], [1.462, .215, .3]], CS = 48;
    const oPos = new Float32Array(NS * CIRC.length * CS * 6), oCol = new Float32Array(oPos.length), oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3)); oGeo.setAttribute('color', new THREE.BufferAttribute(oCol, 3));
    const outlines = new THREE.LineSegments(oGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    outlines.frustumCulled = false; outlines.renderOrder = 2; scene.add(outlines);

    /* ---------- light lanes: each spine is a gold ribbon of seven dotted lanes that twists gently, carrying work out of the star;
       links are faint double steel transfer orbits with travelling pulses ---------- */
    const LANES = 7, MIDL = (LANES - 1) / 2, LD = mobile ? 36 : 60, RS = 24, AS = 40, COM = 3, TAIL = 8;
    const spokes = stations.filter(s => s !== core).map((s, i) => ({ a: core, b: s, spine: true, c0: new THREE.Vector3(), c1: new THREE.Vector3(), c2: new THREE.Vector3(), sp: .07, ph: i * 1.37, k: 0 }));
    const links = data.links.filter(l => byId[l[0]] && byId[l[1]]).map((l, i) => ({ a: byId[l[0]], b: byId[l[1]], curve: new THREE.QuadraticBezierCurve3(), side: new THREE.Vector3(), sp: .055, ph: i * .61, k: 0 }));
    const edges = spokes.concat(links);
    const ND = spokes.length * LANES * LD + links.length * COM * TAIL;
    const dPos = new Float32Array(ND * 3), dCol = new Float32Array(ND * 3), dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute('color', new THREE.BufferAttribute(dCol, 3));
    const dots = new THREE.Points(dGeo, new THREE.PointsMaterial({ size: .17, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    dots.frustumCulled = false; dots.renderOrder = 3; scene.add(dots);
    /* faint continuous lanes under the dots, and the two strands of every transfer orbit: one LineSegments */
    const NRAIL = spokes.length * LANES * RS * 2, NL = NRAIL + links.length * 2 * AS * 2;
    const lPos = new Float32Array(NL * 3), lCol = new Float32Array(NL * 3), lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3)); lGeo.setAttribute('color', new THREE.BufferAttribute(lCol, 3));
    const strands = new THREE.LineSegments(lGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    strands.frustumCulled = false; strands.renderOrder = 2; scene.add(strands);
    /* a point on lane l of a spine ribbon at u (0..1), time t. Inline maths, no allocation. */
    const rib = (e, u, l, t, arr, o) => {
      const a = e.c0, b = e.c1, c = e.c2, m = 1 - u;
      const x = m * m * a.x + 2 * m * u * b.x + u * u * c.x, y = m * m * a.y + 2 * m * u * b.y + u * u * c.y, z = m * m * a.z + 2 * m * u * b.z + u * u * c.z;
      let tx = m * (b.x - a.x) + u * (c.x - b.x), tz = m * (b.z - a.z) + u * (c.z - b.z); const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const w = Math.pow(sin(PI * u), .55), tw = .7 * sin(u * 4.2 - t * .55 + e.ph);
      const off = ((l - MIDL) * .082 + .04 * sin(u * 11 - t * 1.4 + l * 1.3 + e.ph)) * w;
      const lat = off * cos(tw), up = off * sin(tw) + .09 * sin(u * 6.5 - t * .9 + e.ph) * w;
      arr[o] = x - tz * lat; arr[o + 1] = y + up; arr[o + 2] = z + tx * lat;
    };

    /* ---------- deep space ---------- */
    /* the galactic band and two soft dust clouds lie across the home view; their basis is fixed from that view direction */
    const vHome = new THREE.Vector3(-sin(-.13) * cos(22 * D2R0), -sin(22 * D2R0), -cos(-.13) * cos(22 * D2R0)).normalize();
    const sRight = new THREE.Vector3().crossVectors(vHome, new THREE.Vector3(0, 1, 0)).normalize(), sUp = new THREE.Vector3().crossVectors(sRight, vHome).normalize();
    const bandDir = sRight.clone().multiplyScalar(cos(.62)).addScaledVector(sUp, sin(.62)), bandN = new THREE.Vector3().crossVectors(vHome, bandDir).normalize();
    const neb1 = vHome.clone().addScaledVector(sRight, .55).addScaledVector(sUp, .3).normalize(), neb2 = vHome.clone().addScaledVector(sRight, -.7).addScaledVector(sUp, -.25).normalize();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
      uniforms: { uN: { value: bandN }, uA: { value: neb1 }, uB: { value: neb2 }, uSteel: { value: new THREE.Color(VIO) }, uPearl: { value: new THREE.Color(PALE) }, uGold: { value: new THREE.Color(LIVE) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 uN, uA, uB, uSteel, uPearl, uGold; varying vec3 vD; ${NOISE}
        void main(){ vec3 d = normalize(vD); float b = dot(d, uN), band = exp(-b * b / .018);
          float neb = pow(max(dot(d, uA), 0.), 14.) * .9 + pow(max(dot(d, uB), 0.), 18.) * .7;
          if (band + neb < .01) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
          vec3 q = d * 3.; float n = fbm(q * 1.5), dust = fbm3(q * 4. + 7.), lanes = smoothstep(.45, .7, fbm3(q * 3. + 3.));
          float I = band * (.3 + .9 * n) * (1. - .7 * lanes) + neb * smoothstep(.35, .85, n * (.6 + dust));
          vec3 col = mix(mix(uSteel * .6, uPearl, n), uGold, .16 * smoothstep(.55, .8, dust));
          gl_FragColor = vec4(col * I * .05, 1.); ${OUT} }` }));
    sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
    /* stars: three shells at different distances (parallax as the camera travels), a third of them crowded into the band; a few twinkle */
    const NSTAR = mobile ? 2600 : 5200, stPos = new Float32Array(NSTAR * 3), stCol = new Float32Array(NSTAR * 3), stSz = new Float32Array(NSTAR), stPh = new Float32Array(NSTAR);
    { const b1 = bandDir, b2 = new THREE.Vector3().crossVectors(bandN, bandDir), d = new THREE.Vector3(), c3 = new THREE.Color(), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      for (let i = 0; i < NSTAR; i++) {
        if (Math.random() < .36) { const th = Math.random() * PI * 2, ph = gauss() * .16; d.copy(b1).multiplyScalar(cos(th) * cos(ph)).addScaledVector(b2, sin(th) * cos(ph)).addScaledVector(bandN, sin(ph)); }
        else { const z = Math.random() * 2 - 1, th = Math.random() * PI * 2, rr = Math.sqrt(1 - z * z); d.set(cos(th) * rr, z, sin(th) * rr); }
        const lr = Math.random(), layer = lr < .2 ? 0 : lr < .55 ? 1 : 2, rad = [150 + Math.random() * 60, 230 + Math.random() * 100, 360 + Math.random() * 120][layer];
        stPos.set([d.x * rad, d.y * rad, d.z * rad], i * 3);
        const tr = Math.random(), br = (.14 + Math.pow(Math.random(), 3) * .95) * (layer === 0 ? 1.15 : 1);
        c3.set(tr < .022 ? LIVE : tr < .2 ? VIO : PALE).multiplyScalar(br); stCol.set([c3.r, c3.g, c3.b], i * 3);
        stSz[i] = (1.5 + Math.pow(Math.random(), 7) * 3.4) * (layer === 0 ? 1.2 : layer === 1 ? 1 : .85); stPh[i] = Math.random();
      } }
    const stGeo = new THREE.BufferGeometry(); stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3)); stGeo.setAttribute('aC', new THREE.BufferAttribute(stCol, 3));
    stGeo.setAttribute('aS', new THREE.BufferAttribute(stSz, 1)); stGeo.setAttribute('aPh', new THREE.BufferAttribute(stPh, 1));
    const starU = { uT: { value: 0 }, uPR: { value: 1 } };
    const starsPts = new THREE.Points(stGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: starU,
      vertexShader: `attribute vec3 aC; attribute float aS, aPh; uniform float uT, uPR; varying vec3 vC;
        void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          float tw = aPh > .82 ? .62 + .38 * sin(uT * (1.3 + aPh * 2.) + aPh * 40.) : 1.; vC = aC * tw; gl_PointSize = aS * uPR; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = 1. - smoothstep(0., 1., d); gl_FragColor = vec4(vC * a * a * 1.4, 1.); ${OUT} }` }));
    starsPts.frustumCulled = false; starsPts.renderOrder = -1; scene.add(starsPts);
    /* orbit lines round the star: the planets' orbit, an inner orbit with a tick per slot, a dashed outer orbit where the groups are named, a far one */
    const ECL = -1.9, RING_V = (160 + 96 + 72 + 200 + 16) * 2, rPos = new Float32Array(RING_V * 3), rCol = new Float32Array(RING_V * 3), rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3)); rGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
    const rings = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    rings.frustumCulled = false; rings.renderOrder = 1; scene.add(rings);
    /* drifting dust: slow orbits round the star near the plane of the system; steel and pearl, one in ten gold */
    const NK = mobile ? 220 : 420, kPos = new Float32Array(NK * 3), kCol = new Float32Array(NK * 3), kBase = new Float32Array(NK * 3), kData = new Float32Array(NK * 5), kGeo = new THREE.BufferGeometry();
    for (let i = 0; i < NK; i++) { const r = 3.5 + Math.sqrt(Math.random()) * 38, c = i % 10 === 0 ? cLive : i % 2 ? cVio : cPale, b = (i % 10 === 0 ? .45 : .16) + Math.random() * .35;
      kData.set([r, Math.random() * PI * 2, ECL + (Math.random() - .5) * Math.random() * 12, (.25 + Math.random() * .5) / r, Math.random() * 9], i * 5); kBase.set([c.r * b, c.g * b, c.b * b], i * 3); }
    kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3)); kGeo.setAttribute('color', new THREE.BufferAttribute(kCol, 3));
    const sparks = new THREE.Points(kGeo, new THREE.PointsMaterial({ size: .09, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    sparks.frustumCulled = false; sparks.renderOrder = 3; scene.add(sparks);
    /* star streaks: a field of short lines around the camera, drawn along its velocity, so travel reads as speed. Invisible at rest. */
    const NQ = mobile || reduce ? 0 : 170, QB = 16, qBase = new Float32Array(NQ * 3), qPos = new Float32Array(NQ * 6), qCol = new Float32Array(NQ * 6), qGeo = new THREE.BufferGeometry();
    for (let i = 0; i < NQ; i++) qBase.set([(Math.random() * 2 - 1) * QB, (Math.random() * 2 - 1) * QB, (Math.random() * 2 - 1) * QB], i * 3);
    qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3)); qGeo.setAttribute('color', new THREE.BufferAttribute(qCol, 3)); qGeo.setDrawRange(0, 0);
    const streaks = new THREE.LineSegments(qGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    streaks.frustumCulled = false; streaks.renderOrder = 3; scene.add(streaks);
    const prevCam = new THREE.Vector3(), camVel = new THREE.Vector3(), B2Q = QB * 2, wrapQ = (b, c) => c + ((((b - c) % B2Q) + B2Q * 1.5) % B2Q) - QB; let qOn = false, camInit = false;

    /* ---------- glow: scene -> HDR target -> bright parts at half and quarter size, blurred -> composite with ACES, sRGB, vignette ---------- */
    const fx = { on: fxq === 'on' || (fxq !== 'off' && !mobile), forced: fxq === 'on', acc: new Float32Array(60), n: 0, sum: 0, last: 0, warm: 0 };
    let rtMain = null, rtA, rtB, rtC, rtD, fsScene, fsCam, quad, mBright, mBlur, mDown, mComp;
    function buildFx() {
      const gl2 = renderer.capabilities.isWebGL2, ext = n => renderer.extensions.has(n);
      const type = (gl2 ? (ext('EXT_color_buffer_float') || ext('EXT_color_buffer_half_float')) : ext('EXT_color_buffer_half_float')) ? THREE.HalfFloatType : THREE.UnsignedByteType;
      const opt = { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      rtMain = new THREE.WebGLRenderTarget(2, 2, { type, depthBuffer: true, samples: gl2 ? 4 : 0 });
      rtA = new THREE.WebGLRenderTarget(2, 2, opt); rtB = new THREE.WebGLRenderTarget(2, 2, opt); rtC = new THREE.WebGLRenderTarget(2, 2, opt); rtD = new THREE.WebGLRenderTarget(2, 2, opt);
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      const VS = 'precision highp float; attribute vec3 position; varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
      const raw = (u, fs) => new THREE.RawShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false });
      /* 4-tap downsample + soft-knee threshold */
      mBright = raw({ tex: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: .5 }, knee: { value: .4 } },
        `uniform sampler2D tex; uniform vec2 px; uniform float thr, knee;
         void main(){ vec3 c = .25 * (texture2D(tex, vUv + px * vec2(-1.,-1.)).rgb + texture2D(tex, vUv + px * vec2(1.,-1.)).rgb + texture2D(tex, vUv + px * vec2(-1.,1.)).rgb + texture2D(tex, vUv + px * vec2(1.,1.)).rgb);
           c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); float s = clamp(l - thr + knee, 0., 2. * knee); s = s * s / (4. * knee + 1e-4);
           gl_FragColor = vec4(c * max(s, l - thr) / max(l, 1e-4), 1.); }`);
      mDown = raw({ tex: { value: null }, px: { value: new THREE.Vector2() } },
        `uniform sampler2D tex; uniform vec2 px;
         void main(){ gl_FragColor = vec4(.25 * (texture2D(tex, vUv + px * vec2(-1.,-1.)).rgb + texture2D(tex, vUv + px * vec2(1.,-1.)).rgb + texture2D(tex, vUv + px * vec2(-1.,1.)).rgb + texture2D(tex, vUv + px * vec2(1.,1.)).rgb), 1.); }`);
      /* 9-tap gaussian in 5 linear fetches */
      mBlur = raw({ tex: { value: null }, dir: { value: new THREE.Vector2() } },
        `uniform sampler2D tex; uniform vec2 dir;
         void main(){ vec3 c = texture2D(tex, vUv).rgb * .2270270270;
           c += (texture2D(tex, vUv + dir * 1.3846153846).rgb + texture2D(tex, vUv - dir * 1.3846153846).rgb) * .3162162162;
           c += (texture2D(tex, vUv + dir * 3.2307692308).rgb + texture2D(tex, vUv - dir * 3.2307692308).rgb) * .0702702703;
           gl_FragColor = vec4(c, 1.); }`);
      /* composite: scene + two bloom levels, ACES filmic (same curve as three.js), sRGB, faint vignette, dither against banding on near-black */
      mComp = raw({ tex: { value: null }, bA: { value: null }, bC: { value: null }, sA: { value: .85 }, sC: { value: .7 }, expo: { value: 1 }, asp: { value: 1 } },
        `uniform sampler2D tex, bA, bC; uniform float sA, sC, expo, asp;
         vec3 rrt(vec3 v){ vec3 a = v * (v + .0245786) - .000090537; vec3 b = v * (.983729 * v + .4329510) + .238081; return a / b; }
         vec3 aces(vec3 c){ c *= expo / .6;
           c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = rrt(c);
           c = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c; return clamp(c, 0., 1.); }
         vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)); }
         void main(){ vec3 c = texture2D(tex, vUv).rgb + sA * texture2D(bA, vUv).rgb + sC * texture2D(bC, vUv).rgb;
           vec2 q = (vUv - .5) * vec2(asp, 1.) / max(asp, 1.); float v = smoothstep(.95, .25, length(q));
           c = srgb(aces(c)) * mix(.8, 1., v);
           c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
           gl_FragColor = vec4(c, 1.); }`);
      quad = new THREE.Mesh(tri, mComp); quad.frustumCulled = false; fsScene = new THREE.Scene(); fsScene.add(quad); fsCam = new THREE.Camera();
    }
    function sizeFx() {
      if (!rtMain) return;
      const pr = Math.min(renderer.getPixelRatio(), 1.5), w =   /* the 3D under the bloom is capped at 1.5x: text is DOM, so this only softens the scene a touch */
      Math.max(2, Math.round(W * pr)), h = Math.max(2, Math.round(H * pr));
      const ha = [Math.max(2, Math.round(W / 2)), Math.max(2, Math.round(H / 2))], qa = [Math.max(2, Math.round(W / 4)), Math.max(2, Math.round(H / 4))];
      rtMain.setSize(w, h); rtA.setSize(ha[0], ha[1]); rtB.setSize(ha[0], ha[1]); rtC.setSize(qa[0], qa[1]); rtD.setSize(qa[0], qa[1]);
      mComp.uniforms.asp.value = W / H;
    }
    const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
    function renderFx() {
      renderer.setRenderTarget(rtMain); renderer.render(scene, camera);
      mBright.uniforms.tex.value = rtMain.texture; mBright.uniforms.px.value.set(.5 / rtA.width, .5 / rtA.height); pass(mBright, rtA);
      mBlur.uniforms.tex.value = rtA.texture; mBlur.uniforms.dir.value.set(1 / rtA.width, 0); pass(mBlur, rtB);
      mBlur.uniforms.tex.value = rtB.texture; mBlur.uniforms.dir.value.set(0, 1 / rtA.height); pass(mBlur, rtA);
      mDown.uniforms.tex.value = rtA.texture; mDown.uniforms.px.value.set(.5 / rtA.width, .5 / rtA.height); pass(mDown, rtC);
      mBlur.uniforms.tex.value = rtC.texture; mBlur.uniforms.dir.value.set(1.4 / rtC.width, 0); pass(mBlur, rtD);
      mBlur.uniforms.tex.value = rtD.texture; mBlur.uniforms.dir.value.set(0, 1.4 / rtC.height); pass(mBlur, rtC);
      mComp.uniforms.tex.value = rtMain.texture; mComp.uniforms.bA.value = rtA.texture; mComp.uniforms.bC.value = rtC.texture; mComp.uniforms.expo.value = renderer.toneMappingExposure;
      pass(mComp, null);
    }
    if (fx.on) { try { buildFx(); } catch (e) { fx.on = false; rtMain = null; } }

    /* ---------- layout: an orbit on landscape screens, a long oval on portrait ones (where the worlds shrink a little so neighbours never touch) ---------- */
    let W = 2, H = 2, portrait = false, sx = 1, sz = 1, psc = 1;
    const groupPos = (data.groups || []).map(() => new THREE.Vector3());
    const setI = (m, i, x, y, z, ry, s, sy) => { dum.position.set(x, y, z); dum.rotation.set(0, ry, 0); dum.scale.set(s, sy || 1, s); dum.updateMatrix(); m.setMatrixAt(i, dum.matrix); };
    const circAt = (arr, o, cx, cz, r, y) => { for (let k = 0; k < CS; k++) { const a0 = k / CS * PI * 2, a1 = (k + 1) / CS * PI * 2;
      arr[o++] = cx + sin(a0) * r; arr[o++] = y; arr[o++] = cz + cos(a0) * r; arr[o++] = cx + sin(a1) * r; arr[o++] = y; arr[o++] = cz + cos(a1) * r; } return o; };
    function layout() {
      sx = portrait ? .56 : 1; sz = portrait ? 1.45 : 1; psc = portrait ? .7 : 1;
      stations.forEach(s => { if (s.slot < 0) s.pos.set(0, 0, 0); else s.pos.set(sin(s.a) * R * sx, 0, cos(s.a) * R * sz); s.grp.position.copy(s.pos); });
      (data.groups || []).forEach((g, i) => groupPos[i].set(sin(g.slot * SLOT) * (R + 3.3) * sx, .2, cos(g.slot * SLOT) * (R + 3.3) * sz));
      let o = 0;
      stations.forEach((s, i) => { const p = s.pos, b = s.big;
        setI(deck, i, p.x, 0, p.z, 0, b); setI(rimBand, i, p.x, .302, p.z, 0, b);
        /* pylon: from under the deck (y .05) down into the planet's top (y -0.2), sunk .15 */
        if (s.w) setI(pylon, i, p.x, (.05 + TOPY - .15) / 2, p.z, 0, 1, .05 - TOPY + .15); else setI(pylon, i, p.x, -50, p.z, 0, 0, .001);
        for (let j = 0; j < 3; j++) { const an = s.a + (j - 1) * .085 / b, r = 1.466 * b; setI(leds, i * 3 + j, p.x + sin(an) * r, .245, p.z + cos(an) * r, an, 1); }
        CIRC.forEach(h => { o = circAt(oPos, o, p.x, p.z, h[0] * b, h[1]); });
        const w = s.w; if (!w) return;
        w.pg.position.y = TOPY; w.pg.scale.setScalar(psc);
        const sh = w.d.halo || 1.1, st = w.d.stretch || 1; atmRatio[w.ai] = 1 / sh;
        dum.position.set(p.x, TOPY - w.r * psc, p.z); dum.rotation.set(0, s.a, 0); dum.scale.set(w.r * psc * sh, w.r * psc * sh * (st > 1 ? .94 : 1), w.r * psc * sh * st); dum.updateMatrix(); atm.setMatrixAt(w.ai, dum.matrix);
        if (w.twin) atmRatio[NA - 1] = 1 / 1.1;
      });
      [deck, pylon, rimBand, leds, atm].forEach(m => { m.instanceMatrix.needsUpdate = true; });
      atmGeo.attributes.aRatio.needsUpdate = true; oGeo.attributes.position.needsUpdate = true;
      ringMat.uniforms.uPr.value = WORLD.finrag.r * psc;
      /* light lanes: from the star's upper limb to the underside of the station's deck, bowed a little */
      spokes.forEach(e => { const p = e.b.pos, L = Math.hypot(p.x, p.z), dx = p.x / L, dz = p.z / L, r0 = 2.5, r1 = L - 1.5, mid = (r0 + r1) / 2;
        e.c0.set(dx * r0, -1.35, dz * r0); e.c2.set(dx * r1, .1, dz * r1); e.c1.set(dx * mid - dz * L * .14, .55, dz * mid + dx * L * .14); e.sp = .62 / (r1 - r0); });
      /* transfer orbits: from one world to the other, bowed in toward the star and a little above the system */
      o = NRAIL * 3;
      links.forEach(e => { const a = e.a.pos, b = e.b.pos, d = a.distanceTo(b), ra = (Math.hypot(a.x, a.z) + Math.hypot(b.x, b.z)) / 2;
        let mx = a.x + b.x, mz = a.z + b.z; if (Math.hypot(mx, mz) < .01) { mx = -(b.z - a.z); mz = b.x - a.x; } const mm = Math.hypot(mx, mz);
        e.curve.v0.set(a.x, -.7, a.z); e.curve.v2.set(b.x, -.7, b.z); e.curve.v1.set(mx / mm * ra * .8, .9 + d * .04, mz / mm * ra * .8);
        e.side.set(-(b.z - a.z), 0, b.x - a.x).normalize();
        for (const sg of [-1, 1]) for (let k = 0; k < AS; k++) for (const u of [k / AS, (k + 1) / AS]) { e.curve.getPoint(u, v); const ww = sg * (.03 + .05 * sin(PI * u));
          lPos[o++] = v.x + e.side.x * ww; lPos[o++] = v.y; lPos[o++] = v.z + e.side.z * ww; } });
      lGeo.attributes.position.needsUpdate = true;
      /* orbits: steel, quiet, all in the plane of the system */
      o = 0; let c = 0; const orbit = (r, n, y, k, dash) => { for (let i = 0; i < n; i++) { if (dash && i % 2) continue; const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2;
        rPos[o++] = sin(a0) * r * sx; rPos[o++] = y; rPos[o++] = cos(a0) * r * sz; rPos[o++] = sin(a1) * r * sx; rPos[o++] = y; rPos[o++] = cos(a1) * r * sz;
        for (let q = 0; q < 2; q++) { rCol[c++] = cVio.r * k; rCol[c++] = cVio.g * k; rCol[c++] = cVio.b * k; } } };
      orbit(R, 160, ECL, .2); orbit(R + 3.3, 192, ECL, .09, true); orbit(5.6, 72, ECL, .12); orbit(R + 8, 200, ECL, .05);
      for (let i = 0; i < 16; i++) { const a = i * SLOT, k = .2; for (const r of [5.6, 6.2]) { rPos[o++] = sin(a) * r * sx; rPos[o++] = ECL; rPos[o++] = cos(a) * r * sz; rCol[c++] = cVio.r * k; rCol[c++] = cVio.g * k; rCol[c++] = cVio.b * k; } }
      rGeo.setDrawRange(0, o / 3); rGeo.attributes.position.needsUpdate = true; rGeo.attributes.color.needsUpdate = true;
    }

    /* ---------- camera ---------- */
    const D2R = PI / 180;
    function poseFor(id, view) {
      if (id && byId[id]) { const s = byId[id], big = s.slot < 0, asp = W / H;
        /* close and a little above: the object fills about a third of the frame height and the curve of its world shows under the deck;
           narrow screens back off until the planet fits across */
        const d = Math.max(big ? 15.5 : 9.8, (big ? 7.6 : 4.9) / (2 * Math.tan(FOV * D2R / 2) * asp));
        return { x: s.pos.x, y: (big ? .2 : .35) - (portrait ? .35 : 0), z: s.pos.z, yaw: s.a + (big ? 0 : .26), el: (big ? 21 : 19) * D2R, d }; }
      const el = (portrait ? 54 : 40) * D2R, t = Math.tan(FOV * D2R / 2), asp = W / H;
      const d = Math.max((R * sx + 3.4) / (t * asp * .92), ((R * sz + 2.6) * sin(el) + 2.4) / (t * .76));
      if (view === 'home') {
        if (portrait) return { x: 0, y: 0, z: -9, yaw: 0, el, d: d * 1.22 };
        /* low and close: the ring fills the upper two thirds and leans right, the empty slot between Hire me and the decks sits over the headline */
        const hd = Math.max(d * .82, (R + 4) / (t * asp) * 1.34), q = hd / 43;
        return { x: -3.6 * q, y: -5.4 * q, z: .5 * q, yaw: -.13, el: 23 * D2R, d: hd };
      }
      return { x: 0, y: 0, z: portrait ? 0 : .6, yaw: 0, el, d };
    }
    /* poses[0] = home, poses[i] = station i-1. The page hands us state.p (scroll position in stops), state.map (0..1) and state.focus. */
    let poses = [], mapPose = null, hoverId = null, skip = 0, pick = null;
    const wrap = a => ((a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI;
    const setPoses = () => { poses = [poseFor(null, 'home')].concat(stations.map(s => poseFor(s.id))); mapPose = poseFor(null, 'map'); };
    /* travel ease: a short cubic lift-off, then a long quartic settle (value and slope continuous at EIN) */
    const EIN = .34, EA = 1 / (1 + 3 * (1 - EIN) / (4 * EIN)), EB = 1 - EA;
    const ease = t => { t = clamp(t, 0, 1); return t < EIN ? EA * Math.pow(t / EIN, 3) : 1 - EB * Math.pow((1 - t) / (1 - EIN), 4); };
    const cam = { cx: 0, cy: 0, cz: 0, lx: 0, ly: 0, lz: 0, yaw: 0, el: .7, d: 40, bx: 0, bz: 0 };

    function resize() {
      W = Math.max(2, canvas.clientWidth); H = Math.max(2, canvas.clientHeight);
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
      const p = W / H < .85; if (p !== portrait) { portrait = p; layout(); }
      setPoses(); sizeFx(); measure = 0; settled = false;
    }
    let measure = 0, settled = false;
    new ResizeObserver(resize).observe(canvas);
    portrait = canvas.clientWidth / Math.max(1, canvas.clientHeight) < .85; layout(); resize();

    const project = (p, y, out) => { v.set(p.x, y, p.z).project(camera); out[0] = (v.x * .5 + .5) * W; out[1] = (-v.y * .5 + .5) * H; out[2] = v.z; return out; };
    const scr = [0, 0, 0], col = new THREE.Color(), tmp = new Float32Array(3);
    const put = (arr, o, c, k) => { arr[o] = c.r * k; arr[o + 1] = c.g * k; arr[o + 2] = c.b * k; };
    const aim = (l, yaw, el) => l.position.set(sin(yaw) * cos(el) * 10, sin(el) * 10, cos(yaw) * cos(el) * 10);
    /* station edge colour: steel idle, mint once visited, gold for the call to action and whatever is in focus or hovered */
    const edgeCol = (s, out) => out.copy(s.seen ? cDone : s.id === 'hire' ? cLive : cVio).lerp(cLive, s.hs);

    /* labels: projected anchors, then a few passes that push overlapping pills apart (cheap: 16 items) */
    const items = stations.filter(s => s.el).map(s => ({ el: s.el, s, g: -1, cy: 1, w: 0, h: 0, bx: 0, by: 0, tx: 0, ty: 0, ox: 0, oy: 0, vis: false, t: '' }))
      .concat((data.groups || []).map((g, i) => ({ el: labels['g' + i], s: null, g: i, cy: .5, w: 0, h: 0, bx: 0, by: 0, tx: 0, ty: 0, ox: 0, oy: 0, vis: false, t: '' })).filter(it => it.el));
    function placeLabels() {
      if (measure++ % 60 === 0) items.forEach(it => { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; });
      items.forEach(it => { if (it.s) project(it.s.pos, it.s.top, scr); else project(groupPos[it.g], .2, scr); it.vis = scr[2] < 1; it.bx = scr[0]; it.by = scr[1]; it.tx = 0; it.ty = 0;
        /* a group caption only shows when it is on the near side of the ring (or on the map) and fully on screen */
        if (!it.s && it.vis) { const gp = groupPos[it.g]; it.vis = (state.map > .5 || gp.x * camera.position.x + gp.z * camera.position.z > 0) && it.bx - it.w / 2 > 6 && it.bx + it.w / 2 < W - 6; } });
      for (let pass = 0; pass < 6; pass++) for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        const A = items[i], B = items[j]; if (!A.vis || !B.vis || !A.w || !B.w) continue;
        const ax = A.bx + A.tx - A.w / 2, ay = A.by + A.ty - A.h * A.cy, bx = B.bx + B.tx - B.w / 2, by = B.by + B.ty - B.h * B.cy;
        const ox = Math.min(ax + A.w, bx + B.w) - Math.max(ax, bx) + 8, oy = Math.min(ay + A.h, by + B.h) - Math.max(ay, by) + 5;
        if (ox <= 0 || oy <= 0) continue;
        const wa = A.s ? 1 : .35, wb = B.s ? 1 : .35, f = 1 / (wa + wb);   /* group captions give way less than the pills */
        if (oy <= ox * 1.6) { const s = (ay + A.h / 2 < by + B.h / 2 ? -1 : 1) * oy; A.ty += s * wa * f; B.ty -= s * wb * f; }
        else { const s = (ax + A.w / 2 < bx + B.w / 2 ? -1 : 1) * ox; A.tx += s * wa * f; B.tx -= s * wb * f; }
      }
      const k = settled ? .22 : 1; settled = true;
      items.forEach(it => { it.ox += (it.tx - it.ox) * k; it.oy += (it.ty - it.oy) * k;
        const t = !it.vis ? 'translate(-999px,-999px)' : `translate(${(it.bx + it.ox).toFixed(1)}px,${(it.by + it.oy).toFixed(1)}px) translate(-50%,${it.cy === 1 ? -100 : -50}%)`;
        if (it.t !== t) { it.t = t; it.el.style.transform = t; } });
    }

    /* camera: a pure function of the scroll position. Between two stops it flies an arc bowed away from the centre, rises and pulls back,
       trails a little sideways (banking without roll), and looks ahead toward where it is going; then settles long and soft. */
    function placeCamera(now) {
      const n = poses.length - 1, ps = clamp(state.p, 0, n), i = Math.min(n - 1, Math.floor(ps)), k = ease((ps - i - .06) / .88);
      const A = poses[i], B = poses[i + 1], amp = reduce ? 0 : 1;
      const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz);
      let nx = 0, nz = 0, tx = 0, tz = 0;
      if (L > .01) { tx = dx / L; tz = dz / L; nx = -tz; nz = tx; if (nx * (A.x + B.x) + nz * (A.z + B.z) < 0) { nx = -nx; nz = -nz; } }
      const bow = Math.min(L * .17, 3.2) * amp, lift = (i >= 1 ? .5 + Math.min(L * .06, 1.4) : .2) * amp;
      const kl = 1 - Math.pow(1 - k, 1.8), sk = sin(PI * k), sl = sin(PI * kl);
      cam.cx = lerp(A.x, B.x, k) + nx * bow * sk; cam.cy = lerp(A.y, B.y, k) + lift * sk; cam.cz = lerp(A.z, B.z, k) + nz * bow * sk;
      cam.lx = lerp(A.x, B.x, kl) + nx * bow * sl; cam.ly = lerp(A.y, B.y, kl) + lift * sl * .7; cam.lz = lerp(A.z, B.z, kl) + nz * bow * sl;
      cam.yaw = A.yaw + wrap(B.yaw - A.yaw) * k; cam.el = lerp(A.el, B.el, k) + sk * (i >= 1 ? 10 : 3) * D2R * amp;
      cam.d = lerp(A.d, B.d, k) * (1 + (i >= 1 ? .34 : .04) * sk);
      /* bank: the camera lags behind the turn, sideways to the direction of travel */
      const bank = -Math.min(L * .07, 1.4) * sk * amp; cam.bx = tx * bank; cam.bz = tz * bank;
      if (state.map > .001) { const m = io(state.map), P = mapPose;
        cam.cx = lerp(cam.cx, P.x, m); cam.cy = lerp(cam.cy, P.y, m); cam.cz = lerp(cam.cz, P.z, m);
        cam.lx = lerp(cam.lx, P.x, m); cam.ly = lerp(cam.ly, P.y, m); cam.lz = lerp(cam.lz, P.z, m);
        cam.yaw += wrap(P.yaw - cam.yaw) * m; cam.el = lerp(cam.el, P.el, m); cam.d = lerp(cam.d, P.d, m); cam.bx *= 1 - m; cam.bz *= 1 - m; }
      const sway = reduce ? 0 : state.focus ? .045 : .075, yaw = cam.yaw + sin(now * .13) * sway, el = cam.el + (reduce ? 0 : sin(now * .1) * .012), d = cam.d;
      camera.position.set(cam.cx + d * sin(yaw) * cos(el) + cam.bx, cam.cy + d * sin(el), cam.cz + d * cos(yaw) * cos(el) + cam.bz);
      camera.lookAt(cam.lx, cam.ly, cam.lz);
      return yaw;
    }

    const col2 = new THREE.Color();
    function frame(ms) {
      requestAnimationFrame(frame);
      /* bloom budget: if frames average over 24 ms for 60 frames, drop the bloom for the session */
      if (fx.on && !fx.forced && !state.dim) { const dt = ms - fx.last; fx.last = ms;
        if (dt > 0 && dt < 250 && ++fx.warm > 30) { fx.sum += dt - fx.acc[fx.n % 60]; fx.acc[fx.n % 60] = dt; fx.n++;
          if (fx.n >= 60 && fx.sum / 60 > 24) fx.on = false; } }
      if (state.dim && (++skip % 3)) return;
      const now = ms / 1000, focusId = state.focus || null, tm = reduce ? now * .5 : now, wt = reduce ? now * .35 : now;
      const yaw = placeCamera(now), d = cam.d;
      scene.fog.near = d * .95 + 6; scene.fog.far = d * 1.9 + 34;
      aim(key, yaw - .8, 56 * D2R); aim(rim, yaw + PI + .7, 22 * D2R); aim(fill, yaw + 1.35, 14 * D2R);
      SU.uTime.value = wt; SU.uKey.value.copy(key.position).normalize(); SU.uFogN.value = scene.fog.near; SU.uFogF.value = scene.fog.far;
      starU.uT.value = now; starU.uPR.value = fx.on && rtMain ? Math.min(renderer.getPixelRatio(), 1.5) : renderer.getPixelRatio();
      camera.updateMatrixWorld(); sky.position.copy(camera.position); corona.quaternion.copy(camera.quaternion);
      const ds = clamp(d / 42, .45, 1.25); dots.material.size = .17 * ds; sparks.material.size = .09 * ds;

      const hot = focusId || hoverId;
      stations.forEach((s, si) => {
        const on = s.id === hot; s.hs += ((on ? 1 : 0) - s.hs) * .16;
        s.tick(now + s.ph); s.obj.rotation.y = (s.slot < 0 ? 0 : now * .22 + s.ph); s.obj.scale.setScalar(1 + .16 * s.hs); s.obj.position.y = .06 * sin(now * 1.1 + s.ph) + .12 * s.hs;
        edgeCol(s, col);
        const dim = hot && !on ? .6 : 1, o0 = si * CIRC.length * CS * 6, warm = s.seen || s.id === 'hire' ? .75 : 1;
        for (let hi = 0; hi < CIRC.length; hi++) { const kk = CIRC[hi][2] * dim * warm * (1 + s.hs * .6); for (let q = 0; q < CS * 2; q++) put(oCol, o0 + hi * CS * 6 + q * 3, col, kk); }
        rimBand.setColorAt(si, col2.copy(col).multiplyScalar((.09 + .2 * s.hs) * dim));
        /* three indicator lights on the deck's front edge: steady pearl, breathing steel, and the station's state */
        leds.setColorAt(si * 3, col2.copy(cPale).multiplyScalar(.5));
        leds.setColorAt(si * 3 + 1, col2.copy(cVio).multiplyScalar(.3 + .5 * (.5 + .5 * sin(now * 2.2 + s.ph))));
        leds.setColorAt(si * 3 + 2, col2.copy(on || s.hs > .5 ? cLive : s.seen ? cDone : cInd).multiplyScalar(on ? 1.2 + .8 * ((now * 2.5 % 1) < .55 ? 1 : .25) : s.seen ? 1.3 : .9));
        const w = s.w; if (!w) return;
        /* the atmosphere carries the station's state: steel idle, gold in focus (and always for Hire me), mint once visited */
        col2.copy(col).multiplyScalar(((s.id === 'hire' ? 1 : s.seen ? .5 : .3) + .9 * s.hs) * dim); atm.setColorAt(w.ai, col2); if (w.twin) atm.setColorAt(NA - 1, col2);
        col2.copy(col).multiplyScalar(((s.id === 'hire' ? .45 : .26) + .5 * s.hs) * dim);
        for (let mi = 0; mi < w.mats.length; mi++) w.mats[mi].uniforms.uRim.value.copy(col2);
        w.spinG.rotation.y = wt * w.d.spin;
        if (w.belt) w.belt.parent.rotation.y = wt * .045;
        if (w.twin) { const th = wt * .09 + 1.2, rx = w.tw[0], rz = w.tw[1], ca = cos(th) * 3, sa = sin(th) * 2.55;
          w.twin.position.set(rx * ca + rz * sa, sin(th) * .9, rz * ca - rx * sa); w.twin.rotation.y = wt * .07;
          dum.position.set(s.pos.x + psc * w.twin.position.x, TOPY + psc * (w.twin.position.y - w.r), s.pos.z + psc * w.twin.position.z); dum.rotation.set(0, 0, 0); dum.scale.setScalar(psc * 1.1);
          dum.updateMatrix(); atm.setMatrixAt(NA - 1, dum.matrix); atm.instanceMatrix.needsUpdate = true; }
        for (let mi = 0; mi < w.moons.length; mi++) { const m = w.moons[mi], th = wt * m.sp + m.ph, x = cos(th) * m.rad, z0 = sin(th) * m.rad, y = z0 * sin(m.inc), z = z0 * cos(m.inc);
          m.me.position.set(x * cos(m.node) + z * sin(m.node), y, -x * sin(m.node) + z * cos(m.node)); m.me.rotation.y = wt * .2; }
        for (let pi = 0; pi < w.pulses.length; pi++) { const k = (wt * .22 + pi * .5) % 1, pr = w.pulses[pi]; pr.scale.setScalar(w.r * (1.12 + 1. * k)); pr.material.opacity = (1 - k) * (1 - k) * .5 * dim; }
      });
      rimBand.instanceColor.needsUpdate = true; leds.instanceColor.needsUpdate = true; atm.instanceColor.needsUpdate = true;
      oGeo.attributes.color.needsUpdate = true;

      /* lanes: gold, brighter near the star (fresh work) and on the ones touching the station in focus */
      let o = 0, lo = 0;
      edges.forEach((e, ei) => {
        const on = hot && (e.a.id === hot || e.b.id === hot) && !(e.spine && hot === core.id) ? 1 : 0;
        e.k += (on - e.k) * .12; const quiet = hot && !on ? .45 : 1;
        if (e.spine) {
          for (let l = 0; l < LANES; l++) {
            const ad = Math.abs(l - MIDL) / MIDL, lg = (1 - .4 * ad) * lerp(.95, 1.6, e.k) * quiet;
            for (let j = 0; j < LD; j++, o += 3) { const u = (j / LD + tm * e.sp + l * .137 + e.ph) % 1; rib(e, u, l, tm, dPos, o);
              col.copy(cHi).lerp(cLive, clamp(u * 1.6, 0, 1)); put(dCol, o, col, Math.pow(sin(PI * u), .5) * lg * (.7 + .3 * sin(j * 2.3 + l))); }
            const rg = lerp(.07, .2, e.k) * quiet * (1 - .4 * ad);
            col.copy(cLive);
            /* each lane point is computed once and shared by the two segments that meet there */
            for (let j = 0; j <= RS; j++) { rib(e, j / RS, l, tm, tmp, 0); const f = Math.pow(sin(PI * j / RS), .5) * rg;
              if (j > 0) { const q = lo + (j - 1) * 6 + 3; lPos[q] = tmp[0]; lPos[q + 1] = tmp[1]; lPos[q + 2] = tmp[2]; put(lCol, q, col, f); }
              if (j < RS) { const q = lo + j * 6; lPos[q] = tmp[0]; lPos[q + 1] = tmp[1]; lPos[q + 2] = tmp[2]; put(lCol, q, col, f); } }
            lo += RS * 6;
          }
        } else {
          /* comets: a bright head and a fading tail, three per transfer orbit; pearl idle, gold when its station is in focus */
          col.copy(cPale).lerp(cLive, e.k);
          for (let c = 0; c < COM; c++) { const head = (c / COM + now * e.sp + e.ph) % 1;
            for (let j = 0; j < TAIL; j++, o += 3) { const u = head - j * .011, uu = (u + 1) % 1; e.curve.getPoint(uu, v2); dPos[o] = v2.x; dPos[o + 1] = v2.y; dPos[o + 2] = v2.z;
              put(dCol, o, col, (1 - j / TAIL) * Math.pow(sin(PI * uu), .4) * lerp(.5, 1.2, e.k) * quiet); } }
        }
      });
      /* transfer orbit strands: steel, colour only (positions are fixed by layout) */
      let ao = NRAIL * 3;
      links.forEach(e => { const quiet = hot && e.k < .5 ? .4 : 1; col.copy(cVio).lerp(cLive, e.k);
        for (let q = 0; q < AS * 4; q++, ao += 3) { const u = ((q % (AS * 2)) >> 1) / AS; put(lCol, ao, col, lerp(.11, .6, e.k) * quiet * (.35 + .65 * sin(PI * u))); } });
      dGeo.attributes.position.needsUpdate = true; dGeo.attributes.color.needsUpdate = true;
      lGeo.attributes.position.needsUpdate = true; lGeo.attributes.color.needsUpdate = true;

      /* dust drifts on slow orbits round the star, breathing in and out */
      const sv = reduce ? .35 : 1;
      for (let j = 0; j < NK; j++) { const q = j * 5, r = kData[q], a = kData[q + 1] + now * kData[q + 3] * sv, f = .55 + .45 * sin(now * .35 * sv + kData[q + 4]);
        kPos[j * 3] = sin(a) * r * sx; kPos[j * 3 + 1] = kData[q + 2] + .3 * sin(now * .2 * sv + kData[q + 4]); kPos[j * 3 + 2] = cos(a) * r * sz;
        kCol[j * 3] = kBase[j * 3] * f; kCol[j * 3 + 1] = kBase[j * 3 + 1] * f; kCol[j * 3 + 2] = kBase[j * 3 + 2] * f; }
      kGeo.attributes.position.needsUpdate = true; kGeo.attributes.color.needsUpdate = true;

      /* star streaks: only while the camera is moving */
      if (NQ) { const cp = camera.position; if (!camInit) { prevCam.copy(cp); camInit = true; }
        camVel.subVectors(cp, prevCam); prevCam.copy(cp);
        const sp = camVel.length(), qk = clamp((sp - .03) / .35, 0, 1);
        if (qk > 0) { const L2 = Math.min(5, 3 + sp * 4);
          for (let j = 0; j < NQ; j++) { const b = j * 3, o6 = j * 6;
            const x = wrapQ(qBase[b], cp.x), y = wrapQ(qBase[b + 1], cp.y), z = wrapQ(qBase[b + 2], cp.z);
            const near = clamp(1 - Math.hypot(x - cp.x, y - cp.y, z - cp.z) / QB, 0, 1), c = qk * near * (j % 9 === 0 ? .8 : .5);
            qPos[o6] = x; qPos[o6 + 1] = y; qPos[o6 + 2] = z; qPos[o6 + 3] = x - camVel.x * L2; qPos[o6 + 4] = y - camVel.y * L2; qPos[o6 + 5] = z - camVel.z * L2;
            const cc = j % 9 === 0 ? cLive : cPale; put(qCol, o6, cc, c); put(qCol, o6 + 3, cc, 0); }
          qGeo.attributes.position.needsUpdate = true; qGeo.attributes.color.needsUpdate = true; if (!qOn) { qGeo.setDrawRange(0, NQ * 2); qOn = true; }
        } else if (qOn) { qGeo.setDrawRange(0, 0); qOn = false; } }

      if (fx.on && rtMain) renderFx(); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
      placeLabels();
    }
    requestAnimationFrame(frame);

    /* click or hover the object itself, not only its label */
    const near = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 70 * 70;
      stations.forEach(s => { project(s.pos, 1.1, scr); const q = (scr[0] - x) * (scr[0] - x) + (scr[1] - y) * (scr[1] - y); if (scr[2] < 1 && q < bd) { bd = q; best = s.id; } }); return best; };
    canvas.addEventListener('pointermove', e => { if (state.focus || e.pointerType === 'touch') return; hoverId = near(e); canvas.style.cursor = hoverId ? 'pointer' : ''; });
    canvas.addEventListener('pointerleave', () => { hoverId = null; });
    canvas.addEventListener('click', e => { if (state.focus) return; const id = near(e); if (id && pick) pick(id); });

    return {
      screenOf(id) { const s = byId[id]; if (!s) return [W / 2, H / 2]; project(s.pos, 1.2, scr); return [scr[0], scr[1]]; },
      hover(id) { hoverId = id; }, seen(id) { if (byId[id]) byId[id].seen = true; }, onPick(fn) { pick = fn; }
    };
  } };
})();
