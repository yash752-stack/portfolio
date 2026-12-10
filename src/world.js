/* THE WORLD: fourteen separate places scattered through deep space, visited in order along a winding route.
   The planner core ("how") stands on a deck above a white star: the first destination, not a hub. Every project is its own world
   (own size, lean, spin, rings or moons) with an outpost deck on a short pylon where the project's small object stands.
   A faint dashed route joins consecutive stops only. The camera flies a spline through per-stop poses; mid-leg the stars streak (hyperspace).
   PF.world.init(canvas, data, labels, reduce, state) -> { screenOf(id), hover(id), seen(id), onPick(fn) } or null
   state = { p, map, focus, dim } is owned by the page and read here every frame: p = scroll position in stops (0 = home, i = station i)
   data = { stations:[{id, slot}], links, groups:[{slot}] }; slot -1 = the core. Links are not drawn in the world (they live in the panels).
   labels = { id: element }, positioned here every frame.
   Object contract: an object group's origin is the station position; objects stand on a flat deck at y = 0.3, radius ~1.3 (1.7x for the core).
   Planet geometry stays below y = 0.2 under that deck, and outside a cylinder of radius 1.4 (core 2.3) above it.
   Colour: space is near-black; the star is white-hot; planets are natural, muted surfaces with a thin air rim and a hard terminator.
   Human-made things (decks, route, focus, visited, streaks) are hologram light: ice blue 0x6FC3FF / 0xC9E8FF and pearl.
   Glow: the scene renders to a half-float target, a two-level bloom is added, then ACES + sRGB + a faint vignette.
   Bloom is off by default (its targets are not even allocated); ?fx=on turns it on. ?stats=1 shows fps, draw calls and triangles; ?ql=off holds the resolution ladder.
   Performance: planet, sky, star, corona, ring and tunnel noise is baked to textures; miniatures are built lazily and drawn only near the camera. */
(function () {
  'use strict';
  const PF = window.PF = window.PF || {};
  PF.world = { init(canvas, data, labels, reduce, state) {
    const THREE = window.THREE; if (!THREE) return null;
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    /* resolution: 1x on a desktop, at most 1.25x on a phone (its pixels are small); the ladder below steps down to 0.6x if frames run long */
    const PR0 = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: PR0 < 1.5, powerPreference: 'high-performance' }); } catch (e) { return null; }
    const qs = new URLSearchParams(location.search), fxq = qs.get('fx'), FX_ON = fxq === 'on';
    /* ?stats=1: a tiny overlay with smoothed fps, the worst frame in the last second, draw calls, triangles, pixel ratio and bloom */
    const statsEl = qs.get('stats') ? document.createElement('div') : null;
    const stats = { fps: 60, worst: 0, wAcc: 0, t0: 0, last: 0, n: 0 };
    if (statsEl) { statsEl.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99999;font:12px/1.35 monospace;color:#9f9;background:#000;padding:4px 7px;pointer-events:none;white-space:pre';
      document.body.appendChild(statsEl); renderer.info.autoReset = false; }
    renderer.setPixelRatio(PR0); renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
    const io = t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    /* palette: IND graphite, VIO steel, PALE pearl, DARK slate, LIVE ice blue (accent, human-made light only), DONE pearl (visited), NIGHT ink (+ GOLD_HI ice highlight, COAL, SEAM).
       The names are kept from the old gold/mint set so the object files keep working. Natural things (planets, the star, the sky) use their own colours. */
    const IND = 0x3A4152, VIO = 0x8A93A6, PALE = 0xE8ECF4, LIVE = 0x6FC3FF, DONE = 0xE8ECF4, DARK = 0x1A1D27, NIGHT = 0x060709;
    const GOLD_HI = 0xC9E8FF, ICE_DEEP = 0x2F7FBF, COAL = 0x11131A, SEAM = 0x2A2F3D;
    const STAR_DEEP = 0x9DB0CC, STAR_MID = 0xEEF2FA, STAR_HI = 0xFFFFFF;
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
      panel(PALE, 1.9, 9, 6, 1.5, 7, 3.5);       /* key: large, soft, above and in front */
      panel(PALE, .9, 14, 2.2, 0, 9, -2);         /* top light bar, gives long highlights on top faces */
      panel(LIVE, .45, 9, .4, -7, 1.6, -3);     /* ice strip low on the left-back: a hologram rim on edges */
      panel(VIO, .35, 8, 6, 7, 2.5, -4);          /* cool dim fill */
      panel(SEAM, .5, 30, 30, 0, -6, 0);          /* a faint floor bounce so undersides are not pure black */
      /* a dim horizon band all round: every vertical face gets a soft line of light, whichever way it faces */
      es.add(new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 3.5, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(.22), side: THREE.BackSide })));
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(es, .035).texture; pm.dispose();
      es.traverse(o => { if (o.material) o.material.dispose(); }); pg.dispose();
    })();
    /* light: neutral key, a subtle warm rim and a cool fill that keep their angle to the camera */
    /* film key: one hard white key from the side, deep shadows, a cool rim from behind, almost no fill */
    scene.add(new THREE.HemisphereLight(PALE, NIGHT, .22), new THREE.AmbientLight(0xffffff, .04));
    const key = new THREE.DirectionalLight(0xFFF8EE, 3.1), rim = new THREE.DirectionalLight(0xDCE6F4, 1.25), fill = new THREE.DirectionalLight(VIO, .22);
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
      if (lit && !own) { m.emissive.copy(col); m.emissiveIntensity = FX_ON ? .35 : .55; }   /* without bloom the lit colours carry a little more of their own light */
      return m;
    };
    const M = (c, own) => own ? stdFor(c, true) : (shared[c] || (shared[c] = stdFor(c, false)));
    const add = (g, geo, c, x, y, z, own) => { const m = new THREE.Mesh(geo, typeof c === 'number' ? M(c, own) : c); m.position.set(x, y, z); g.add(m); return m; };
    const box = (g, w, h, d, x, y, z, c, own) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, own);
    const ball = (g, r, x, y, z, c, own) => add(g, new THREE.SphereGeometry(r, 14, 10), c, x, y, z, own);
    const ring = (g, r, tube, x, y, z, c) => add(g, new THREE.TorusGeometry(r, tube, 6, 56), new THREE.MeshBasicMaterial({ color: c }), x, y, z);

    const T = { THREE, M, add, box, ball, ring, glowTex, clamp, lerp, io, C: { IND, VIO, PALE, LIVE, DONE, DARK, NIGHT, GOLD_HI, ICE_DEEP, COAL, SEAM } };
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
    /* equirect sampling by direction: longitude/latitude from the unit vector; gradients are unwrapped across the 0/1 longitude seam so mip selection never jumps */
    const EQ = `
      vec2 eqUV(vec3 d){ return vec2(atan(-d.z, d.x) * .1591549 + .5, asin(clamp(d.y, -1., 1.)) * .3183099 + .5); }
      vec2 eqW(vec2 g){ g.x -= floor(g.x + .5); return g; }
      #if __VERSION__ >= 300
        #define TG(s, uv, gx, gy) textureGrad(s, uv, gx, gy)
      #else
        #define TG(s, uv, gx, gy) texture2D(s, uv)
      #endif
    `;
    const OUT = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    `;
    const VS_W = `varying vec3 vP, vN, vW;
      void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        vN = normalize((vec4(normalMatrix * normal, 0.) * viewMatrix).xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
    /* planet surfaces are BAKED: the fourteen procedural recipes (uKind picks one, uC0..uC2 are the planet's dark / mid / light neutrals) run once into
       equirect textures, never per pixel per frame. B1 = sqrt(albedo) + height; B2 = the kind's extras (clouds, land, lights, lava, facets).
       A 256x128 bake is made at start; a sharper one is baked in idle time, a strip at a time, nearest worlds first. */
    const RECIPE = `
      vec3 ramp(float h){ h = clamp(h, 0., 1.); return h < .5 ? mix(uC0, uC1, h * 2.) : mix(uC1, uC2, h * 2. - 1.); }
      float crater(vec3 x){ vec3 i = floor(x), f = fract(x); float hh = 0.;   /* every crater in reach adds its own bowl and rim: no seams at cell borders */
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) { vec3 g = vec3(float(k), float(y), float(z)), c = i + g; float id = h31(c + 7.3); if (id < .4) continue;
          float e = length(g + vec3(h31(c), h31(c + 17.1), h31(c + 41.7)) - f) / (.22 + .28 * id); if (e < 1.7) hh += (e < 1. ? (e * e - 1.) * .8 : 0.) + .45 * exp(-pow((e - 1.) * 4.5, 2.)); }
        return hh; }
      #define IS(n) (abs(uKind - n) < .5)
      void recipe(vec3 p, float af, out vec3 alb, out float h, out vec4 x){
        vec3 q = p + uSeed; float t = 0.; h = 0.; alb = uC1; x = vec4(0.);
        if (IS(0.)) {            /* banded gas giant */
          vec3 r = rotY(p, t * .02 * sin(p.y * 6.)); float w = fbm(r * vec3(2., 5.5, 2.) + uSeed), lat = r.y + (w - .5) * .22;
          float b1 = .5 + .5 * sin(lat * 13. + 1.), b2 = .5 + .5 * sin(lat * 38. + w * 5.);
          h = b1 * .6 + b2 * .25 + w * .15; alb = ramp(h);
        } else if (IS(1.)) {     /* storm world with one great oval storm */
          vec3 s0 = uSpot, e = normalize(cross(vec3(0., 1., 0.), s0)), nn = cross(s0, e), dv = p - s0;
          float dd = length(vec2(dot(dv, e) * .62, dot(dv, nn) * 1.15)), sr = .3, k = clamp(1. - dd / (sr * 1.7), 0., 1.);
          vec3 r = rotA(p, s0, k * k * 7. + t * .35 * k); r = rotY(r, t * .015 * sin(r.y * 5.));
          float w = fbm(r * vec3(2.4, 6.5, 2.4) + uSeed), lat = r.y + (w - .5) * .3, bands = .5 + .5 * sin(lat * 10. + w * 4.);
          h = mix(bands, w, .45) * .8;
          float inS = smoothstep(sr, sr * .55, dd), ring = exp(-pow((dd - sr) / .03, 2.));
          alb = mix(ramp(h), mix(uC1, uC2, w * 1.2), inS) * (1. - .45 * ring);
          vec3 v = vor(r * 6.); float ws = smoothstep(.18, .08, v.x) * step(.82, v.z); alb = mix(alb, uC2, ws * .7);
          h += inS * .3 + ws * .2;
        } else if (IS(2.)) {     /* ocean world: dark glossy sea, a few islands, swirling cloud */
          float isl = smoothstep(.6, .63, fbm(q * 2.3));
          vec3 r = rotY(p, t * .018), wq = r * 2.1; wq += 1.2 * vec3(fbm3(wq + 1.7), fbm3(wq + 9.2), fbm3(wq + 3.3));
          float cloud = smoothstep(.5, .74, fbm(wq * 1.4 + uSeed));
          alb = mix(mix(uC0, uC1, fbm3(q * 5.) * .8), mix(uC1, uC2, .35), isl); alb = mix(alb, uC2, cloud * .95);
          h = cloud * .35 + smoothstep(.55, .7, fbm(q * 2.3)) * .3; x = vec4(cloud, isl, 0., 0.);
        } else if (IS(3.)) {     /* ice world: polar caps and two scales of cracks */
          float n = fbm(q * 3.), cap = smoothstep(.6, .78, abs(p.y) + (n - .5) * .3);
          vec3 v = vor(q * 4. + (fbm3(q * 2.5) - .5) * 1.1); float e1 = v.y - v.x, cr = 1. - smoothstep(0., .045 + fwidth(e1), e1);
          vec3 v2 = vor(q * 10. + 5.); float e2 = v2.y - v2.x, cr2 = (1. - smoothstep(0., .035 + fwidth(e2), e2)) * smoothstep(.06, .02, fwidth(e2));
          float c = max(cr, cr2 * .55 * af) * (1. - cap * .8);
          alb = mix(mix(uC0, uC1, n), uC2, cap); alb = mix(alb, uC0 * .45, c * .8);
          h = n * .35 + cap * .25 - (1. - smoothstep(0., .14, e1)) * .4 * (1. - cap);
        } else if (IS(4.)) {     /* continents and seas under thin cloud (the twin pair) */
          float land = smoothstep(.48, .53, fbm(q * 1.7)), m = fbm(q * 6.);
          alb = mix(uC0 * (.8 + .4 * fbm3(q * 8.)), mix(uC1, uC2, smoothstep(.4, .8, m)), land);
          float cl = smoothstep(.58, .8, fbm(rotY(p, t * .015) * 3. + uSeed + 3.)); alb = mix(alb, uC2, cl * .7);
          h = smoothstep(.42, .6, fbm(q * 1.7)) * (.3 + m * .6) + cl * .2; x = vec4(cl, land, 0., 0.);
        } else if (IS(5.)) {     /* cratered moon: maria and three sizes of crater */
          float n = fbm(q * 2.6), mare = smoothstep(.52, .62, fbm3(q * 1.3 + 4.));
          float cr = crater(q * 2.6) * .7 + crater(q * 6. + 3.) * .4 + crater(q * 14. + 9.) * .22 * af;
          h = n * .3 + cr; alb = mix(mix(uC1, uC2, clamp(n * 1.1 + cr * .35 - .25, 0., 1.)), uC0, mare * .75);
        } else if (IS(6.)) {     /* desert: long dune ridges in wide fields, dark mesas */
          float n = fbm(q * 2.); vec3 wq = q * 3. + (fbm3(q * 3.5) - .5) * 1.8;
          float dl = sin(dot(wq, vec3(.78, .35, .52)) * 11.), field = smoothstep(.3, .65, fbm3(q * 1.2 + 2.)) * af, crest = pow(1. - abs(dl), 4.);
          float mesa = smoothstep(.6, .68, fbm(q * 3.2 + 8.));
          alb = mix(uC1, uC2, clamp(n * .9, 0., 1.)) * (1. - .28 * (.5 - .5 * dl) * field); alb = mix(alb, uC2, crest * field * .45); alb = mix(alb, uC0, mesa * .75);
          h = n * .3 + (.5 + .5 * dl) * field * .22;
        } else if (IS(7.)) {     /* crystalline: every cell its own facet (the facet tilt and the bright edge go to B2) */
          vec3 v = vor(q * 2.6 + (fbm3(q * 2.) - .5) * .9); vec3 rv = vec3(h31(gCell), h31(gCell + 3.1), h31(gCell + 7.7));
          float edge = (1. - smoothstep(0., .025 + fwidth(v.y - v.x), v.y - v.x)) * af;
          alb = mix(mix(uC0, uC1, .15 + .85 * v.z), uC2 * .85, step(.86, v.z)); x = vec4(rv, edge);
        } else if (IS(8.)) {     /* machined world: panels, grooves, an equatorial trench with running lights */
          float lon = atan(p.z, p.x), lat = asin(clamp(p.y, -1., 1.)), cl = max(cos(lat), .05);
          vec2 g = vec2(lon * 44. / 6.2832, lat * 7.), id = floor(g), f = fract(g);
          if (h31(vec3(id, 3.)) > .55) { g *= 2.; id = floor(g) + 100.; f = fract(g); }
          float ph = h31(vec3(id, 1.)), gl = min(min(f.x, 1. - f.x) * cl, min(f.y, 1. - f.y)), groove = (1. - smoothstep(.025, .07, gl)) * (.35 + .65 * af);
          float trench = 1. - smoothstep(.035, .05, abs(lat));
          alb = mix(mix(uC0, uC1, .25 + .6 * ph), uC2, step(.985, ph) * .35) * (1. - .7 * groove); alb = mix(alb, uC0 * .4, trench);
          float win = step(.985, h31(vec3(id, 7.))) * step(.3, f.x) * step(f.x, .7) * step(.35, f.y) * step(f.y, .65);
          x = vec4(win, trench * (1. - smoothstep(0., .02, abs(lat))), 0., 0.);
          h = ph * .15 - (1. - smoothstep(0., .16, gl)) * .45 * af - (1. - smoothstep(.03, .09, abs(lat))) * .6;
        } else if (IS(9.)) {     /* molten world: dark crust plates split by thin gold seams */
          vec3 wq = q * 2.3 + (fbm3(q * 3.) - .5) * .9, v = vor(wq); float e = v.y - v.x;
          float seam = 1. - smoothstep(0., .05 + fwidth(e), e), core = 1. - smoothstep(0., .018 + fwidth(e) * .5, e);
          vec3 v2 = vor(wq * 2.6 + 3.); float s2 = (1. - smoothstep(0., .035, v2.y - v2.x)) * smoothstep(.45, .6, fbm3(q * 2. + 1.));
          float n = fbm(q * 5.);
          alb = mix(uC0, uC2, n * .8) * (1. - seam * .7);
          x = vec4((seam * .8 + s2 * .6) / 1.4, core, 1. - smoothstep(0., .25, e), v.z);
          h = n * .45 - (1. - smoothstep(0., .2, e)) * .5;
        } else if (IS(10.)) {    /* plated world: a mosaic of plates in different tones */
          vec3 v = vor(q * 3.4); float n = fbm(q * 4.), line = 1. - smoothstep(0., .05, v.y - v.x);
          alb = mix(mix(uC0, uC2, .05 + .9 * v.z * v.z), uC1, n * .3) * (1. - .7 * line);
          h = n * .35 - (1. - smoothstep(0., .16, v.y - v.x)) * .5;
        } else if (IS(11.)) {    /* stretched hazy world: long wind streaks */
          vec3 r = rotY(p, t * .03); float s = fbm(vec3(r.x * 1.5, r.y * 7., r.z * 1.5) + uSeed), sw = fbm3(r * 3. + s);
          h = s * .7 + sw * .3; alb = ramp(h);
        } else {                 /* the destination: bright cloud world, lights of settlements on its night side */
          vec3 r = rotY(p, t * .02), wq = r * 1.8; wq += vec3(fbm3(wq + 2.), fbm3(wq + 5.), fbm3(wq + 8.));
          float c = fbm(wq + uSeed), land = smoothstep(.5, .56, fbm(q * 1.6));
          alb = mix(mix(uC1, uC0, land * .6), uC2, smoothstep(.45, .7, c));
          vec3 v = vor(q * 22.); float city = land * step(.62, v.z) * (1. - smoothstep(.05, .14, v.x)) * 2.4 + land * smoothstep(.55, .8, fbm3(q * 9.)) * .05;
          h = c * .2; x = vec4(smoothstep(.45, .7, c), land, city / 2.5, 0.);
        }
      }`;
    const VS_BAKE = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
    /* one texel per direction: u = longitude, v = latitude (the inverse of eqUV) */
    const FS_BAKE = `
      uniform float uKind, uOut; uniform vec3 uC0, uC1, uC2, uSeed, uSpot; varying vec2 vUv;
      ${NOISE}
      ${RECIPE}
      void main(){ float lo = (vUv.x - .5) * 6.2831853, la = (vUv.y - .5) * 3.1415927;
        vec3 p = vec3(cos(la) * cos(lo), sin(la), -cos(la) * sin(lo)); float af = smoothstep(.014, .004, length(fwidth(p)));
        vec3 alb; float h; vec4 x; recipe(p, af, alb, h, x);
        gl_FragColor = uOut < .5 ? vec4(sqrt(max(alb, 0.)), clamp((h + 1.) / 3., 0., 1.)) : x; }`;
    /* the surface as drawn: baked textures, the map when it has arrived (#define MAP), relief and ring shadow unless the world is a few pixels (#define TINY) */
    const FS_PLANET = `
      uniform float uTime, uKind, uBump, uFogN, uFogF, uFade, uRI, uRO, uSpec, uShin, uX;
      uniform vec3 uRN, uRC, uC1, uC2, uRim, uKey, uSun, uFogC, uLava, uLavaHi, uCity;
      uniform sampler2D uB1, uB2, uMap, uCloudT, uNightT, uRingT, uRingP;
      uniform float uMix, uVC, uHue, uSat, uCon, uOver, uPC, uPL, uCloudK, uCloudSp, uNightK, uWater, uRingMix;
      uniform vec3 uTint;
      varying vec3 vP, vN, vW;
      ${EQ}
      vec3 rotA(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
      /* per-world grade: hue turned about the grey axis, saturation, contrast about mid-grey, then a tint */
      vec3 grade(vec3 c){ c = max(rotA(c, vec3(.57735), uHue), 0.); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, uSat), 0.);
        return pow(c / .2, vec3(uCon)) * .2 * uTint; }
      vec3 bumpN(vec3 N, float hh){ vec3 dpx = dFdx(vW), dpy = dFdy(vW); float dhx = dFdx(hh), dhy = dFdy(hh);
        vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
        vec3 g = sign(det) * (dhx * r1 + dhy * r2); return normalize(abs(det) * N - g); }
      #define IS(n) (abs(uKind - n) < .5)
      void main(){
        vec3 p = normalize(vP); float t = uTime, fw = length(fwidth(p)), ab = smoothstep(.03, .008, fw);
        vec3 Ng = normalize(vN), N = Ng, V = normalize(cameraPosition - vW), S = normalize(uSun - vW), L = normalize(uKey + S * .12);
        float dg = dot(Ng, L), spec = uSpec, shin = uShin, bk = uBump, pcl = 0., pland = 0.; vec3 emi = vec3(0.), emiN = vec3(0.);
        vec2 uv0 = eqUV(p), gx = eqW(dFdx(uv0)), gy = eqW(dFdy(uv0));
        vec4 b1 = TG(uB1, uv0, gx, gy); vec3 alb = b1.rgb * b1.rgb; float h = b1.a * 3. - 1.;
        if (uX > .5) { vec4 x = TG(uB2, uv0, gx, gy);
          if (IS(2.)) { pcl = x.r; pland = x.g; spec = (1. - pcl) * (1. - pland) * .9; }
          else if (IS(4.)) { pcl = x.r; spec = (1. - x.g) * (1. - pcl) * .55; }
          else if (IS(12.)) { pcl = x.r; spec = (1. - x.g) * .5; emiN = uCity * x.b * 2.5; }
          else if (IS(8.)) { emi = uC2 * (x.r * .45 + x.g * step(.6, fract(atan(p.z, p.x) * 24. + t * .5)) * .8); }
          else if (IS(9.)) { emi = (uLava * x.r + uLavaHi * x.g) * 1.4 * (.7 + .3 * sin(t * 1.1 + x.a * 6.283)) + uLava * x.b * .08; }
          else if (IS(7.)) { vec3 Nf = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(Nf, Ng) < 0.) Nf = -Nf; N = normalize(Nf + (x.rgb - .5) * .8);
            vec3 rf = reflect(-V, N); float env = smoothstep(.1, .9, rf.y) * .22 + pow(max(dot(rf, L), 0.), 24.) * .5; emi = uC2 * (x.a * .3 + env * .7); }
        }
        #ifdef MAP
        if (uMix > 0.) {   /* the map: graded albedo, the recipe's own structure kept by uOver, clouds, islands, city lights */
          vec3 raw = TG(uMap, vec2(uv0.x, clamp(uv0.y, .5 - uVC, .5 + uVC)), gx, gy).rgb, ma = grade(raw); float ml = dot(ma, vec3(.2126, .7152, .0722));
          /* uVC: a gas giant's last band is carried over its pole, hiding the map's polar storm */
          float pl = dot(alb, vec3(.2126, .7152, .0722)) / max(dot(uC1, vec3(.2126, .7152, .0722)), .001);
          vec3 a2 = ma * mix(1., clamp(pl, .15, 1.8), uOver);
          a2 = mix(a2, mix(uC1, uC2, .35), pland * uPL); a2 = mix(a2, uC2, pcl * uPC);
          float cc = 0.; if (uCloudK > 0.) { cc = smoothstep(.02, .6, TG(uCloudT, uv0 + vec2(t * uCloudSp, 0.), gx, gy).r) * uCloudK; a2 = mix(a2, uC2, cc); }
          float sp2 = spec * (1. - cc); if (uWater > 0.) sp2 = smoothstep(.03, .12, raw.b - raw.r) * (1. - pcl * uPC) * .55;
          alb = mix(alb, a2, uMix); spec = mix(spec, sp2, uMix);
          float mk = smoothstep(.5, 1.5, min(length(gx) * 1536., length(gy) * 768.));   /* map relief only where a texel is about a pixel or smaller */
          h = mix(h, (sqrt(ml) * .9 + cc * .3) * mk + h * .5 * uOver, uMix);
          if (uNightK > 0.) { vec3 nm = TG(uNightT, uv0, gx, gy).rgb; emiN = mix(emiN, uCity * smoothstep(.015, .45, dot(nm, vec3(.2126, .7152, .0722))) * (1. - pcl * uPC * .7) * 2.6 * uNightK, uMix); }
        }
        #endif
        float dif;
        #ifdef TINY
          dif = max(dot(N, L), 0.) * smoothstep(-.02, .08, dg);
        #else
          if (bk > 0.) N = bumpN(N, h * bk * ab);
          dif = max(dot(N, L), 0.) * smoothstep(-.02, .08, dg);
          if (uRO > 0.) {   /* the ring's own shadow across the gas giant: march the light ray to the ring plane, same band density as the ring */
            float dn = dot(L, uRN); if (abs(dn) > .015) { float tt = dot(uRC - vW, uRN) / dn;
              if (tt > 0.) { float rx = (length(vW + L * tt - uRC) - uRI) / (uRO - uRI);
                if (rx > 0. && rx < 1.) { float dn0 = texture2D(uRingP, vec2(rx, .5)).r;
                  if (uRingMix > 0.) dn0 = mix(dn0, texture2D(uRingT, vec2(rx, .5)).a, uRingMix);
                  dif *= 1. - .88 * dn0; } } } }
        #endif
        float nv = max(dot(Ng, V), 0.);
        vec3 H = normalize(L + V); float sp = spec * pow(max(dot(N, H), 0.), shin) * smoothstep(0., .2, dg);
        vec3 col = alb * (vec3(1., .98, .95) * 1.22 * dif + .008 + .025 * nv) + sp * vec3(1., .97, .92) + emi + emiN * (1. - smoothstep(-.15, .2, dg));
        col += uRim * pow(1. - nv, 2.5) * smoothstep(-.2, .45, dg) * 1.3;
        col += vec3(.97, .98, 1.) * pow(1. - nv, 5.) * max(dot(Ng, S), 0.) * .18;
        col = mix(vec3(dot(col, vec3(.299, .587, .114))), col, .74) * uFade;   /* muted, like a matte painting on film */
        gl_FragColor = vec4(mix(col, uFogC, smoothstep(uFogN, uFogF, length(vW - cameraPosition))), 1.);
        ${OUT}
      }`;
    /* uniforms every surface shares (one object each, so one write per frame updates all) */
    const SU = { uTime: { value: 0 }, uKey: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Vector3() }, uFogN: { value: 40 }, uFogF: { value: 120 },
      uFogC: { value: new THREE.Color(NIGHT) }, uGold: { value: new THREE.Color(STAR_MID) }, uGoldHi: { value: new THREE.Color(STAR_HI) },
      uLava: { value: new THREE.Color(0xE0561C) }, uLavaHi: { value: new THREE.Color(0xFFB070) }, uCity: { value: new THREE.Color(0xE8C9A0) },
      uRingT: { value: null }, uRingMix: { value: 0 }, uRingP: { value: null } };
    const KIND = { gas: 0, storm: 1, ocean: 2, ice: 3, twin: 4, crater: 5, desert: 6, crystal: 7, machine: 8, molten: 9, plates: 10, haze: 11, home: 12 };
    const KSPEC = [.06, .05, 0, .45, 0, .04, .03, 1.8, .6, .25, .1, .08, 0], KSHIN = [12, 30, 70, 45, 50, 30, 30, 120, 45, 30, 30, 30, 60], KX = [2, 4, 7, 8, 9, 12];
    /* ---------- bakes: a fullscreen triangle into a small render target ---------- */
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const bakeScene = new THREE.Scene(), bakeCam = new THREE.Camera(), bakeTri = new THREE.BufferGeometry();
    bakeTri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const bakeQuad = new THREE.Mesh(bakeTri); bakeQuad.frustumCulled = false; bakeScene.add(bakeQuad);
    const bakeRT = (w, h, mips, wrapS, wrapT) => { const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: THREE.UnsignedByteType, generateMipmaps: !!mips,
      minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: wrapS || THREE.ClampToEdgeWrapping, wrapT: wrapT || THREE.ClampToEdgeWrapping });
      if (mips) rt.texture.anisotropy = maxAniso; return rt; };
    function runBake(mat, rt, y0, y1) {
      bakeQuad.material = mat; rt.scissorTest = y0 != null; if (rt.scissorTest) rt.scissor.set(0, y0, rt.width, y1 - y0);
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(bakeScene, bakeCam); renderer.setRenderTarget(prev); }
    const bakeU = { uKind: { value: 0 }, uOut: { value: 0 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uSeed: { value: new THREE.Vector3() }, uSpot: { value: new THREE.Vector3() } };
    const bakeMat = new THREE.ShaderMaterial({ vertexShader: VS_BAKE, fragmentShader: FS_BAKE, uniforms: bakeU, extensions: { derivatives: true }, depthTest: false, depthWrite: false });
    const BIG = mobile ? [512, 256] : [1024, 512], STRIP = mobile ? 64 : 128;
    const pBakes = [];   /* one per planet material: { U, si, size (hi), hi (wanted), rt1, rt2, h1, h2, row } */
    function bakeSurface(job, rt, out, y0, y1) { const U = job.U;
      bakeU.uKind.value = U.uKind.value; bakeU.uOut.value = out; bakeU.uC0.value.copy(U.uC0.value); bakeU.uC1.value.copy(U.uC1.value); bakeU.uC2.value.copy(U.uC2.value);
      bakeU.uSeed.value.copy(U.uSeed.value); bakeU.uSpot.value.copy(U.uSpot.value); runBake(bakeMat, rt, y0, y1); }
    /* one hi-res strip of the most urgent planet; false when nothing is left */
    function bakeStrip(p) {
      let best = null, bd = 1e9;
      for (let i = 0; i < pBakes.length; i++) { const j = pBakes[i]; if (!j.hi || j.done) continue; const d = j.si === -2 ? p : j.si < 0 ? 99 : Math.abs(p - (j.si + 1)); if (d < bd) { bd = d; best = j; } }
      if (!best) return false; const j = best, x = j.U.uX.value > .5;
      if (!j.h1) { j.h1 = bakeRT(j.size[0], j.size[1], 1, THREE.RepeatWrapping); if (x) j.h2 = bakeRT(j.size[0], j.size[1], 1, THREE.RepeatWrapping); j.row = 0; }
      const y1 = Math.min(j.size[1], j.row + STRIP); bakeSurface(j, j.h1, 0, j.row, y1); if (x) bakeSurface(j, j.h2, 1, j.row, y1); j.row = y1;
      if (j.row >= j.size[1]) { j.done = true; j.U.uB1.value = j.h1.texture; j.rt1.dispose(); if (x) { j.U.uB2.value = j.h2.texture; j.rt2.dispose(); } }
      return true; }
    /* si: the station the surface belongs to (-1 = always far, -2 = the home backdrop); size: the sharp bake (null = the small one is enough) */
    const planetMat = (kind, c, bump, seed, spot, si, size) => {
      const k = KIND[kind], U = Object.assign({}, SU, { uKind: { value: k }, uBump: { value: k === 7 ? 0 : bump }, uSpec: { value: KSPEC[k] }, uShin: { value: KSHIN[k] }, uX: { value: KX.indexOf(k) >= 0 ? 1 : 0 },
        uC0: { value: new THREE.Color(c[0]) }, uC1: { value: new THREE.Color(c[1]) }, uC2: { value: new THREE.Color(c[2]) },
        uRim: { value: new THREE.Color(0) }, uFade: { value: 1 }, uRI: { value: 0 }, uRO: { value: 0 }, uRN: { value: new THREE.Vector3(0, 1, 0) }, uRC: { value: new THREE.Vector3() }, uSeed: { value: new THREE.Vector3(seed * 3.1, seed * 1.7, seed * 2.3) }, uSpot: { value: spot || new THREE.Vector3(1, 0, 0) },
        uB1: { value: null }, uB2: { value: null },
        uMap: { value: null }, uCloudT: { value: null }, uNightT: { value: null }, uMix: { value: 0 }, uVC: { value: .5 }, uHue: { value: 0 }, uSat: { value: 1 }, uCon: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
        uOver: { value: 0 }, uPC: { value: 0 }, uPL: { value: 0 }, uCloudK: { value: 0 }, uCloudSp: { value: 0 }, uNightK: { value: 0 }, uWater: { value: 0 } });
      const mk = d => new THREE.ShaderMaterial({ vertexShader: VS_W, fragmentShader: FS_PLANET, extensions: { derivatives: true }, uniforms: U, defines: d });
      const m = mk({}); m.userData.tiny = mk({ TINY: 1 });
      /* the small bake now, so the very first frame already has a surface */
      const job = { U, si: si == null ? -1 : si, size: size || null, hi: !!size, done: false, rt1: bakeRT(256, 128, 1, THREE.RepeatWrapping), rt2: null, h1: null, h2: null, row: 0 };
      bakeSurface(job, job.rt1, 0); U.uB1.value = job.rt1.texture;
      if (U.uX.value > .5) { job.rt2 = bakeRT(256, 128, 1, THREE.RepeatWrapping); bakeSurface(job, job.rt2, 1); U.uB2.value = job.rt2.texture; }
      m.userData.job = job; pBakes.push(job); return m;
    };
    /* the map has arrived: switch the world (and its few-pixel twin material) to the MAP variant */
    const useMap = m => { [m, m.userData.tiny].forEach(x => { x.defines.MAP = 1; x.needsUpdate = true; }); };
    /* the other noise in the scene (ring bands, sky, star, corona, jump tunnel) is baked the same way, once */
    const miscBake = (fs, u, w, h, mips, wrapS, wrapT) => { const rt = bakeRT(w, h, mips, wrapS, wrapT);
      const m = new THREE.ShaderMaterial({ vertexShader: VS_BAKE, fragmentShader: fs, uniforms: u || {}, extensions: { derivatives: true }, depthTest: false, depthWrite: false });
      runBake(m, rt); m.dispose(); return rt.texture; };
    const DIR_UV = 'vec3 dirOf(vec2 uv){ float lo = (uv.x - .5) * 6.2831853, la = (uv.y - .5) * 3.1415927; return vec3(cos(la) * cos(lo), sin(la), -cos(la) * sin(lo)); }';
    SU.uRingP.value = miscBake(`varying vec2 vUv; ${NOISE}
      void main(){ float r = vUv.x, n = vn(vec3(r * 60., 0., 0.)) * .5 + vn(vec3(r * 170., 3., 0.)) * .3 + vn(vec3(r * 9., 9., 0.)) * .2;
        gl_FragColor = vec4(smoothstep(0., .06, r) * smoothstep(1., .9, r) * (.2 + .8 * n) * (1. - .9 * exp(-pow((r - .62) / .022, 2.))), n, 0., 1.); }`, null, 1024, 1, 0);


    /* the worlds: kind, radius, axial lean (tilt about z, tx about x), spin (rad/s), dark / mid / light surface colours, bump, air colour (0 = airless), extras.
       Each world is its own place: its own size, its own lean, its own spin; rings, belts and moons follow from that. Colours are natural and a little muted. */
    const WORLD = {
      classroom: { k: 'storm', r: 2.0, tilt: .3, tx: .14, spin: .006, c: [0x3A2A1E, 0x94775A, 0xE2D4BC], b: .05, air: 0xB8A68A, moons: [[3.4, .42, .5, .24, .14]] },
      callai: { k: 'ocean', r: 1.5, tilt: -.42, tx: .2, spin: .03, c: [0x050F1B, 0x103252, 0xEEF2F6], b: .06, air: 0x6FA2DA },
      voicekb: { k: 'twin', r: 1.3, tilt: .22, tx: -.3, spin: .05, c: [0x8A7556, 0xB9A27E, 0xE6DAC2], b: .08, air: 0xC9B89A, twin: [0x3A3734, 0x7E7770, 0xCFC8BE] },
      eyeside: { k: 'ice', r: 1.7, tilt: .62, tx: 0, spin: .025, c: [0x8A97A6, 0xD2DAE2, 0xF6F8FA], b: .12, air: 0xC8DCF0 },
      finrag: { k: 'gas', r: 2.3, tilt: -.3, tx: .22, spin: .05, c: [0x5A4430, 0xAE916C, 0xE8DAC0], b: .03, air: 0xC8B494, ring: true, hr: 4.3 },
      focusguard: { k: 'machine', r: 1.55, tilt: .12, tx: -.42, spin: .04, c: [0x161922, 0x3A4152, 0xC9D0DE], b: .1, air: 0, band: true },
      vektor: { k: 'desert', r: 1.9, tilt: -.22, tx: .3, spin: .02, c: [0x4A3322, 0xB08A60, 0xE2CDA6], b: .1, air: 0xD8BC92, suns: true },
      jobhunter: { k: 'twin', r: 1.3, tilt: .45, tx: .1, spin: .03, c: [0x0B1A20, 0x1E3520, 0x55623A], b: .1, air: 0x9CC2E0, giant: true },
      renewal: { k: 'haze', r: 1.2, tilt: -.5, tx: .2, spin: .03, c: [0x4A4238, 0x8C8170, 0xCFC5B0], b: .02, air: 0xC7BBA2, stretch: 1.18, halo: 1.3,
        moons: [[1.95, .2, .35, .27, .5], [2.2, .32, 1.6, .2, -.36], [2.42, .12, 2.7, .15, .27], [2.55, .3, 4.4, .19, .2]] },
      camview: { k: 'crater', r: 1.8, tilt: .2, tx: .35, spin: .015, c: [0x2C2C2B, 0x6C6A66, 0xBDBAB4], b: .16, air: 0, debris: true, hr: 4.2 },
      cardcheck: { k: 'crystal', r: 1.45, tilt: -.3, tx: -.15, spin: .03, c: [0x161B22, 0x46515E, 0xDCE4EC], b: 0, air: 0x9FB4C8, shards: true },
      decks: { k: 'molten', r: 1.75, tilt: .4, tx: -.22, spin: .02, c: [0x090807, 0x1C1816, 0x4A403A], b: .1, air: 0x9A4420, debris: true, hr: 4.2 },
      hire: { k: 'home', r: 2.0, tilt: -.25, tx: .12, spin: .03, c: [0x4A5430, 0x15385A, 0xF0F2F4], b: .04, air: 0x7FB0E8, beacon: true, halo: 1.22, moons: [[3.5, .25, 4.1, .22, .1]] }
    };
    let BOOST = 1.55;   /* overview scale of every world; larger on a tall phone canvas */
    const TOPY = -.2, SUN_Y = -3.4, SUN_R = 2.8, GEO_SEG = mobile ? [48, 32] : [72, 48], D2R = PI / 180, UP = new THREE.Vector3(0, 1, 0);
    const sphereGeo = new THREE.SphereGeometry(1, GEO_SEG[0], GEO_SEG[1]), sphereMid = new THREE.SphereGeometry(1, 36, 24), sphereLo = new THREE.SphereGeometry(1, 18, 12), crystalGeo = new THREE.IcosahedronGeometry(1, 3);
    const steelLine = k => new THREE.LineBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const ellipse = (n, f) => { const p = []; for (let i = 0; i < n; i++) { const a = f(i / n * PI * 2), b = f((i + 1) / n * PI * 2); p.push(a[0], a[1], a[2], b[0], b[1], b[2]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };
    /* gas giant ring: thin, tan and cream bands from noise, one clear gap, the planet's shadow across it */
    const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: Object.assign({}, SU, { uIn: { value: 1 }, uOut: { value: 2 }, uPr: { value: 1 }, uC1: { value: new THREE.Color(0x6A5A46) }, uC2: { value: new THREE.Color(0xD8C8AC) } }),
      vertexShader: `varying vec3 vL, vW, vCen, vNr; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        vCen = (modelMatrix * vec4(0., 0., 0., 1.)).xyz; vNr = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uIn, uOut, uPr, uFogN, uFogF, uRingMix; uniform vec3 uC1, uC2, uKey, uSun; uniform sampler2D uRingT, uRingP; varying vec3 vL, vW, vCen, vNr;
        void main(){ float r = (length(vL.xy) - uIn) / (uOut - uIn);
          vec2 rp = texture2D(uRingP, vec2(r, .5)).rg; float n = rp.g, dens = rp.r;   /* the band profile, baked once */
          vec3 rc = mix(uC1, uC2, n * n); vec4 rt = texture2D(uRingT, vec2(clamp(r, 0., 1.), .5));
          dens = mix(dens, rt.a * 1.6, uRingMix); rc = mix(rc, rt.rgb * 1.15, uRingMix);
          vec3 S = normalize(uSun - vCen), L = normalize(uKey + S * .55), toC = vCen - vW; float tca = dot(toC, L), sh = 1.;
          if (tca > 0.) sh = smoothstep(uPr * uPr * .9, uPr * uPr * 1.06, dot(toC, toC) - tca * tca);
          vec3 col = rc * (.35 + .65 * abs(dot(vNr, L))) * (.2 + .8 * sh) * .75;
          float fog = 1. - smoothstep(uFogN, uFogF, length(vW - cameraPosition));
          gl_FragColor = vec4(col, dens * .45 * fog); ${OUT} }` });

    /* ---------- stations ---------- */
    const byId = {};
    const stations = data.stations.map((s, i) => {
      const big = s.slot < 0 ? 1.7 : 1, grp = new THREE.Group(), obj = new THREE.Group();
      grp.add(obj); scene.add(grp);
      /* the miniature itself is built lazily (buildMini): near stops first, the rest in idle time */
      const st = { id: s.id, slot: s.slot, big, a: 0, pos: new THREE.Vector3(), grp, obj, tick: null, built: false, hs: 0, seen: false, top: s.slot < 0 ? 3.8 : 2.4, ph: i * 1.7, el: labels[s.id], w: null, rad: 3,
        lc: new THREE.Color(-1, -1, -1), lk: -1 };
      obj.visible = false;
      byId[s.id] = st; return st;
    });
    const NS = stations.length;
    const core = byId.how || stations[0];
    const buildMini = s => { if (s.built) return; s.built = true; s.tick = ((PF.worldObj && PF.worldObj[s.id]) || OBJ[s.id] || OBJ.hire)(s.obj, T); };

    /* ---------- the route: fourteen separate places scattered through deep space, joined only by the order you visit them.
       Varied gaps (20 to 28), varied heights; no two worlds share a close-up. ---------- */
    const ROUTE = [[-46, 2, 26], [-30, -7, 34], [-14, 6, 22], [-30, 12, 4], [-44, 0, -14], [-24, -9, -26], [-4, 4, -12], [8, -6, 8], [22, 8, 26], [40, 13, 14], [30, 0, -6], [14, -10, -26], [34, 4, -34], [50, 10, -18]];
    /* per stop: camera elevation (degrees; negative = from below) and roll */
    const EL = [17, 9, 6, 11, 7, 6, 10, 5, 8, 12, 7, 9, 7, 8], ROLL = [0, 2.5, -3, 2, -2.5, 3.5, -2, 3, -3.5, 2, -3, 2.5, -2, 0];
    stations.forEach((s, i) => { const q = ROUTE[i] || [-46 + i * 7, (i % 3) * 6 - 6, -40 - i * 4]; s.pos.set(q[0], q[1], q[2]); s.grp.position.copy(s.pos);
      const W0 = WORLD[s.id] || WORLD.hire; s.rad = s === core ? 6.5 : W0.r * (W0.ring ? 2.15 : W0.moons || W0.twin ? 2.4 : 1.2) + 1.2; });
    /* each stop's approach direction: search the compass for the side where no other world crowds the frame, preferring a view across the route,
       and alternating sides so consecutive arrivals do not repeat the same framing */
    { let prevSide = 0;
      stations.forEach((s, i) => {
        const a = stations[Math.max(0, i - 1)].pos, b = stations[Math.min(NS - 1, i + 1)].pos;
        let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const el = EL[i % EL.length] * D2R, d0 = s.big > 1 ? 15.5 : 10.5, ty = .35;
        let best = 0, bs = 1e9, bside = 0;
        for (let k = 0; k < 72; k++) {
          const az = k / 72 * PI * 2, hx = sin(az), hz = cos(az), cx = s.pos.x + hx * cos(el) * d0, cy = s.pos.y + ty + sin(el) * d0, cz = s.pos.z + hz * cos(el) * d0;
          const ax = (s.pos.x - cx) / d0, ay = (s.pos.y + ty - cy) / d0, aw = (s.pos.z - cz) / d0;
          let pen = 0;
          stations.forEach(o => { if (o === s) return; const vx = o.pos.x - cx, vy = o.pos.y - .8 - cy, vz = o.pos.z - cz, dist = Math.hypot(vx, vy, vz), c = (vx * ax + vy * ay + vz * aw) / dist;
            if (c <= 0) return; const th = Math.acos(Math.min(1, c)), rho = o.rad / dist, w = clamp((.72 + rho - th) / .5, 0, 1);
            pen += (rho / .1) * w * w * 1.4; });
          const side = hx * -tz + hz * tx, sg = side > 0 ? 1 : -1;
          pen += .3 * (1 - Math.abs(side)) + (sg === prevSide ? .18 : 0) + .15 * Math.max(0, hx * tx + hz * tz);
          if (pen < bs) { bs = pen; best = az; bside = sg; }
        }
        s.a = best; prevSide = bside;
      });
    }

    /* build each planet: pg (origin at the planet's top) > body (planet centre) > tilt > spin > surface */
    const worlds = [];
    stations.forEach((s, si) => {
      if (s === core) return;
      const W0 = WORLD[s.id] || WORLD.hire, w = { s, d: W0, r: W0.r, pg: new THREE.Group(), body: new THREE.Group(), tilt: new THREE.Group(), spinG: new THREE.Group(), mats: [], moons: [], pulses: [], air: new THREE.Color(W0.air || 0) };
      /* hero scale: near its own stop the planet grows (from its top, so the deck stays put) until it fills the lower frame like a matte painting */
      w.HK = clamp((W0.hr || 5) / W0.r, 1, 3); w.hk = 1; w.heroK = 0; w.si = si;
      s.grp.add(w.pg); w.pg.add(w.body); w.body.add(w.tilt); w.tilt.add(w.spinG); w.pg.position.y = TOPY; w.body.position.y = -w.r;
      w.tilt.rotation.set(W0.tx || 0, s.a, W0.tilt);
      let spot = null;
      if (W0.k === 'storm') { spot = new THREE.Vector3(.25, .42, 1).normalize(); }   /* the storm faces the camera's resting view */
      const m = planetMat(W0.k, W0.c, W0.b, si * .37 + .5, spot, si, BIG); w.mats.push(m);
      w.mesh = new THREE.Mesh(W0.k === 'crystal' ? crystalGeo : sphereGeo, m); w.mesh.scale.setScalar(w.r); w.spinG.add(w.mesh);
      if (W0.stretch) w.mesh.scale.set(w.r, w.r * .94, w.r * W0.stretch);
      if (W0.ring) {
        const rg = new THREE.Mesh(new THREE.RingGeometry(w.r * 1.32, w.r * 1.82, 160, 1), ringMat); rg.rotation.x = -PI / 2 + .42; w.tilt.add(rg);
        ringMat.uniforms.uIn.value = w.r * 1.32; ringMat.uniforms.uOut.value = w.r * 1.82; w.ringMesh = rg;
      }
      if (W0.band) {   /* a machined collar round the equator */
        const tb = add(w.spinG, new THREE.TorusGeometry(w.r * 1.035, .028, 6, 128), metal(0x3A4152, .8, .25), 0, 0, 0); tb.rotation.x = PI / 2;
        const tb2 = add(w.spinG, new THREE.TorusGeometry(w.r * 1.1, .012, 4, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(LIVE).multiplyScalar(.35) }), 0, 0, 0); tb2.rotation.x = PI / 2;
      }
      /* asteroid belt (thin, flat) or a loose debris cloud (wide, thick, bigger rocks): one instanced draw each, turned as a whole */
      if (W0.belt || W0.debris) {
        const deb = !!W0.debris, NB = deb ? (mobile ? 50 : 90) : (mobile ? 140 : 260);
        const belt = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, metalness: .1, roughness: .85 }), NB);
        const c3 = new THREE.Color();
        for (let i = 0; i < NB; i++) { const a = Math.random() * PI * 2, rr = deb ? w.r * 2 + Math.random() * w.r * 1.6 : w.r * 1.45 + Math.pow(Math.random(), .8) * .4;
          const sc = deb ? .05 + Math.pow(Math.random(), 4) * .26 : .025 + Math.pow(Math.random(), 3) * .1;
          dum.position.set(cos(a) * rr, (Math.random() - .5) * (deb ? .9 : .12), sin(a) * rr); dum.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
          dum.scale.set(sc * (.7 + Math.random() * .6), sc * (.6 + Math.random() * .5), sc); dum.updateMatrix(); belt.setMatrixAt(i, dum.matrix);
          belt.setColorAt(i, c3.set([0x4A4642, 0x6E6A64, 0x8A847C, 0x34312E][i % 4])); }
        const bg = new THREE.Group(); bg.rotation.set(deb ? -.38 : .16, 0, deb ? .2 : 0); bg.add(belt); w.tilt.add(bg); w.belt = belt; w.bg = deb ? bg : null; w.beltSp = deb ? .02 : .045;
        if (!deb) bg.add(new THREE.LineSegments(ellipse(160, a => [cos(a) * w.r * 1.68, 0, sin(a) * w.r * 1.68]), steelLine(.12)));
      }
      if (W0.shards) {   /* crystal spires on the lower slopes */
        const NC = 30, sh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xC9D0DE, flatShading: true, metalness: .55, roughness: .14, emissive: 0x1A1D27 }), NC);
        const dir = new THREE.Vector3();
        let cy = 0, ca = 0;
        for (let i = 0; i < NC; i++) { if (i % 5 === 0) { cy = -.75 + Math.random() * 1.05; ca = Math.random() * PI * 2; }
          const y = clamp(cy + (Math.random() - .5) * .16, -.95, .3), a = ca + (Math.random() - .5) * .22, rr = Math.sqrt(1 - y * y); dir.set(cos(a) * rr, y, sin(a) * rr);
          dum.position.copy(dir).multiplyScalar(w.r * .96); dir.x += (Math.random() - .5) * .5; dir.z += (Math.random() - .5) * .5; dir.normalize();
          dum.quaternion.setFromUnitVectors(UP, dir); const L0 = (i % 5 === 0 ? .32 : .1) + Math.random() * .18; dum.scale.set(.035 + L0 * .12, L0, .035 + L0 * .12);
          dum.updateMatrix(); sh.setMatrixAt(i, dum.matrix); }
        dum.quaternion.identity(); w.spinG.add(sh);
      }
      if (W0.twin) {   /* binary: a grey rock twin on a slow elliptical orbit */
        const tm = planetMat('crater', W0.twin, .12, si * .91 + 2.2, null, si, BIG); w.mats.push(tm);
        w.twin = new THREE.Mesh(sphereGeo, tm); w.body.add(w.twin);
        const rx = sin(s.a + 1.2), rz = cos(s.a + 1.2);
        w.tw = [rx, rz]; w.body.add(new THREE.LineSegments(ellipse(120, a => [rx * cos(a) * 3 + rz * sin(a) * 2.55, sin(a) * .9, rz * cos(a) * 3 - rx * sin(a) * 2.55]), steelLine(.14)));
      }
      if (W0.moons) {   /* small cratered moons, each on its own inclined orbit */
        W0.moons.forEach((o, i) => { const mm = planetMat('crater', [0x2E2D2B, 0x6A6762, 0xC2BEB6], .14, i * 1.3 + si * .7 + 4.1, null, si, mobile ? null : [512, 256]); w.mats.push(mm);
          const me = new THREE.Mesh(sphereGeo, mm); me.scale.setScalar(o[3]); w.body.add(me); w.moons.push({ me, rad: o[0], inc: o[1], node: o[2], sp: o[4], ph: i * 1.9 + si });
          w.body.add(new THREE.LineSegments(ellipse(110, a => { const x = cos(a) * o[0], z0 = sin(a) * o[0], y = z0 * sin(o[1]), z = z0 * cos(o[1]);
            return [x * cos(o[2]) + z * sin(o[2]), y, -x * sin(o[2]) + z * cos(o[2])]; }), steelLine(.08))); });
      }
      if (W0.beacon) {   /* the destination calls out: ice-blue rings pulse outward from its equator */
        for (let i = 0; i < 2; i++) { const pm = addMat({ color: new THREE.Color(LIVE), opacity: 0 }), pr = new THREE.Mesh(new THREE.RingGeometry(.975, 1, 128), pm);
          pr.rotation.x = -PI / 2; w.tilt.add(pr); w.pulses.push(pr); }
      }
      s.w = w; worlds.push(w);
    });

    /* ---------- project themes: what each world is ABOUT, told at planet scale in hologram light, plus a big floating headline figure.
       A theme lives in a "view frame" vf under the planet body (origin = planet centre, units = body units, +z = towards the stop camera, +x = screen right),
       so it grows with the hero scale. It is only built and animated near its own stop. ---------- */
    const smoothK = (a, b, x) => smooth01((x - a) / (b - a));
    const HOLO_FONT = '"Hanken","Segoe UI",sans-serif';
    /* text on a canvas, drawn as additive light (no box); redrawn once the page font is ready */
    function holoSprite(cw, ch, draw) {
      const c = document.createElement('canvas'); c.width = cw; c.height = ch; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const paint = () => { const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, cw, ch); draw(x); tex.needsUpdate = true; };
      paint(); if (document.fonts) document.fonts.load('600 64px Hanken').then(() => document.fonts.ready).then(paint).catch(() => {});
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
      sp.renderOrder = 6; sp.frustumCulled = false; return sp; }
    const glowText = (x, txt, px, col, glow, blur, X, Y, ls) => { x.font = `600 ${px}px ${HOLO_FONT}`; x.textBaseline = 'alphabetic'; if (ls) x.letterSpacing = ls + 'px';
      x.shadowColor = glow; x.shadowBlur = blur; x.fillStyle = col; x.fillText(txt, X, Y); x.shadowBlur = 0; if (ls) x.letterSpacing = '0px'; };
    const wrapLines = (x, txt, px, maxW) => { x.font = `600 ${px}px ${HOLO_FONT}`; const out = []; let line = '';
      txt.split(' ').forEach(wd => { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > maxW && line) { out.push(line); line = wd; } else line = t; }); if (line) out.push(line); return out; };
    /* the headline: big figure, its caption, the project's short name small underneath */
    function headline(s, d) {
      const st = d.stat; if (!st) return null;
      const sp = holoSprite(1024, 512, x => {
        glowText(x, st[0], 230, '#C9E8FF', 'rgba(111,195,255,.9)', 34, 18, 225);
        const ls = wrapLines(x, st[1], 66, 700); ls.slice(0, 2).forEach((l, i) => glowText(x, l, 66, '#6FC3FF', 'rgba(111,195,255,.6)', 14, 22, 310 + i * 72));
        glowText(x, String(d.name || '').toUpperCase(), 40, 'rgba(232,236,244,.62)', 'rgba(0,0,0,0)', 0, 24, 310 + Math.min(2, ls.length) * 72 + 12, 6); });
      sp.center.set(0, .5); s.grp.add(sp); return sp; }
    const label = (txt) => holoSprite(512, 128, x => { x.textAlign = 'center'; glowText(x, txt, 78, '#C9E8FF', 'rgba(111,195,255,.95)', 22, 256, 92); });
    /* a point on the planet in the view frame: polar angle th from the top (deg), azimuth ph from the camera side (deg, + = screen right), radius k * r */
    const onSphere = (r, th, ph, k, out) => (out || new THREE.Vector3()).set(sin(th * D2R) * sin(ph * D2R), cos(th * D2R), sin(th * D2R) * cos(ph * D2R)).multiplyScalar(r * (k || 1));
    /* tangent frame at a sphere point: x along increasing azimuth, y along decreasing polar angle (up the slope), z = normal */
    const tqX = new THREE.Vector3(), tqY = new THREE.Vector3(), tqZ = new THREE.Vector3(), tqM = new THREE.Matrix4(), tqQ = new THREE.Quaternion();   /* scratch: no allocation per frame */
    const tangentQ = (n) => { const z = tqZ.copy(n).normalize(), x = tqX.crossVectors(UP, z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
      const y = tqY.crossVectors(z, x); return tqQ.setFromRotationMatrix(tqM.makeBasis(x, y, z)); };
    const holoU = () => ({ uT: { value: 0 }, uK: { value: 0 } });
    const THEME = {
      /* exam-hall CCTV: two camera satellites sweep scan cones across a grid of exam seats; one seat gets flagged; a ring locks on and it is checked */
      classroom(w, vf) {
        const r = w.r, ROWS = mobile ? 4 : 5, COLS = mobile ? 7 : 9, TH0 = 21, DTH = 3.6, DPH = 6.4, N = ROWS * COLS;
        const cells = [], aC = new Float32Array(N * 3), geo = new THREE.PlaneGeometry(1, 1);
        geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 3));
        const U = Object.assign(holoU(), { uF0: { value: new THREE.Vector3() }, uF1: { value: new THREE.Vector3() }, uFR: { value: r * .14 }, uFlag: { value: new THREE.Vector3() },
          uFlagK: { value: 0 }, uChk: { value: 0 }, uIce: { value: new THREE.Color(LIVE) }, uHi: { value: new THREE.Color(GOLD_HI) }, uDeep: { value: new THREE.Color(ICE_DEEP) }, uPearl: { value: new THREE.Color(PALE) } });
        const seats = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          vertexShader: `attribute vec3 aC; varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = aC; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
          fragmentShader: `uniform float uK, uT, uFR, uFlagK, uChk; uniform vec3 uF0, uF1, uFlag, uIce, uHi, uDeep, uPearl; varying vec2 vUv; varying vec3 vC;
            void main(){ vec2 q = abs(vUv - .5) * 2.; float e = max(q.x, q.y), edge = smoothstep(.72, .86, e) * (1. - smoothstep(.95, 1., e)), fill = 1. - smoothstep(.6, .7, e);
              float sc = max(1. - smoothstep(uFR * .55, uFR, distance(vC, uF0)), 1. - smoothstep(uFR * .55, uFR, distance(vC, uF1)));
              float fl = 1. - step(.02, distance(vC, uFlag)), pulse = .55 + .45 * sin(uT * 9.);
              vec3 col = uDeep * edge * .9 + uIce * (edge * 1.4 + fill * .22) * sc;
              col = mix(col, uHi * (edge * 2.6 + fill * 1.3 * pulse), fl * uFlagK * (1. - uChk));
              col = mix(col, uPearl * (edge * 2. + fill * .7), fl * uChk);
              gl_FragColor = vec4(col * uK, 1.); ${OUT} }` }), N);
        seats.frustumCulled = false; seats.renderOrder = 4;
        let i = 0; const P = new THREE.Vector3();
        for (let a = 0; a < ROWS; a++) for (let b = 0; b < COLS; b++, i++) { const th = TH0 + a * DTH, ph = (b - (COLS - 1) / 2) * DPH;
          onSphere(r, th, ph, 1.012, P); aC.set([P.x, P.y, P.z], i * 3); cells.push(P.clone());
          dum.position.copy(P); dum.quaternion.copy(tangentQ(P)); dum.scale.set(r * sin(th * D2R) * DPH * D2R * .78, r * DTH * D2R * .62, 1); dum.updateMatrix(); seats.setMatrixAt(i, dum.matrix); }
        dum.quaternion.identity(); vf.add(seats);
        /* two camera satellites, flanking the deck, each a hull, a lens and a panel wing (one instanced draw), and a scan cone each (one draw) */
        const SAT = [onSphere(r, 36, -34, 1.42), onSphere(r, 36, 34, 1.42)];
        const satM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, metalness: .45, roughness: .4, envMapIntensity: 1.2 }), 8);
        const PARTS = [[0, 0, 0, .2, .16, .34, 0xD9D6CE], [0, 0, .2, .12, .12, .08, 0x16181C], [0, 0, -.02, .8, .014, .18, 0x3A4152], [0, .1, -.08, .05, .06, .05, LIVE]], c3 = new THREE.Color();
        for (let k = 0; k < 8; k++) satM.setColorAt(k, c3.set(PARTS[k % 4][6]));
        satM.frustumCulled = false; vf.add(satM);
        const coneGeo = new THREE.CylinderGeometry(0, 1, 1, 28, 1, true); coneGeo.translate(0, -.5, 0); coneGeo.rotateX(-PI / 2);
        const cones = new THREE.InstancedMesh(coneGeo, new THREE.ShaderMaterial({ uniforms: Object.assign({ uIce: U.uIce }, holoU()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
          fragmentShader: `uniform float uK, uT; uniform vec3 uIce; varying vec2 vUv; void main(){ float b = 1. - vUv.y;
            float I = .05 + .16 * b + .35 * smoothstep(.85, 1., fract(b * 3. - uT * 1.4)) * b; gl_FragColor = vec4(uIce * I * uK, 1.); ${OUT} }` }), 2);
        cones.frustumCulled = false; cones.renderOrder = 4; vf.add(cones);
        /* the lock: a ring that closes on the flagged seat, and the two words */
        const lockM = addMat({ color: new THREE.Color(GOLD_HI), opacity: 0, side: THREE.DoubleSide }), lock = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), lockM); lock.renderOrder = 5; vf.add(lock);
        const lFlag = label('flag'), lChk = label('checked'); [lFlag, lChk].forEach(l => { l.center.set(.5, 0); l.scale.set(r * .24, r * .06, 1); vf.add(l); });
        const F = [new THREE.Vector3(), new THREE.Vector3()], mS = new THREE.Matrix4(), mP2 = new THREE.Matrix4(), qI = new THREE.Quaternion(), vO = new THREE.Vector3(), vZ = new THREE.Vector3();
        const PER = 10, gc = cells[Math.floor(N / 2)];
        return (t, fade) => {
          const cyc = Math.floor(t / PER), u = t - cyc * PER, fi = (cyc * 7 + 11) % N, fc = cells[fi];
          /* beat 1 (0..5.4 s): both footprints sweep the hall; beat 2 (5.4..6.6): they converge on one seat, which is flagged; beat 3 (6.6..): a second check locks on */
          const go = smoothK(5.0, 6.4, u);
          for (let k = 0; k < 2; k++) { const ph = (k ? 1 : -1) * 14 * cos(u * .75 + k * 2.1) + (k ? 8 : -8) * sin(u * .31), th = TH0 + 9 + 8 * sin(u * .9 + k * 1.7);
            onSphere(r, clamp(th, TH0 - 2, TH0 + (ROWS - 1) * DTH + 2), ph, 1.012, F[k]).lerp(fc, go); }
          U.uF0.value.copy(F[0]); U.uF1.value.copy(F[1]); U.uFlag.value.copy(fc); U.uFlagK.value = smoothK(5.9, 6.3, u) * (1 - smoothK(9.4, 9.9, u)); U.uChk.value = smoothK(7.4, 7.8, u) * (1 - smoothK(9.4, 9.9, u));
          U.uT.value = t; U.uK.value = fade; cones.material.uniforms.uT.value = t; cones.material.uniforms.uK.value = fade * (1 - .5 * U.uChk.value) * (FX_ON ? 1 : .6);   /* without bloom the additive cones need less */
          for (let k = 0; k < 2; k++) { const S0 = SAT[k]; vO.copy(S0); vO.y += .04 * r * sin(t * .8 + k * 2);
            dum.position.copy(vO); dum.scale.set(1, 1, 1); dum.lookAt(F[k]); dum.updateMatrix(); mS.copy(dum.matrix);
            for (let j = 0; j < 4; j++) { const q = PARTS[j]; mP2.compose(vZ.set(q[0] * r * .4, q[1] * r * .4, q[2] * r * .4), qI, vO.set(q[3] * r * .4, q[4] * r * .4, q[5] * r * .4)).premultiply(mS); satM.setMatrixAt(k * 4 + j, mP2); }
            const L0 = S0.distanceTo(F[k]); dum.scale.set(U.uFR.value * .8, U.uFR.value * .8, L0); dum.position.copy(SAT[k]); dum.position.y += .04 * r * sin(t * .8 + k * 2); dum.lookAt(F[k]); dum.updateMatrix(); cones.setMatrixAt(k, dum.matrix); }
          satM.instanceMatrix.needsUpdate = true; cones.instanceMatrix.needsUpdate = true;
          const lk = smoothK(6.4, 7.6, u) * (1 - smoothK(9.4, 9.9, u));
          lock.position.copy(fc); lock.quaternion.copy(tangentQ(fc)); lock.scale.setScalar(r * lerp(.42, .075, smoothK(6.4, 7.5, u))); lockM.opacity = lk * fade * .9; lockM.color.set(U.uChk.value > .5 ? PALE : GOLD_HI);
          const up = vO.copy(fc).normalize().multiplyScalar(r * .05).add(fc); up.y += r * .03;
          lFlag.position.copy(up); lChk.position.copy(up);
          lFlag.material.opacity = fade * U.uFlagK.value * (1 - smoothK(6.9, 7.3, u)); lChk.material.opacity = fade * U.uChk.value;
          void gc;
        };
      }
    };
    const themes = [];
    stations.forEach((s, si) => { const ds = data.stations[si] || {}, w = s.w;
      const th = { s, si, w, vf: null, tick: null, head: THEME[s.id] ? headline(s, ds) : null, fade: 0 };   /* sample: headline only where a theme is built */
      if (w && THEME[s.id]) { th.vf = new THREE.Group(); th.vf.rotation.y = s.a; w.body.add(th.vf); th.tick = THEME[s.id](w, th.vf); }
      if (th.head || th.tick) themes.push(th); });
    /* only the station near the camera's position along the route shows and animates its theme */
    function updateThemes(t, p, ov) {
      for (let i = 0; i < themes.length; i++) { const th = themes[i], x = Math.abs(p - (th.si + 1)), f = (1 - smoothK(.18, .62, x)) * (1 - ov);
        th.fade = f; const on = f > .01;
        if (th.vf) { th.vf.visible = on; if (on) th.tick(t, f); }
        if (th.head) { th.head.visible = on; if (on) { const s = th.s, a = s.a, sc = portrait ? 1.4 : 1.6;
          if (portrait) th.head.position.set(-cos(a) * 1.05, s.top + .55, sin(a) * 1.05); else th.head.position.set(cos(a) * 1.5, 1.95, -sin(a) * 1.5);
          th.head.scale.set(sc, sc / 2, 1); th.head.material.opacity = f; } } } }

    /* atmospheres: one instanced back-face shell per world (and the twin); colour per instance = the world's air, plus the station's accent when in focus */
    const NA = worlds.length + 1, atmRatio = new Float32Array(NA), atmGeo = new THREE.SphereGeometry(1, 48, 32);
    atmGeo.setAttribute('aRatio', new THREE.InstancedBufferAttribute(atmRatio, 1));
    const atm = new THREE.InstancedMesh(atmGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
      uniforms: SU,
      vertexShader: `attribute float aRatio; varying vec3 vN, vW, vC, vCen; varying float vR;
        void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.); vW = w.xyz; vCen = (m * vec4(0., 0., 0., 1.)).xyz;
          vN = normalize(vW - vCen); vC = instanceColor; vR = aRatio; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uKey, uSun; uniform float uFogN, uFogF; varying vec3 vN, vW, vC, vCen; varying float vR;
        void main(){ vec3 V = normalize(cameraPosition - vW); float a = clamp(-dot(vN, V) / sqrt(1. - vR * vR), 0., 1.);
          vec3 S = normalize(uSun - vCen), L = normalize(uKey + S * .55); float lit = .08 + .92 * smoothstep(-.25, .5, dot(vN, L));
          float fog = 1. - smoothstep(uFogN, uFogF, length(vW - cameraPosition));
          gl_FragColor = vec4(vC * a * a * a * lit * fog, 1.); ${OUT} }` }), NA);
    atm.frustumCulled = false; atm.renderOrder = 2; scene.add(atm);
    worlds.forEach((w, i) => { w.ai = i; atm.setColorAt(i, new THREE.Color(0)); atmRatio[i] = 1 / (w.d.halo || 1.1); });
    atm.setColorAt(NA - 1, new THREE.Color(0)); atmRatio[NA - 1] = 1 / 1.1;

    /* ---------- the star: a white-hot surface with granulation and limb darkening, a soft white corona ---------- */
    const starB = miscBake(`varying vec2 vUv; ${NOISE} ${DIR_UV}
      void main(){ vec3 r = dirOf(vUv); float g = fbm(r * 4.5), f2 = fbm3(r * 14.); vec3 v = vor(r * 26.); float gran = smoothstep(0., .3, v.y - v.x);
        float spots = smoothstep(.8, .86, fbm3(r * 3.5 + 11.)), I = (.6 + .4 * g) * (.88 + .12 * gran) * (.85 + .25 * f2) * (1. - .35 * spots);
        gl_FragColor = vec4(I / 1.3, gran, 0., 1.); }`, null, BIG[0], BIG[1], 1, THREE.RepeatWrapping);
    const starMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, SU, { uDeep: { value: new THREE.Color(STAR_DEEP) }, uMap: { value: null }, uMix: { value: 0 }, uB: { value: starB } }), vertexShader: VS_W, extensions: { derivatives: true },
      fragmentShader: `uniform float uTime, uMix; uniform vec3 uDeep, uGold, uGoldHi; uniform sampler2D uMap, uB; varying vec3 vP, vN, vW; ${EQ}
        vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
        void main(){ vec3 p = normalize(vP), r = rotY(p, uTime * .02); vec2 uv0 = eqUV(r), gx = eqW(dFdx(uv0)), gy = eqW(dFdy(uv0));
          vec2 b = TG(uB, uv0, gx, gy).rg; float I = b.r * 1.3, gran = b.g;
          float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.), limb = .4 + .6 * pow(mu, .45);
          if (uMix > 0.) { vec3 sm = TG(uMap, uv0, gx, gy).rgb; float sl = dot(sm, vec3(.2126, .7152, .0722));   /* the map's brightness only: the colour stays white-hot */
            I = mix(I, clamp(.22 + .8 * pow(sl, .6), 0., 1.1) * (.88 + .12 * gran), uMix); }
          float il = I * limb; vec3 col = mix(uDeep, uGold, smoothstep(.15, .55, il)); col = mix(col, uGoldHi, smoothstep(.5, .85, il));
          gl_FragColor = vec4(col * (.35 + 1.1 * il), 1.); ${OUT} }` });
    const star = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 32), starMat); scene.add(star);
    const CORONA = SUN_R * 3.2;
    const coronaB = miscBake(`uniform float uK; varying vec2 vUv; ${NOISE}
      void main(){ vec2 uv = vUv * 2. - 1.; float r = length(uv) * uK; vec2 dir = uv / max(length(uv), 1e-4); float o = max(r - 1., 0.);
        float rays = vn(vec3(dir * 3.2, o * 1.4)) * vn(vec3(dir * 7.5 + 3., o * .7));
        float I = exp(-o * 2.4) * .55 + pow(rays, 1.6) * exp(-o * 1.05) * .9;
        I *= smoothstep(uK, uK * .55, r) * smoothstep(.85, 1., r); gl_FragColor = vec4(I / 1.6, 0., 0., 1.); }`, { uK: { value: CORONA / SUN_R } }, 512, 512, 1);
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(CORONA * 2, CORONA * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: Object.assign({}, SU, { uK: { value: CORONA / SUN_R }, uB: { value: coronaB } }),
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime, uK; uniform vec3 uGold, uGoldHi; uniform sampler2D uB; varying vec2 vUv;
        void main(){ vec2 uv = vUv * 2. - 1.; float a = uTime * .015, c = cos(a), s = sin(a), r = length(uv) * uK, o = max(r - 1., 0.);   /* the baked rays turn slowly */
          float I = texture2D(uB, mat2(c, s, -s, c) * uv * .5 + .5).r * 1.6;
          gl_FragColor = vec4(mix(uGold, uGoldHi, exp(-o * 3.)) * I * .2, 1.); ${OUT} }` }));
    corona.renderOrder = 1; scene.add(corona);

    /* ---------- surface maps (Solar System Scope, CC BY 4.0): each world takes one map as albedo, graded so the set reads as many alien worlds, not our own system.
       The procedural surface shows first; a map fades in over 0.6 s when it arrives, and a failed or blocked load just keeps the procedural look.
       id: [map, hue (rad), saturation, contrast, tint, keep recipe structure (uOver), extras] ---------- */
    const TEXDIR = 'vendor/textures/';
    const MAPS = {
      classroom: ['jupiter', -2.1, .42, 1.05, [1.05, 1, 1.12], .45],                               /* violet-grey storm giant */
      callai: ['neptune', -.75, .75, 1.1, [.55, .8, .78], 0, { cloud: 'earth_clouds', ck: .85, csp: .004, pl: .9, pc: 0 }],   /* teal ocean, real weather */
      voicekb: ['ceres_fictional', .3, 1.25, 1.1, [1.05, 1, .88], .25, { pc: .55 }],                /* pale olive-sand twin */
      eyeside: ['eris_fictional', 0, .6, 1.15, [.95, 1.02, 1.1], .5],                              /* blue-white ice */
      finrag: ['saturn', -.12, .85, 1.12, [1, .98, .95], 0, { ring: 'saturn_ring', vc: .4 }],             /* ringed giant */
      focusguard: ['moon', 0, 0, 1.2, [.55, .6, .7], 1],                                           /* graphite machined world */
      vektor: ['mars', .32, .5, .95, [1.3, 1.16, .92], .6],                                     /* ochre twin-sun desert */
      jobhunter: ['makemake_fictional', 1.55, .6, 1.15, [.42, .5, .4], .3, { pc: .6 }],           /* moss-green forest moon */
      renewal: ['venus_atmosphere', -.08, 1.05, 1.3, [1, .84, .6], 0],                            /* amber cloud world */
      camview: ['mercury', 0, 1, 1.25, [1.05, .6, .42], 0],                                        /* rust-red cratered world */
      cardcheck: ['haumea_fictional', 0, .2, 1.1, [.6, .7, .86], .8],                             /* blue-grey crystal */
      decks: ['venus_surface', 0, .25, 1.4, [.17, .14, .13], .7],                                   /* basalt crust over lava */
      hire: ['earth_daymap', -.5, .8, 1.05, [1, 1, 1], 0, { night: 'earth_nightmap', water: 1, pc: .85 }]   /* the destination, lights on its night side */
    };
    const texLoader = new THREE.TextureLoader();
    const tainted = img => { if (location.protocol !== 'file:') return false;   /* a file:// image WebGL may refuse: test it on a 1 px canvas first */
      try { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); return false; } catch (e) { return true; } };
    const loadTex = (name, ext) => new Promise(res => {
      texLoader.load(TEXDIR + name + (ext || '.jpg'), tx => {
        if (tainted(tx.image)) { tx.dispose(); return res(null); }
        tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = maxAniso; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
        tx.wrapS = ext ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; tx.needsUpdate = true; res(tx);
      }, undefined, () => res(null));
    });
    const fadeIn = (u, to) => { const t0 = performance.now(); const step = () => { const k = clamp((performance.now() - t0) / 600, 0, 1); u.value = to * k * k * (3 - 2 * k); if (k < 1) requestAnimationFrame(step); }; step(); };
    const mapJob = id => {
      if (id === core.id) return loadTex('sun').then(tx => { if (tx) { starMat.uniforms.uMap.value = tx; fadeIn(starMat.uniforms.uMix, 1); } });
      const w = byId[id] && byId[id].w, M = MAPS[id]; if (!w || !M) return Promise.resolve();
      const u = w.mats[0].uniforms, x = M[6] || {};
      u.uHue.value = M[1]; u.uSat.value = M[2]; u.uCon.value = M[3]; u.uTint.value.set(M[4][0], M[4][1], M[4][2]); u.uOver.value = M[5];
      u.uVC.value = x.vc || .5; u.uPC.value = x.pc || 0; u.uPL.value = x.pl || 0; u.uWater.value = x.water || 0; u.uCloudSp.value = x.csp || 0;
      const jobs = [loadTex(M[0]).then(tx => { if (tx) { u.uMap.value = tx; useMap(w.mats[0]); fadeIn(u.uMix, 1);
        const jb = w.mats[0].userData.job; if (!M[5] && u.uX.value < .5 && !jb.done) { jb.hi = false; if (jb.h1) { jb.h1.dispose(); jb.h1 = null; } } } })];   /* the map carries the look: the small bake is enough */
      if (x.cloud) jobs.push(loadTex(x.cloud).then(tx => { if (tx) { u.uCloudT.value = tx; fadeIn(u.uCloudK, x.ck || 1); } }));
      if (x.night) jobs.push(loadTex(x.night).then(tx => { if (tx) { u.uNightT.value = tx; fadeIn(u.uNightK, 1); } }));
      if (x.ring) jobs.push(loadTex(x.ring, '.png').then(tx => { if (tx) { SU.uRingT.value = tx; fadeIn(SU.uRingMix, 1); } }));
      return Promise.all(jobs);
    };
    { const order = stations.map(s => s.id), first = order.slice(0, 5);   /* the first stops first, the rest once those have settled */
      const later = () => order.slice(5).reduce((pr, id) => pr.then(() => mapJob(id)), Promise.resolve());
      Promise.all(first.map(mapJob)).then(later, later); }
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(STAR_MID).multiplyScalar(FX_ON ? .05 : .14), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sunGlow.renderOrder = 1; scene.add(sunGlow);
    /* anamorphic flare: a thin horizontal streak through the star */
    const fcv = document.createElement('canvas'); fcv.width = 256; fcv.height = 16; { const c2 = fcv.getContext('2d'), gx = c2.createLinearGradient(0, 0, 256, 0);
      [[0, 0], [.3, .12], [.47, .7], [.5, 1], [.53, .7], [.7, .12], [1, 0]].forEach(([p, a]) => gx.addColorStop(p, `rgba(255,255,255,${a})`));
      c2.fillStyle = '#000'; c2.fillRect(0, 0, 256, 16); c2.fillStyle = gx; for (let y = 0; y < 16; y++) { c2.globalAlpha = Math.exp(-Math.pow((y - 7.5) / 2.2, 2)); c2.fillRect(0, y, 256, 1); } }
    const sunFlare = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fcv), color: new THREE.Color(0xC9E8FF).multiplyScalar(.5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sunFlare.renderOrder = 1; scene.add(sunFlare);
    const sunLight = new THREE.PointLight(0xF4F7FF, 26, 12, 2); scene.add(sunLight);

    /* ---------- outposts: deck, pylon, glowing rim band, deck outlines and three lights. Each piece is one draw call for all stations ---------- */
    const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
    const annulus = (r0, r1, inner, outer, n) => { const p = [], c = [], ix = [];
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
    /* on the overview the miniatures are a few pixels and are not drawn: each deck carries a small pearl beacon and a soft ice glow instead (two draws for all) */
    const beacons = inst(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: PALE, flatShading: true, metalness: .3, roughness: .35, emissive: new THREE.Color(LIVE).multiplyScalar(.25) }), NS, 0);
    const bgPos = new Float32Array(NS * 3), bgCol = new Float32Array(NS * 3), bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3)); bgGeo.setAttribute('color', new THREE.BufferAttribute(bgCol, 3));
    const beaconGlow = new THREE.Points(bgGeo, new THREE.PointsMaterial({ size: 7, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    beaconGlow.frustumCulled = false; beaconGlow.renderOrder = 3; scene.add(beaconGlow);
    function updateBeacons(ov, G, now) { const k = smooth01((ov - .5) / .4); beacons.visible = beaconGlow.visible = k > .01; if (!beacons.visible) return;
      for (let i = 0; i < NS; i++) { const s = stations[i], y = s.pos.y + (s.big > 1 ? 1.6 : 1.05) * G + .08 * G * sin(now * 1.1 + s.ph), sc = .42 * G * s.big * k;
        dum.position.set(s.pos.x, y, s.pos.z); dum.rotation.set(0, now * .5 + s.ph, 0); dum.scale.set(sc, sc * 1.4, sc); dum.updateMatrix(); beacons.setMatrixAt(i, dum.matrix);
        bgPos[i * 3] = s.pos.x; bgPos[i * 3 + 1] = y; bgPos[i * 3 + 2] = s.pos.z; edgeCol(s, col2); put(bgCol, i * 3, col2, .5 * k * (1 + s.hs)); }
      beacons.instanceMatrix.needsUpdate = true; bgGeo.attributes.position.needsUpdate = true; bgGeo.attributes.color.needsUpdate = true; }

    /* ---------- the route: a faint dashed ice-blue line between consecutive stops only (fading out near each world), with a few markers travelling along it ---------- */
    const RSEG = 40, NLEG = NS - 1, rtPts = new Float32Array(NLEG * (RSEG + 1) * 3);
    const knot = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
    /* centripetal Catmull-Rom between E[i+1] and E[i+2] (E is the list of points with one extrapolated point at each end) */
    function crAt(E, i, u, out) { const P0 = E[i], P1 = E[i + 1], P2 = E[i + 2], P3 = E[i + 3];
      const t1 = knot(P0, P1), t2 = t1 + knot(P1, P2), t3 = t2 + knot(P2, P3), t = t1 + (t2 - t1) * u;
      for (let c = 0; c < 3; c++) { const A1 = ((t1 - t) * P0[c] + t * P1[c]) / t1, A2 = ((t2 - t) * P1[c] + (t - t1) * P2[c]) / (t2 - t1), A3 = ((t3 - t) * P2[c] + (t - t2) * P3[c]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + t * A2) / t2, B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1); out[c] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1); } }
    const extend = P => [P[0].map((v, c) => 2 * v - P[1][c])].concat(P, [P[P.length - 1].map((v, c) => 2 * v - P[P.length - 2][c])]);
    const NRL = NLEG * RSEG, rlPos = new Float32Array(NRL * 6), rlCol = new Float32Array(NRL * 6), rlGeo = new THREE.BufferGeometry();
    rlGeo.setAttribute('position', new THREE.BufferAttribute(rlPos, 3)); rlGeo.setAttribute('color', new THREE.BufferAttribute(rlCol, 3));
    const routeLine = new THREE.LineSegments(rlGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    routeLine.frustumCulled = false; routeLine.renderOrder = 2; scene.add(routeLine);
    const NPU = NLEG * 2, puPos = new Float32Array(NPU * 3), puCol = new Float32Array(NPU * 3), puGeo = new THREE.BufferGeometry();
    puGeo.setAttribute('position', new THREE.BufferAttribute(puPos, 3)); puGeo.setAttribute('color', new THREE.BufferAttribute(puCol, 3));
    const pulsePts = new THREE.Points(puGeo, new THREE.PointsMaterial({ size: .5, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    pulsePts.frustumCulled = false; pulsePts.renderOrder = 3; scene.add(pulsePts);
    const legFade = (u, L) => { const m = clamp(7 / L, .05, .4); return smooth01(u / m) * smooth01((1 - u) / m); };
    function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
    const legLen = new Float32Array(NLEG);
    { const E = extend(stations.map(s => [s.pos.x, s.pos.y - .6, s.pos.z])), o3 = [0, 0, 0]; let o = 0;
      for (let i = 0; i < NLEG; i++) { legLen[i] = stations[i].pos.distanceTo(stations[i + 1].pos);
        for (let j = 0; j <= RSEG; j++) { crAt(E, i, j / RSEG, o3); rtPts.set(o3, (i * (RSEG + 1) + j) * 3); } }
      for (let i = 0; i < NLEG; i++) for (let j = 0; j < RSEG; j++) { const a = (i * (RSEG + 1) + j) * 3, f = (j % 2 ? .25 : 1) * .2;
        for (let e = 0; e < 2; e++) { const q = a + e * 3, k = legFade((j + e) / RSEG, legLen[i]) * f;
          rlPos[o] = rtPts[q]; rlPos[o + 1] = rtPts[q + 1]; rlPos[o + 2] = rtPts[q + 2]; rlCol[o] = cLive.r * k; rlCol[o + 1] = cLive.g * k; rlCol[o + 2] = cLive.b * k; o += 3; } } }

    /* ---------- deep space ---------- */
    /* the faint milky band and two dust clouds lie across the home view; their basis is fixed from that view direction */
    const vHome = new THREE.Vector3(-sin(.2) * cos(30 * D2R), -sin(30 * D2R), -cos(.2) * cos(30 * D2R)).normalize();
    const sRight = new THREE.Vector3().crossVectors(vHome, UP).normalize(), sUp = new THREE.Vector3().crossVectors(sRight, vHome).normalize();
    const bandDir = sRight.clone().multiplyScalar(cos(.5)).addScaledVector(sUp, sin(.5)), bandN = new THREE.Vector3().crossVectors(vHome, bandDir).normalize();
    const neb1 = vHome.clone().addScaledVector(sRight, .6).addScaledVector(sUp, .35).normalize(), neb2 = vHome.clone().addScaledVector(sRight, -.75).addScaledVector(sUp, -.2).normalize();
    const neb3 = vHome.clone().negate().addScaledVector(sUp, .4).normalize();
    const skyB = miscBake(`uniform vec3 uN, uA, uB, uC, uDust, uPearl, uCool; varying vec2 vUv; ${NOISE} ${DIR_UV}
      void main(){ vec3 d = dirOf(vUv); float b = dot(d, uN), band = exp(-b * b / .02);
        float neb = pow(max(dot(d, uA), 0.), 12.) * .8 + pow(max(dot(d, uB), 0.), 16.) * .6 + pow(max(dot(d, uC), 0.), 10.) * .6;
        if (band + neb < .01) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
        vec3 q = d * 3.; float n = fbm(q * 1.5), dust = fbm3(q * 4. + 7.), lanes = smoothstep(.42, .7, fbm3(q * 3. + 3.));
        float I = band * (.3 + .9 * n) * (1. - .8 * lanes) + neb * smoothstep(.35, .85, n * (.6 + dust));
        vec3 col = mix(mix(uDust, uPearl, n), uCool, .35 * smoothstep(.5, .8, dust));
        gl_FragColor = vec4(sqrt(clamp(col * I * .045 / .06, 0., 1.)), 1.); }`,   /* stored as sqrt(c / .06): eight bits are plenty for a faint sky that way */
      { uN: { value: bandN }, uA: { value: neb1 }, uB: { value: neb2 }, uC: { value: neb3 }, uDust: { value: new THREE.Color(0xB8AE9E) }, uPearl: { value: new THREE.Color(0xE6E9EE) }, uCool: { value: new THREE.Color(0x9AAFC8) } },
      1024, 512, 1, THREE.RepeatWrapping);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, extensions: { derivatives: true },
      uniforms: { uB: { value: skyB } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D uB; varying vec3 vD; ${EQ}
        void main(){ vec2 uv = eqUV(normalize(vD)); vec3 c = TG(uB, uv, eqW(dFdx(uv)), eqW(dFdy(uv))).rgb; gl_FragColor = vec4(c * c * .06, 1.); ${OUT} }` }));
    sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
    /* stars: mostly white, a few blue-white and a few pale warm, varied brightness; a third crowded into the band; a few twinkle */
    const NSTAR = mobile ? 3200 : 7000, stPos = new Float32Array(NSTAR * 3), stCol = new Float32Array(NSTAR * 3), stSz = new Float32Array(NSTAR), stPh = new Float32Array(NSTAR);
    { const b1 = bandDir, b2 = new THREE.Vector3().crossVectors(bandN, bandDir), d = new THREE.Vector3(), c3 = new THREE.Color(), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      for (let i = 0; i < NSTAR; i++) {
        if (Math.random() < .36) { const th = Math.random() * PI * 2, ph = gauss() * .16; d.copy(b1).multiplyScalar(cos(th) * cos(ph)).addScaledVector(b2, sin(th) * cos(ph)).addScaledVector(bandN, sin(ph)); }
        else { const z = Math.random() * 2 - 1, th = Math.random() * PI * 2, rr = Math.sqrt(1 - z * z); d.set(cos(th) * rr, z, sin(th) * rr); }
        const rad = 300 + Math.random() * 200;
        stPos.set([d.x * rad, d.y * rad, d.z * rad], i * 3);
        const tr = Math.random(), br = .07 + Math.pow(Math.random(), 2.6) * 1.15;
        c3.set(tr < .12 ? 0xCADBFF : tr < .2 ? 0xFFE8CF : tr < .23 ? 0xFFD9B0 : 0xF4F6FA).multiplyScalar(br); stCol.set([c3.r, c3.g, c3.b], i * 3);
        stSz[i] = 1.15 + Math.pow(Math.random(), 6) * 2.4; stPh[i] = Math.random();
      } }
    const stGeo = new THREE.BufferGeometry(); stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3)); stGeo.setAttribute('aC', new THREE.BufferAttribute(stCol, 3));
    stGeo.setAttribute('aS', new THREE.BufferAttribute(stSz, 1)); stGeo.setAttribute('aPh', new THREE.BufferAttribute(stPh, 1));
    const starU = { uT: { value: 0 }, uPR: { value: 1 }, uDim: { value: 1 } };
    const starsPts = new THREE.Points(stGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: starU,
      vertexShader: `attribute vec3 aC; attribute float aS, aPh; uniform float uT, uPR, uDim; varying vec3 vC;
        void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          float tw = aPh > .82 ? .62 + .38 * sin(uT * (1.3 + aPh * 2.) + aPh * 40.) : 1.; vC = aC * tw * uDim; gl_PointSize = aS * uPR; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .3, d); gl_FragColor = vec4(vC * a * 1.7, 1.); ${OUT} }` }));   /* pin-sharp */
    starsPts.frustumCulled = false; starsPts.renderOrder = -1; scene.add(starsPts);
    /* drifting dust through the whole field (static: no per-frame work), grey and faintly warm; it gives parallax as the camera travels */
    { const NK = mobile ? 260 : 520, kPos = new Float32Array(NK * 3), kCol = new Float32Array(NK * 3), kGeo = new THREE.BufferGeometry(), c3 = new THREE.Color();
      for (let i = 0; i < NK; i++) { kPos.set([-75 + Math.random() * 150, -26 + Math.random() * 54, -60 + Math.random() * 115], i * 3);
        const b = .1 + Math.random() * .3; c3.set(i % 3 ? 0xC8CCD4 : 0xC9BCA8).multiplyScalar(b); kCol.set([c3.r, c3.g, c3.b], i * 3); }
      kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3)); kGeo.setAttribute('color', new THREE.BufferAttribute(kCol, 3));
      const sp = new THREE.Points(kGeo, new THREE.PointsMaterial({ size: .16, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
      sp.frustumCulled = false; sp.renderOrder = 3; scene.add(sp); }
    /* hyperspace streaks: one draw call. Each streak is a head and a tail vertex sharing one base point; the vertex shader wraps the point into a box
       round the camera and pulls the tail back along the direction of travel. All the work is uniforms. */
    const NQ = reduce ? 0 : mobile ? 420 : 900, QB = 26;
    const qPos = new Float32Array(NQ * 6), qE = new Float32Array(NQ * 2), qB = new Float32Array(NQ * 2), qGeo = new THREE.BufferGeometry();
    for (let i = 0; i < NQ; i++) { const x = (Math.random() * 2 - 1) * QB, y = (Math.random() * 2 - 1) * QB, z = (Math.random() * 2 - 1) * QB, b = .35 + Math.random() * .65;
      qPos.set([x, y, z, x, y, z], i * 6); qE[i * 2 + 1] = 1; qB[i * 2] = qB[i * 2 + 1] = i % 7 === 0 ? -b : b; }
    qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3)); qGeo.setAttribute('aE', new THREE.BufferAttribute(qE, 1)); qGeo.setAttribute('aB', new THREE.BufferAttribute(qB, 1));
    const qU = { uCam: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, 0, -1) }, uLen: { value: 1 }, uK: { value: 0 }, uB: { value: QB }, uIce: { value: new THREE.Color(GOLD_HI) } };
    const streaks = new THREE.LineSegments(qGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: qU,
      vertexShader: `attribute float aE, aB; uniform vec3 uCam, uDir; uniform float uLen, uK, uB; varying vec3 vC;
        void main(){ vec3 rel = mod(position - uCam + uB, 2. * uB) - uB; float b = abs(aB), L = length(rel);
          float ahead = dot(rel, uDir), len = min(uLen * (.5 + b), max(ahead, 0.) * .7);   /* the tail never reaches past the camera */
          vec3 w = uCam + rel - uDir * len * aE;
          float fade = (1. - smoothstep(uB * .45, uB, L)) * smoothstep(3., 8., L) * smoothstep(0., 4., ahead);
          vC = mix(vec3(.93, .95, 1.), vec3(.79, .91, 1.), step(aB, 0.)) * uK * fade * b * (1. - aE * .92);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); ${OUT} }` }));
    streaks.frustumCulled = false; streaks.renderOrder = 3; streaks.visible = false; scene.add(streaks);
    /* ---------- cinema: glint stars, the jump tunnel, used-future hardware, an asteroid field, two suns, a giant and the home backdrop ---------- */
    /* a few bright stars carry a soft four-point glint, the horizontal arm longer (an anamorphic lens) */
    const NGL = mobile ? 16 : 34, glPos = new Float32Array(NGL * 3), glC = new Float32Array(NGL * 3), glS = new Float32Array(NGL);
    { const d = new THREE.Vector3(); for (let i = 0; i < NGL; i++) { const z = Math.random() * 2 - 1, th = Math.random() * PI * 2, rr = Math.sqrt(1 - z * z); d.set(cos(th) * rr, z, sin(th) * rr).multiplyScalar(420);
      glPos.set([d.x, d.y, d.z], i * 3); const b = .45 + Math.random() * .55, w = i % 5 === 0 ? [.82, .9, 1] : [1, .98, .95]; glC.set([w[0] * b, w[1] * b, w[2] * b], i * 3); glS[i] = 14 + Math.pow(Math.random(), 2) * 22; } }
    const glGeo = new THREE.BufferGeometry(); glGeo.setAttribute('position', new THREE.BufferAttribute(glPos, 3)); glGeo.setAttribute('aC', new THREE.BufferAttribute(glC, 3)); glGeo.setAttribute('aS', new THREE.BufferAttribute(glS, 1));
    const glints = new THREE.Points(glGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: starU,
      vertexShader: `attribute vec3 aC; attribute float aS; uniform float uPR, uDim; varying vec3 vC; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); vC = aC * uDim; gl_PointSize = aS * uPR; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float r2 = dot(q, q);
        float core = exp(-r2 * 70.) * 2.2 + exp(-r2 * 12.) * .18;
        float sx = exp(-abs(q.y) * 80.) * pow(max(1. - abs(q.x), 0.), 2.2), sy = exp(-abs(q.x) * 80.) * pow(max(1. - abs(q.y), 0.), 2.6) * .5;
        gl_FragColor = vec4(vC * (core + (sx + sy) * .75), 1.); ${OUT} }` }));
    glints.frustumCulled = false; glints.renderOrder = -1; scene.add(glints);

    /* the jump tunnel: an open tube round the camera, streaked white-blue, lit only for a moment at the peak of each jump */
    const tunU = { uK: { value: 0 }, uT: { value: 0 } };
    const tunGeo = new THREE.CylinderGeometry(3.2, 3.2, 110, mobile ? 32 : 48, 1, true); tunGeo.rotateX(-PI / 2); tunGeo.translate(0, 0, -58);
    const tunB = miscBake(`varying vec2 vUv; ${NOISE}
      float vnP(vec3 x, vec2 P){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);   /* value noise that wraps in x and y, so the texture tiles */
        #define HP(a, b, c) h31(vec3(mod(i.xy + vec2(a, b), P), i.z + c))
        return mix(mix(mix(HP(0., 0., 0.), HP(1., 0., 0.), f.x), mix(HP(0., 1., 0.), HP(1., 1., 0.), f.x), f.y), mix(mix(HP(0., 0., 1.), HP(1., 0., 1.), f.x), mix(HP(0., 1., 1.), HP(1., 1., 1.), f.x), f.y), f.z); }
      void main(){ gl_FragColor = vec4(pow(vnP(vec3(vUv.x * 140., vUv.y * 16., 0.), vec2(140., 16.)), 2.5), pow(vnP(vec3(vUv.x * 40. + 9., vUv.y * 16., 2.), vec2(40., 16.)), 1.5), 0., 1.); }`,
      null, 1024, 256, 1, THREE.RepeatWrapping, THREE.RepeatWrapping);
    tunU.uB = { value: tunB };
    const tunnel = new THREE.Mesh(tunGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, uniforms: tunU,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uK, uT; uniform sampler2D uB; varying vec2 vUv;
        void main(){ float a = texture2D(uB, vec2(vUv.x, (vUv.y * 3. - uT * 7.) / 16.)).r, b = texture2D(uB, vec2(vUv.x, (vUv.y * 1.5 - uT * 4.) / 16.)).g;
          float s = a * a * 1.6 + b * b * .35, along = smoothstep(0., .25, vUv.y) * smoothstep(1., .55, vUv.y);
          gl_FragColor = vec4(mix(vec3(.62, .82, 1.), vec3(.95, .97, 1.), s * .5) * s * along * uK * .36, 1.); ${OUT} }` }));
    tunnel.frustumCulled = false; tunnel.renderOrder = 3; tunnel.visible = false; scene.add(tunnel);

    /* where a prop sits: behind station si as seen from its own stop camera (so it shows in the approach and the stop), on the side that keeps clear of other worlds */
    const behind = (si, dists, rt, up) => { const s = stations[si], bh = new THREE.Vector3(sin(s.a), 0, cos(s.a)), rg = new THREE.Vector3(cos(s.a), 0, -sin(s.a));
      let best = null, bs = -1e9;
      [1, -1].forEach(sg => dists.forEach(dd => { const c = s.pos.clone().addScaledVector(bh, -dd).addScaledVector(rg, rt * sg); c.y += up;
        let m = 1e9; stations.forEach(o => { if (o !== s) m = Math.min(m, c.distanceTo(o.pos) - o.rad * 1.8); });
        if (m > bs + .5) { bs = m; best = { c, bh, rg: rg.clone().multiplyScalar(sg) }; } }));
      return best; };
    const OBS = [];

    /* used-future hardware: off-white and grey hulls, panel lines and tone shifts per panel, small dark detail, a few running lights. All boxes, one instanced draw */
    const panelize = (m, k) => { m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl, vNl;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 scI = vec3(1.);
        #ifdef USE_INSTANCING
          scI = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vPl = position * scI; vNl = abs(normal);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl, vNl;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 g = vPl * ${k.toFixed(2)}, f = abs(fract(g) - .5), id = floor(g); float ln = 0.;
          if (vNl.x < .5) ln = max(ln, smoothstep(.43, .49, f.x)); if (vNl.y < .5) ln = max(ln, smoothstep(.43, .49, f.y)); if (vNl.z < .5) ln = max(ln, smoothstep(.43, .49, f.z));
          float hh = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          diffuseColor.rgb *= (.8 + .2 * hh) * (1. - .5 * ln) * (hh > .93 ? .55 : 1.); }`); }; };
    const rigs = [], ONE = new THREE.Vector3(1, 1, 1), ltDefs = [];
    const rig = (O, Q) => { const r = { O, Q, parts: [], lts: [], spin: 0, move: null, start: 0, si: -1 }; rigs.push(r); return r; };
    const part = (r, x, y, z, sx, sy, sz, c, ry) => r.parts.push([x, y, z, sx, sy, sz, c, ry || 0]);
    const lamp = (r, x, y, z, c, k, size, blink) => { r.lts.push([x, y, z, ltDefs.length]); ltDefs.push([c, k, blink ? -size : size]); };
    const HULL = 0xD9D6CE, HULL2 = 0xB4B3AF, GREY = 0x8C9098, DARKD = 0x2A2D33, SOOT = 0x16181C;
    const basisQ = (X, Y) => { const x = X.clone().normalize(), z = new THREE.Vector3().crossVectors(x, Y).normalize(), y = new THREE.Vector3().crossVectors(z, x);
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
    const rnd = (a, b) => a + Math.random() * (b - a);
    /* 1. the long truss dock, behind stop 3 */
    if (stations[2]) { const b = behind(2, [30, 38], 11, 3.5), X = b.rg.clone().multiplyScalar(.85).addScaledVector(b.bh, .5), r = rig(b.c, basisQ(X, UP)), L = 20;
      [[.6, .6], [.6, -.6], [-.6, .6], [-.6, -.6]].forEach(q => part(r, 0, q[0], q[1], L, .12, .12, GREY));
      for (let i = 0; i <= 10; i++) { const x = -L / 2 + i * 2; part(r, x, 0, .6, .1, 1.3, .1, HULL2); part(r, x, 0, -.6, .1, 1.3, .1, HULL2); part(r, x, .6, 0, .1, .1, 1.3, HULL2); part(r, x, -.6, 0, .1, .1, 1.3, HULL2); }
      [-7.5, -4, -.5, 3, 6.5].forEach((x, i) => { part(r, x, -1.4, 0, 2.7, .95, 1.5, i % 2 ? HULL2 : HULL); part(r, x, -1.4, .76, 2.1, .16, .03, SOOT); part(r, x, -1.4, -.76, 2.1, .16, .03, SOOT); part(r, x + .6, -1.95, .2, .5, .16, .5, DARKD); });
      part(r, L / 2 + 1.5, 0, 0, 2.8, 2.3, 3.6, HULL); part(r, L / 2 + 1.5, 1.25, 0, 1.7, .3, 2.3, GREY); part(r, L / 2 + 2.92, .35, 0, .04, .22, 2.8, SOOT); part(r, L / 2 + 1.5, -1.3, 0, 1.2, .3, 1.2, DARKD);
      part(r, -L / 2 - .7, 0, 0, 1.2, 1.6, 1.6, GREY); part(r, -L / 2 - .7, 0, 0, .3, .4, 2.6, DARKD);
      part(r, -2, 1.05, 0, .12, 1.0, .12, GREY); part(r, -2, 1.6, 0, 7, .05, 2.6, 0x50545C); part(r, 4, 1.6, 0, 4, .05, 2.2, 0x50545C);
      [-6, 0, 6].forEach((x, i) => { part(r, x, 0, 1.9, .26, .26, 2.6, GREY); part(r, x, 0, 3.7, 2.4, .62, 1.05, i === 1 ? HULL2 : HULL); part(r, x + 1.05, .32, 3.7, .5, .26, .5, HULL); part(r, x - 1.3, 0, 3.7, .26, .5, .8, SOOT);
        lamp(r, x - 1.5, 0, 3.7, 0x6FC3FF, 1.6, .5); });
      for (let i = 0; i < (mobile ? 12 : 24); i++) part(r, rnd(-L / 2, L / 2), (i % 2 ? .67 : -.67), rnd(-.5, .5), rnd(.25, .7), .1, rnd(.15, .35), i % 3 ? DARKD : SOOT);
      [[-L / 2, .6, .6], [-L / 2, -.6, -.6], [L / 2 + 2.9, 1.2, 1.7], [L / 2 + 2.9, 1.2, -1.7]].forEach((q, i) => lamp(r, q[0], q[1], q[2], i < 2 ? 0xE8ECF4 : 0x6FC3FF, 1.4, .35, i % 2));
      for (let x = -8; x <= 8; x += 4) lamp(r, x, .7, .66, 0xE8ECF4, .9, .22, true);
      OBS.push([...b.c.clone().addScaledVector(X.normalize(), -L / 2 - 2).toArray(), ...b.c.clone().addScaledVector(X, L / 2 + 4).toArray(), 3.4]); }
    /* 2. the ring station, behind the last stop, turning slowly */
    let ringRig = null;
    if (stations[NS - 1]) { const b = behind(NS - 1, [32, 40], 12, 6), Y = b.bh.clone().multiplyScalar(.75).add(new THREE.Vector3(0, .55, 0)).addScaledVector(b.rg, .25), r = rig(b.c, basisQ(b.rg.clone().cross(Y).negate(), Y.normalize())), RR = 4.2, NSEG = mobile ? 24 : 32;
      for (let i = 0; i < NSEG; i++) { const th = i / NSEG * PI * 2, c = cos(th), s2 = -sin(th);
        part(r, c * RR, 0, s2 * RR, .55, .6, 2 * PI * RR / NSEG + .02, i % 4 === 0 ? GREY : i % 2 ? HULL2 : HULL, th);
        part(r, c * (RR + .29), 0, s2 * (RR + .29), .04, .16, 2 * PI * RR / NSEG * .7, SOOT, th);
        if (i % 3 === 0) part(r, c * (RR - .32), .22, s2 * (RR - .32), .14, .2, .5, DARKD, th); }
      for (let i = 0; i < 4; i++) { const th = i / 4 * PI * 2 + .3; part(r, cos(th) * RR / 2, 0, -sin(th) * RR / 2, RR - .7, .18, .18, GREY, th); }
      part(r, 0, 0, 0, 1.3, 1.7, 1.3, HULL); part(r, 0, 0, 0, 1.6, .3, 1.6, DARKD); part(r, 0, 1.6, 0, .3, 1.6, .3, GREY); part(r, 0, -1.3, 0, .8, .8, .8, HULL2);
      for (let i = 0; i < 6; i++) { const th = i / 6 * PI * 2; lamp(r, cos(th) * (RR + .32), .1, -sin(th) * (RR + .32), i % 2 ? 0xE8ECF4 : 0x6FC3FF, 1.2, .3, true); }
      lamp(r, 0, 2.45, 0, 0x6FC3FF, 1.8, .45, true);
      r.spin = .06; r.si = NS - 1; ringRig = r; OBS.push([...b.c.toArray(), ...b.c.toArray(), 5.4]); }
    /* 3. a slow convoy of boxy freighters crossing behind stop 7, engines glowing */
    if (stations[6]) { const b = behind(6, [26, 34], 0, 4), dirC = b.rg.clone(), NF = mobile ? 4 : 6, span = 54;
      for (let k = 0; k < NF; k++) { const r = rig(new THREE.Vector3(), basisQ(dirC, UP)); r.si = 6;
        part(r, 0, 0, 0, 2.6, .7, .95, k % 3 ? HULL : HULL2); part(r, -.15, -.56, 0, 1.9, .42, .85, GREY); part(r, -.2, .45, 0, 1.4, .22, .7, k % 2 ? HULL2 : GREY);
        part(r, 1.15, .55, 0, .5, .3, .5, HULL); part(r, -1.45, 0, 0, .3, .62, .75, SOOT); part(r, 0, .37, .49, 1.8, .06, .02, DARKD);
        lamp(r, -1.66, .16, .2, 0xC9E8FF, 2.4, .7); lamp(r, -1.66, -.16, -.2, 0xC9E8FF, 2.4, .7); lamp(r, 1.4, .3, 0, 0xE8ECF4, .9, .2, true);
        const yy = (k % 2) * .9 - .4, zz = (k % 3 - 1) * .9, ph = k * span / NF;
        r.move = (t, O) => { const x = ((t * .85 + ph) % span) - span / 2; O.copy(b.c).addScaledVector(dirC, x).addScaledVector(b.bh, zz); O.y += yy; }; }
      OBS.push([...b.c.clone().addScaledVector(dirC, -span / 2).toArray(), ...b.c.clone().addScaledVector(dirC, span / 2).toArray(), 2.2]); }
    const NHW = rigs.reduce((n, r) => (r.start = n) + r.parts.length, 0);
    const hwMat = new THREE.MeshStandardMaterial({ color: 0x8C8C8C, flatShading: true, metalness: .22, roughness: .6, envMapIntensity: .7, fog: false }); panelize(hwMat, 2.4);
    const hw = inst(new THREE.BoxGeometry(1, 1, 1), hwMat, Math.max(1, NHW));
    { const c3 = new THREE.Color(); rigs.forEach(r => r.parts.forEach((q, j) => hw.setColorAt(r.start + j, c3.set(q[6])))); if (!NHW) hw.visible = false; }
    /* running lights and engine glows: one point draw, sized in world units, with a soft horizontal flare */
    const ltMat = (fade) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPR: starU.uPR, uT: starU.uT, uScale: { value: 500 }, uFade: fade },
      vertexShader: `attribute vec3 aC; attribute float aS; uniform float uPR, uScale, uT, uFade; varying vec3 vC;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
          float bl = aS < 0. ? .12 + .88 * step(.62, fract(uT * .55 + position.x * .131 + position.z * .071)) : 1.;
          vC = aC * bl * uFade; gl_PointSize = clamp(abs(aS) * uScale / max(-mv.z, .1), 2., 96.) * uPR; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float r2 = dot(q, q);
        float I = exp(-r2 * 26.) * 1.5 + exp(-r2 * 6.) * ${FX_ON ? '.12' : '.34'} + exp(-abs(q.y) * 30.) * pow(max(1. - abs(q.x), 0.), 1.6) * .5;
        gl_FragColor = vec4(vC * I, 1.); ${OUT} }` });
    const NLT = Math.max(1, ltDefs.length), ltPos = new Float32Array(NLT * 3), ltC = new Float32Array(NLT * 3), ltS = new Float32Array(NLT), ltGeo = new THREE.BufferGeometry();
    { const c3 = new THREE.Color(); ltDefs.forEach((d, i) => { c3.set(d[0]).multiplyScalar(d[1]); ltC.set([c3.r, c3.g, c3.b], i * 3); ltS[i] = d[2]; }); }
    ltGeo.setAttribute('position', new THREE.BufferAttribute(ltPos, 3)); ltGeo.setAttribute('aC', new THREE.BufferAttribute(ltC, 3)); ltGeo.setAttribute('aS', new THREE.BufferAttribute(ltS, 1));
    const ltM = ltMat({ value: 1 }), lights = new THREE.Points(ltGeo, ltM); lights.frustumCulled = false; lights.renderOrder = 3; scene.add(lights);
    const mR = new THREE.Matrix4(), mP = new THREE.Matrix4(), qY = new THREE.Quaternion(), qT = new THREE.Quaternion(), vL = new THREE.Vector3(), vS = new THREE.Vector3();
    function writeRig(r, t) {
      if (r.move) r.move(t, r.O);
      qT.copy(r.Q); if (r.spin) qT.multiply(qY.setFromAxisAngle(UP, t * r.spin));
      mR.compose(r.O, qT, ONE);
      for (let j = 0; j < r.parts.length; j++) { const q = r.parts[j]; vL.set(q[0], q[1], q[2]); vS.set(q[3], q[4], q[5]); mP.compose(vL, qY.setFromAxisAngle(UP, q[7]), vS).premultiply(mR); hw.setMatrixAt(r.start + j, mP); }
      for (let j = 0; j < r.lts.length; j++) { const l = r.lts[j]; vL.set(l[0], l[1], l[2]).applyMatrix4(mR); ltPos[l[3] * 3] = vL.x; ltPos[l[3] * 3 + 1] = vL.y; ltPos[l[3] * 3 + 2] = vL.z; }
    }
    rigs.forEach(r => writeRig(r, 0));
    function updateHW(t, p, ov) { let ch = false;   /* moving rigs are rewritten only while they can be seen: from home, or within a few stops of their own */
      for (let i = 0; i < rigs.length; i++) { const r = rigs[i]; if ((r.move || r.spin) && (ov > .02 || r.si < 0 || Math.abs(p - (r.si + 1)) < 2.6)) { writeRig(r, t); ch = true; } }
      if (ch) { hw.instanceMatrix.needsUpdate = true; ltGeo.attributes.position.needsUpdate = true; }
      ltM.uniforms.uScale.value = H / (2 * Math.tan(camera.fov * D2R / 2)); }

    /* two suns, warm white and pale, low in the desert world's sky */
    const sunsFade = { value: 0 }, sunsM = ltMat(sunsFade), wDes = byId.vektor;
    const suns = new THREE.Points(new THREE.BufferGeometry(), sunsM); suns.frustumCulled = false; suns.renderOrder = 1;
    if (wDes) { const b = behind(stations.indexOf(wDes), [95], 0, 0), s0 = wDes.pos, P = [];
      const pt = (rt, up) => { const c = s0.clone().addScaledVector(b.bh, -95).addScaledVector(b.rg, -rt); c.y += up; P.push(c.x, c.y, c.z); };
      pt(7, 7.5); pt(11.5, 10.5);
      suns.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      suns.geometry.setAttribute('aC', new THREE.Float32BufferAttribute([2.6, 2.35, 1.95, 1.7, 1.85, 2.1], 3)); suns.geometry.setAttribute('aS', new THREE.Float32BufferAttribute([6.5, 4.6], 1));
      scene.add(suns); }

    /* a cloud-banded giant hanging in the sky of the forest moon, and the home backdrop: a huge planet limb under the whole field.
       Both carry their own (no) fog, so distance does not black them out, and fade with uFade */
    const bigGeo = new THREE.SphereGeometry(1, mobile ? 96 : 128, mobile ? 48 : 64);
    const ownFog = m => { m.uniforms.uFogN = { value: 1e6 }; m.uniforms.uFogF = { value: 2e6 }; return m; };
    let giant = null, wGiant = null;
    Object.keys(WORLD).forEach(id => { if (!WORLD[id].giant || !byId[id] || !byId[id].w) return; wGiant = byId[id].w;
      const b = behind(stations.indexOf(byId[id]), [120, 140], 40, 18), gm = ownFog(planetMat('gas', [0x3A2E24, 0x957A58, 0xDCC9A4], .03, 9.1, null, stations.indexOf(byId[id]), BIG));
      gm.uniforms.uRim.value.set(0xC8B494).multiplyScalar(.35);
      giant = new THREE.Mesh(bigGeo, gm); giant.position.copy(b.c); giant.scale.setScalar(30); giant.rotation.set(.35, 0, .28); giant.visible = false; scene.add(giant); });
    const backM = ownFog(planetMat('gas', [0x1C1F25, 0x59606B, 0xB4BAC3], .03, 7.7, null, -2, BIG)); backM.uniforms.uRim.value.set(0x9FB6D6).multiplyScalar(.5);
    const backdrop = new THREE.Mesh(bigGeo, backM); backdrop.rotation.set(.18, 0, -.12); backdrop.renderOrder = -1; scene.add(backdrop);
    /* placed from the home pose: its upper limb runs across the frame at screen height yl (0 top .. 1 bottom), angular radius al, nudged sideways by gm */
    function placeBackdrop(C, T, yl, al, gmv) { const f = T.clone().sub(C).normalize(), r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
      const Dc = C.distanceTo(T) * 1.9, be = al + Math.atan((yl * 2 - 1) * tn());
      const dir = f.clone().multiplyScalar(cos(be) * cos(gmv)).addScaledVector(r, cos(be) * sin(gmv)).addScaledVector(u, -sin(be));
      backdrop.position.copy(C).addScaledVector(dir, Dc); backdrop.scale.setScalar(Dc * sin(al));
      /* its own key: from behind and above, so only a crescent along the upper limb is lit and the rest is night */
      const Lb = f.clone().multiplyScalar(.9).addScaledVector(u, .38).addScaledVector(r, -.42).normalize();
      backM.uniforms.uKey = { value: Lb }; backM.uniforms.uSun = { value: backdrop.position.clone().addScaledVector(Lb, 1e5) }; }

    /* an asteroid field the camera threads on the approach to stop 11 (built once the camera path exists) */
    let rocksBuilt = false;
    function buildRocks() {
      rocksBuilt = true; const LEG = 10; if (NS < LEG + 1 || CE.length < LEG + 4) return;
      const smp = [], o3 = [0, 0, 0]; for (let j = 0; j <= 40; j++) { crAt(CE, LEG, j / 40, o3); smp.push(new THREE.Vector3().fromArray(o3)); }
      const dest = stations[LEG], wd = dest.w, pc = wd ? dest.pos.clone().setY(dest.pos.y + TOPY - wd.r * wd.HK) : dest.pos, pr = wd ? wd.r * wd.HK + 1.5 : 3;
      const camEnd = new THREE.Vector3().fromArray(CE[LEG + 2]), seg = new THREE.Line3(camEnd, dest.pos), cp = new THREE.Vector3();
      const NR = mobile ? 110 : 240, geo = new THREE.IcosahedronGeometry(1, 1), pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), h = Math.abs(sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1, k = .78 + .4 * h; pa.setXYZ(i, x * k, y * k * .85, z * k); }
      geo.computeVertexNormals();
      const rocks = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, metalness: .06, roughness: .92, envMapIntensity: .5 }), NR), c3 = new THREE.Color(), d = new THREE.Vector3(), q = new THREE.Vector3();
      let n = 0;
      for (let tries = 0; n < NR && tries < NR * 30; tries++) {
        const u = .18 + Math.random() * .7, P = smp[Math.round(u * 40)]; d.set(Math.random() - .5, (Math.random() - .5) * .7, Math.random() - .5).normalize();
        q.copy(P).addScaledVector(d, 2.6 + Math.pow(Math.random(), 1.4) * 11);
        let md = 1e9; smp.forEach(s => { md = Math.min(md, s.distanceTo(q)); }); if (md < 2.3) continue;
        if (q.distanceTo(pc) < pr || seg.closestPointToPoint(q, true, cp).distanceTo(q) < 3.2) continue;
        if (stations.some(s => s.pos.distanceTo(q) < 5)) continue;
        const sc = .12 + Math.pow(Math.random(), 3.2) * 1.05 * Math.min(1, md / 4);
        dum.position.copy(q); dum.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); dum.scale.set(sc * rnd(.8, 1.3), sc * rnd(.6, 1), sc); dum.updateMatrix(); rocks.setMatrixAt(n, dum.matrix);
        rocks.setColorAt(n, c3.set([0x5A534C, 0x6E675E, 0x4A4642, 0x7C746A][n % 4]).multiplyScalar(rnd(.8, 1.1))); n++; }
      rocks.count = n; rocks.frustumCulled = false; scene.add(rocks);
    }
    /* ---------- glow: scene -> HDR target -> bright parts at half and quarter size, blurred -> composite with ACES, sRGB, vignette ---------- */
    const fx = { on: FX_ON, forced: FX_ON };   /* bloom is off unless ?fx=on: its render targets are not even allocated */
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
           vec2 q = (vUv - .5) * vec2(asp, 1.) / max(asp, 1.); float v = smoothstep(1.0, .22, length(q));
           c = srgb(aces(c)) * mix(.6, 1., v * v);   /* a gentle film vignette */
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

    /* ---------- scale: on the home view and the map every world is drawn BOOST times larger so the scattered field reads; it eases to 1 as you leave.
       A pure function of p and the map, written to the instanced parts only when it changes. ---------- */
    let W = 2, H = 2, portrait = false, Gcur = -1;
    const groupPos = (data.groups || []).map(() => new THREE.Vector3());
    (data.groups || []).forEach((g, gi) => { let n = 0; const c = groupPos[gi];
      stations.forEach(s => { if (s === core || s.id === 'hire') return; let bi = 0, bd = 1e9;
        data.groups.forEach((h, hi) => { const dd = Math.abs(h.slot - s.slot); if (dd < bd) { bd = dd; bi = hi; } }); if (bi === gi) { c.add(s.pos); n++; } });
      if (n) c.multiplyScalar(1 / n); c.y += 22; });
    const setI = (m, i, x, y, z, ry, s, sy) => { dum.position.set(x, y, z); dum.rotation.set(0, ry, 0); dum.scale.set(s, sy || 1, s); dum.updateMatrix(); m.setMatrixAt(i, dum.matrix); };
    const circAt = (arr, o, cx, cz, r, y) => { for (let k = 0; k < CS; k++) { const a0 = k / CS * PI * 2, a1 = (k + 1) / CS * PI * 2;
      arr[o++] = cx + sin(a0) * r; arr[o++] = y; arr[o++] = cz + cos(a0) * r; arr[o++] = cx + sin(a1) * r; arr[o++] = y; arr[o++] = cz + cos(a1) * r; } return o; };
    function applyScale(G) {
      Gcur = G; let o = 0;
      stations.forEach((s, i) => { const p = s.pos, b = s.big * G;
        s.grp.scale.setScalar(G);
        setI(deck, i, p.x, p.y, p.z, 0, b, G); setI(rimBand, i, p.x, p.y + .302 * G, p.z, 0, b, G);
        if (s.w) setI(pylon, i, p.x, p.y + G * (.05 + TOPY - .15) / 2, p.z, 0, G, G * (.05 - TOPY + .15)); else setI(pylon, i, p.x, -500, p.z, 0, 0, .001);
        for (let j = 0; j < 3; j++) { const an = s.a + (j - 1) * .085 / s.big, r = 1.466 * b; setI(leds, i * 3 + j, p.x + sin(an) * r, p.y + .245 * G, p.z + cos(an) * r, an, G, G); }
        CIRC.forEach(h => { o = circAt(oPos, o, p.x, p.z, h[0] * b, p.y + h[1] * G); });
        if (s === core) { star.position.set(p.x, p.y + SUN_Y * G, p.z); star.scale.setScalar(G); corona.position.copy(star.position); corona.scale.setScalar(G);
          sunGlow.position.copy(star.position); sunGlow.scale.set(18 * G, 18 * G, 1); sunFlare.position.copy(star.position); sunFlare.scale.set(70 * G, 2.4 * G, 1); sunLight.position.copy(star.position); SU.uSun.value.copy(star.position); }
        const w = s.w; if (!w) return;
        atmSet(w, G);
      });
      [deck, pylon, rimBand, leds, atm].forEach(m => { m.instanceMatrix.needsUpdate = true; });
      atmGeo.attributes.aRatio.needsUpdate = true; oGeo.attributes.position.needsUpdate = true;
      if (byId.finrag && byId.finrag.w) ringMat.uniforms.uPr.value = byId.finrag.w.r * byId.finrag.w.hk * G;
    }
    function atmSet(w, G) { const s = w.s, p = s.pos, sh = 1 + ((w.d.halo || 1.1) - 1) / Math.sqrt(w.hk);   /* the air stays a thin rim as the world grows */
      atmRatio[w.ai] = 1 / sh; atmGeo.attributes.aRatio.needsUpdate = true; const st = w.d.stretch || 1, R0 = w.r * w.hk * G * sh;
      dum.position.set(p.x, p.y + (TOPY - w.r * w.hk) * G, p.z); dum.rotation.set(w.d.tx || 0, s.a, w.d.tilt); dum.scale.set(R0, R0 * (st > 1 ? .94 : 1), R0 * st); dum.updateMatrix(); atm.setMatrixAt(w.ai, dum.matrix); }
    /* hero amount of world w at position p: grows over the last part of the approach (mostly under the jump streaks), shrinks again after leaving; never at home or on the map */
    const heroOf = (w, p, ov) => { const x = p - (w.si + 1); let k = 0;
      if (x > -1 && x <= 0) k = smooth01((x + .62) / .32); else if (x > 0 && x < 1) k = 1 - smooth01((x - .3) / .3);
      return k * (1 - ov); };
    function setHero(p, ov, G) { let ch = false;
      for (let i = 0; i < worlds.length; i++) { const w = worlds[i], k = heroOf(w, p, ov), hk = 1 + (w.HK - 1) * k; w.heroK = k;
        if (Math.abs(hk - w.hk) < 1e-5) continue; w.hk = hk; ch = true; w.pg.scale.setScalar(hk); if (w.bg) w.bg.scale.setScalar(Math.max(.6, 1 / hk)); atmSet(w, G);
        if (w.ringMesh) ringMat.uniforms.uPr.value = w.r * hk * G; }
      if (ch) atm.instanceMatrix.needsUpdate = true; }

    /* ---------- camera ----------
       Stop 0 is the overview; stop i is station i. Every stop has its own camera position C and look-at point T (own azimuth, elevation and roll).
       Between stops the camera runs a centripetal Catmull-Rom spline through all the C, and the look-at runs a second one through all the T, eased
       so both arrive with zero speed (no kink at a stop, no cut). The look-at leads: the camera turns to the destination first, then glides in.
       Everything is a pure function of p (and the map), so reverse scroll replays exactly. */
    let CE = [], TE = [], RL = [], BK = [], MAPC = new THREE.Vector3(), MAPT = new THREE.Vector3(), hoverId = null, skip = 0, pick = null;
    const tn = () => Math.tan(FOV * D2R / 2);
    /* fit the whole field into a screen rectangle (fractions of width and height from the top-left) seen from yaw / el */
    function fitView(yaw, el, x0, x1, y0, y1, outC, outT) {
      const asp = W / H, t = tn(), dir = new THREE.Vector3(sin(yaw) * cos(el), sin(el), cos(yaw) * cos(el)), f = dir.clone().negate();
      const r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f), Tp = new THREE.Vector3(), C = new THREE.Vector3(), q = new THREE.Vector3();
      stations.forEach(s => Tp.add(s.pos)); Tp.multiplyScalar(1 / NS);
      const X0 = x0 * 2 - 1, X1 = x1 * 2 - 1, Y0 = 1 - y1 * 2, Y1 = 1 - y0 * 2;
      let d = 140;
      for (let it = 0; it < 16; it++) {
        C.copy(Tp).addScaledVector(dir, d); let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
        stations.forEach(s => { const pl = s.w ? s.w.r : 3.2, pts = [[0, (s.top + 1) * BOOST, 0], [0, -(.4 + 2 * pl) * BOOST, 0], [2.2 * BOOST, 0, 0], [-2.2 * BOOST, 0, 0]];
          pts.forEach(o => { q.copy(s.pos).addScaledVector(r, o[0]).y += o[1]; q.sub(C); const z = q.dot(f), nx = q.dot(r) / (z * t * asp), ny = q.dot(u) / (z * t);
            bx0 = Math.min(bx0, nx); bx1 = Math.max(bx1, nx); by0 = Math.min(by0, ny); by1 = Math.max(by1, ny); }); });
        const sc = Math.max((bx1 - bx0) / (X1 - X0), (by1 - by0) / (Y1 - Y0));
        Tp.addScaledVector(r, ((bx0 + bx1) / 2 - (X0 + X1) / 2) * d * t * asp).addScaledVector(u, ((by0 + by1) / 2 - (Y0 + Y1) / 2) * d * t);
        d *= Math.pow(sc, .85);
      }
      outT.copy(Tp); outC.copy(Tp).addScaledVector(dir, d);
    }
    function setPoses() {
      const asp = W / H, t = tn(), Cs = [], Ts = [], c = new THREE.Vector3(), tt = new THREE.Vector3();
      if (portrait) fitView(PI / 2 + .12, 52 * D2R, .06, .94, .32, .9, c, tt);   /* on a phone the headline sits at the top: the field goes below it */ else fitView(.2, 40 * D2R, .05, .95, .1, .54, c, tt);
      Cs.push(c.toArray()); Ts.push(tt.toArray()); RL = [0];
      if (portrait) placeBackdrop(c, tt, .93, 30 * D2R, .12); else placeBackdrop(c, tt, .66, 24 * D2R, .16);
      stations.forEach((s, i) => { const big = s.big > 1, pr = s.w ? s.w.r : 1.6, need = big ? 7.6 : Math.max(4.9, 2 * pr + 1.4);
        const d = Math.max(big ? 15.5 : 10.2 + (pr - 1.5) * 2.4, need / (2 * t * asp)), el = EL[i % EL.length] * D2R, ty = (big ? .2 : .35) - (portrait ? .35 + (s.w ? s.w.r * s.w.HK * .5 : 0) : 0);
        Ts.push([s.pos.x, s.pos.y + ty, s.pos.z]); Cs.push([s.pos.x + d * sin(s.a) * cos(el), s.pos.y + ty + d * sin(el), s.pos.z + d * cos(s.a) * cos(el)]);
        RL.push(ROLL[i % ROLL.length] * D2R); });
      CE = extend(Cs); TE = extend(Ts);
      /* bank into each turn: the sign of the turn between the incoming and outgoing directions of travel */
      BK = Cs.map((p, i) => { if (i === 0 || i >= Cs.length - 1) return 0; const a = Cs[i - 1], b = Cs[i + 1];
        const cr = (p[0] - a[0]) * (b[2] - p[2]) - (p[2] - a[2]) * (b[0] - p[0]); return -clamp(cr / 400, -1, 1) * .06; });
      if (portrait) fitView(PI / 2, 62 * D2R, .04, .96, .12, .88, MAPC, MAPT); else fitView(.1, 46 * D2R, .04, .96, .1, .9, MAPC, MAPT);
    }
    const e5 = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
    const pc = [0, 0, 0], pt = [0, 0, 0];
    /* the camera and look-at for position p; G is the current world scale (for clearance). Returns the roll. */
    function pathAt(p, G, oc, ot) {
      const ps = clamp(p, 0, NS), i = Math.min(NS - 1, Math.floor(ps)), f = ps - i, k = e5((f - .05) / .9), kl = e5((f - .03) / .74);
      crAt(CE, i, k, oc); crAt(TE, i, kl, ot);
      /* clearance: a soft push away from every world, identity outside 1.6x its keep-out radius, so the path never clips a planet and stays smooth */
      for (let j = 0; j < NS; j++) { const s = stations[j], w = s.w, kh = w ? w.heroK : 0;
        const Rm = G * (w ? lerp(s.rad * .9, Math.max(s.rad * .9, w.r * w.hk * 1.12 + .3), kh) : s.rad * .9);
        pushOff(oc, s.pos.x, s.pos.y + G * (w ? lerp(-w.r * .6, TOPY - w.r * w.hk, kh) : -1.2), s.pos.z, Rm); }
      /* the big props keep the camera out too (capsules, static, so the path stays a pure function of p) */
      for (let j = 0; j < OBS.length; j++) { const o = OBS[j], ux = o[3] - o[0], uy = o[4] - o[1], uz = o[5] - o[2], ll = ux * ux + uy * uy + uz * uz;
        const t = ll > 0 ? clamp(((oc[0] - o[0]) * ux + (oc[1] - o[1]) * uy + (oc[2] - o[2]) * uz) / ll, 0, 1) : 0;
        pushOff(oc, o[0] + ux * t, o[1] + uy * t, o[2] + uz * t, o[6]); }
      return lerp(RL[i], RL[i + 1], k) + (BK[i] + BK[i + 1]) * .8 * sin(PI * k);
    }
    function pushOff(oc, cx, cy, cz, Rm) { const a = Rm * 1.6, dx = oc[0] - cx, dy = oc[1] - cy, dz = oc[2] - cz, dd = Math.hypot(dx, dy, dz);
      if (dd < a && dd > 1e-4) { const g = dd + 1.25 * (a - dd) * (a - dd) / (2 * a), m = g / dd; oc[0] = cx + dx * m; oc[1] = cy + dy * m; oc[2] = cz + dz * m; } }
    const ovOf = () => Math.max(io(state.map), 1 - smooth01(clamp(state.p, 0, 1) / .75));
    const camT = new THREE.Vector3(), camC = new THREE.Vector3(), side = new THREE.Vector3();
    const camOut = { yaw: 0, d: 0, G: 1 };
    let lastP = 0, lastMs = 0, pSpeed = 0, warp = 0, tun = 0, fovNow = FOV;
    function placeCamera(now, ms) {
      const G = 1 + (BOOST - 1) * ovOf();
      if (Math.abs(G - Gcur) > 1e-4) applyScale(G);
      const p = clamp(state.p, 0, NS), m = io(state.map);
      setHero(p, ovOf(), G);
      let roll = pathAt(p, G, pc, pt);
      camC.fromArray(pc); camT.fromArray(pt);
      /* travel feel: in the middle of a leg the stars streak and the lens widens; it all settles before the stop */
      const dt = lastMs ? Math.min(.1, (ms - lastMs) / 1000) : 1 / 60; lastMs = ms;
      const sp = Math.abs(state.p - lastP) / Math.max(dt, 1e-3); lastP = state.p; pSpeed += (sp - pSpeed) * .2;
      const fr = Math.abs(p - Math.round(p));
      warp = reduce ? 0 : smooth01((fr - .2) / .18) * (.8 + .4 * clamp(pSpeed / 2, 0, 1)) * (1 - m);
      tun = reduce ? 0 : smooth01((fr - .38) / .08) * (1 - m);   /* the brief bright tunnel at the very middle of a jump; it snaps off as the destination arrives */
      if (m > .001) { camC.lerp(MAPC, m); camT.lerp(MAPT, m); roll *= 1 - m; }
      /* a slow breath so a still view is never frozen; tiny, and sideways only */
      const d = camC.distanceTo(camT);
      if (!reduce) { side.subVectors(camT, camC).cross(UP).normalize(); camC.addScaledVector(side, sin(now * .13) * d * (state.focus ? .012 : .02)); camC.y += sin(now * .1) * d * .006; }
      camera.position.copy(camC); camera.up.copy(UP); camera.lookAt(camT); if (roll) camera.rotateZ(roll);
      const fv = FOV + 9 * warp; if (Math.abs(fv - fovNow) > .01) { fovNow = fv; camera.fov = fv; camera.updateProjectionMatrix(); }
      /* the page can slide the picture sideways or up, so the station sits beside its info card instead of under it */
      { const ox = state.sx || 0, oy = state.sy || 0; if (ox || oy) { camera.setViewOffset(W, H, ox * W, oy * H, W, H); offOn = true; } else if (offOn) { camera.clearViewOffset(); offOn = false; } }
      camOut.yaw = Math.atan2(camC.x - camT.x, camC.z - camT.z); camOut.d = d; camOut.G = G; return camOut;
    }

    function resize() {
      W = Math.max(2, canvas.clientWidth); H = Math.max(2, canvas.clientHeight);
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
      portrait = W / H < .85; const B0 = portrait ? 2.3 : 1.55; if (B0 !== BOOST) { BOOST = B0; Gcur = -1; }
      setPoses(); sizeFx(); settled = false; if (!rocksBuilt) buildRocks();
    }
    let settled = false;
    new ResizeObserver(resize).observe(canvas);
    applyScale(BOOST); resize();

    let offOn = false;
    const project = (x, y, z, out) => { v.set(x, y, z).project(camera); out[0] = (v.x * .5 + .5) * W; out[1] = (-v.y * .5 + .5) * H; out[2] = v.z; return out; };
    const scr = [0, 0, 0], col = new THREE.Color();
    const put = (arr, o, c, k) => { arr[o] = c.r * k; arr[o + 1] = c.g * k; arr[o + 2] = c.b * k; };
    const aim = (l, yaw, el) => l.position.set(sin(yaw) * cos(el) * 10, sin(el) * 10, cos(yaw) * cos(el) * 10);
    /* station edge colour (hologram light on the decks): steel idle, pearl once visited, ice blue for the call to action and whatever is in focus or hovered */
    const edgeCol = (s, out) => out.copy(s.seen ? cDone : s.id === 'hire' ? cLive : cVio).lerp(cLive, s.hs);

    /* labels: projected anchors, then a few passes that push overlapping pills apart (cheap: 17 items) */
    const items = stations.filter(s => s.el).map(s => ({ el: s.el, s, g: -1, cy: 1, w: 0, h: 0, bx: 0, by: 0, tx: 0, ty: 0, ox: 0, oy: 0, vis: false, shown: null, lx: 0, ly: 0 }))
      .concat((data.groups || []).map((g, i) => ({ el: labels['g' + i], s: null, g: i, cy: .5, w: 0, h: 0, bx: 0, by: 0, tx: 0, ty: 0, ox: 0, oy: 0, vis: false, shown: null, lx: 0, ly: 0 })).filter(it => it.el));
    /* label sizes come from a ResizeObserver, never from a layout read inside the frame */
    { const byEl = new Map(items.map(it => [it.el, it]));
      const ro = window.ResizeObserver ? new ResizeObserver(es => es.forEach(e => { const it = byEl.get(e.target); if (!it) return; const b = e.borderBoxSize && (e.borderBoxSize[0] || e.borderBoxSize);
        if (b && b.inlineSize != null) { it.w = b.inlineSize; it.h = b.blockSize; } else { it.w = e.target.offsetWidth; it.h = e.target.offsetHeight; } })) : null;
      items.forEach(it => { if (ro) ro.observe(it.el); else { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; } }); }
    function keepIn(it) { if (!it.vis || !it.w) return; const x = it.bx + it.tx, y = it.by + it.ty, x0 = 8 + it.w / 2, x1 = W - 8 - it.w / 2, y0 = 8 + it.h * it.cy, y1 = H - 8 - it.h * (1 - it.cy);
      it.tx += clamp(x, x0, Math.max(x0, x1)) - x; it.ty += clamp(y, y0, Math.max(y0, y1)) - y; }
    function placeLabels(G) {
      const NI = items.length;
      for (let i = 0; i < NI; i++) { const it = items[i]; it.tx = 0; it.ty = 0;
        if (!it.w) { it.vis = false; continue; }   /* hidden by the page (no size): no work */
        if (it.s) project(it.s.pos.x, it.s.pos.y + it.s.top * G, it.s.pos.z, scr); else { const gp = groupPos[it.g]; project(gp.x, gp.y, gp.z, scr); }
        it.vis = scr[2] < 1; it.bx = scr[0]; it.by = scr[1];
        if (!it.s && it.vis) it.vis = it.bx - it.w / 2 > 6 && it.bx + it.w / 2 < W - 6 && it.by > 72 && it.by < H - 40; }
      for (let i = 0; i < NI; i++) keepIn(items[i]);
      for (let pass = 0; pass < 10; pass++) { if (pass) for (let i = 0; i < NI; i++) keepIn(items[i]); for (let i = 0; i < NI; i++) for (let j = i + 1; j < NI; j++) {
        const A = items[i], B = items[j]; if (!A.vis || !B.vis) continue;
        const ax = A.bx + A.tx - A.w / 2, ay = A.by + A.ty - A.h * A.cy, bx = B.bx + B.tx - B.w / 2, by = B.by + B.ty - B.h * B.cy;
        const ox = Math.min(ax + A.w, bx + B.w) - Math.max(ax, bx) + 8, oy = Math.min(ay + A.h, by + B.h) - Math.max(ay, by) + 5;
        if (ox <= 0 || oy <= 0) continue;
        const wa = A.s ? 1 : .35, wb = B.s ? 1 : .35, f = 1 / (wa + wb);
        if (oy <= ox * 1.6) { const s = (ay + A.h / 2 < by + B.h / 2 ? -1 : 1) * oy; A.ty += s * wa * f; B.ty -= s * wb * f; }
        else { const s = (ax + A.w / 2 < bx + B.w / 2 ? -1 : 1) * ox; A.tx += s * wa * f; B.tx -= s * wb * f; }
      } }
      for (let i = 0; i < NI; i++) keepIn(items[i]);
      /* whatever still collides after that: group captions give way first, then the later of two station labels */
      for (let i = 0; i < NI; i++) for (let j = 0; j < NI; j++) { const A = items[i], B = items[j]; if (i === j || !A.vis || !B.vis) continue;
        const ax = A.bx + A.tx - A.w / 2, ay = A.by + A.ty - A.h * A.cy, bx = B.bx + B.tx - B.w / 2, by = B.by + B.ty - B.h * B.cy;
        if (Math.min(ax + A.w, bx + B.w) - Math.max(ax, bx) > 2 && Math.min(ay + A.h, by + B.h) - Math.max(ay, by) > 2 && (B.s ? (!A.s ? false : j > i) : true)) B.vis = false; }
      const k = settled ? .22 : 1; settled = true;
      /* a transform is written only when the label moves by more than half a pixel, or shows / hides */
      for (let i = 0; i < NI; i++) { const it = items[i]; it.ox += (it.tx - it.ox) * k; it.oy += (it.ty - it.oy) * k;
        if (!it.vis) { if (it.shown !== false) { it.shown = false; it.el.style.transform = 'translate(-999px,-999px)'; } continue; }
        const x = it.bx + it.ox, y = it.by + it.oy;
        if (it.shown !== true || Math.abs(x - it.lx) > .5 || Math.abs(y - it.ly) > .5) { it.shown = true; it.lx = x; it.ly = y;
          it.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,${it.cy === 1 ? -100 : -50}%)`; } }
    }

    const col2 = new THREE.Color();
    const addC = (o, c, k) => { o.r += c.r * k; o.g += c.g * k; o.b += c.b * k; return o; };
    /* quality ladder: whenever 20 frames average over 19 ms, step the resolution down once, to 0.6x at most. It never steps back up, so it cannot thrash. ?ql=off holds it. */
    const QL = [1, .85, .72, .6].filter(v => v < PR0 - .01), ql = { step: 0, last: 0, warm: 0, n: 0, sum: 0, off: qs.get('ql') === 'off' };
    /* level of detail for the spheres: fewer segments and a plainer shader (no relief, no ring shadow) when a world is small on screen */
    const lods = [];
    worlds.forEach(w => { if (w.d.k !== 'crystal') lods.push({ m: w.mesh, k: 2, t: false }); if (w.twin) lods.push({ m: w.twin, k: 2, t: false }); w.moons.forEach(o => lods.push({ m: o.me, k: 2, t: false })); });
    const LODG = [sphereLo, sphereMid, sphereGeo];
    function updateLod() {
      const fpx = H / (2 * Math.tan(camera.fov * D2R / 2)), cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < lods.length; i++) { const L = lods[i], m = L.m, e = m.matrixWorld.elements;
        const rad = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
        const px = rad / Math.max(.1, Math.hypot(e[12] - cx, e[13] - cy, e[14] - cz)) * fpx;
        const k = L.k === 2 ? (px < 220 ? 1 : 2) : L.k === 1 ? (px > 260 ? 2 : px < 36 ? 0 : 1) : (px > 44 ? 1 : 0);
        if (k !== L.k) { L.k = k; m.geometry = LODG[k]; }
        const t = k === 0; if (t !== L.t) { L.t = t; const full = m.userData.full || (m.userData.full = m.material); m.material = t ? full.userData.tiny : full; } } }
    let paused = false;
    document.addEventListener('visibilitychange', () => { if (!document.hidden && paused) { paused = false; ql.last = 0; lastMs = 0; requestAnimationFrame(frame); } });
    function frame(ms) {
      if (document.hidden) { paused = true; return; }   /* a hidden tab costs nothing */
      requestAnimationFrame(frame);
      { const dt = ms - ql.last; ql.last = ms;
        if (!ql.off && !state.dim && ql.step < QL.length && dt > 0 && dt < 120 && ++ql.warm > 60) { ql.sum += dt; if (++ql.n >= 20) { const avg = ql.sum / ql.n; ql.n = 0; ql.sum = 0;
          if (avg > 19) { renderer.setPixelRatio(QL[ql.step++]); sizeFx(); ql.warm = 30; } } } }
      if (state.dim && (++skip % 6)) return;
      const now = ms / 1000, focusId = state.focus || null, wt = reduce ? now * .35 : now;
      const cp = placeCamera(now, ms), yaw = cp.yaw, d = cp.d, G = cp.G, p = clamp(state.p, 0, NS), ov = ovOf();
      scene.fog.near = d * .95 + 6; scene.fog.far = d * 1.9 + 34;
      aim(key, yaw - 1.8, 24 * D2R); aim(rim, yaw + PI + .7, 22 * D2R); aim(fill, yaw + 1.35, 14 * D2R);
      SU.uTime.value = wt; SU.uKey.value.copy(key.position).normalize(); SU.uFogN.value = scene.fog.near; SU.uFogF.value = scene.fog.far;
      starU.uT.value = now; starU.uPR.value = fx.on && rtMain ? Math.min(renderer.getPixelRatio(), 1.5) : renderer.getPixelRatio(); starU.uDim.value = 1 - .55 * warp;
      camera.updateMatrixWorld(); sky.position.copy(camera.position); starsPts.position.copy(camera.position); corona.quaternion.copy(camera.quaternion);
      /* hyperspace streaks */
      if (NQ) { const on = warp > .01; streaks.visible = on;
        if (on) { qU.uCam.value.copy(camera.position); camera.getWorldDirection(qU.uDir.value);   /* streaks run to the vanishing point ahead, the classic jump look */ qU.uK.value = warp * 1.3 * (1 + 1.4 * tun); qU.uLen.value = 2 + 26 * warp * (1 + .5 * clamp(pSpeed / 3, 0, 1)); } }
      tunnel.visible = tun > .01; if (tunnel.visible) { tunnel.position.copy(camera.position); tunnel.quaternion.copy(camera.quaternion); tunU.uK.value = tun; tunU.uT.value = now; }
      glints.position.copy(camera.position); updateHW(wt, p, ov);
      /* home backdrop fades with the overview; the giant and the two suns belong to their own worlds' approach */
      backdrop.visible = ov > .02; backM.uniforms.uFade.value = smooth01(ov);
      if (giant) { giant.visible = wGiant.heroK > .02; giant.material.uniforms.uFade.value = wGiant.heroK; }
      if (wDes) sunsFade.value = .15 + .85 * wDes.w.heroK;

      const hot = focusId || hoverId; let oDirty = false;
      for (let si = 0; si < NS; si++) { const s = stations[si];
        const on = s.id === hot; s.hs += ((on ? 1 : 0) - s.hs) * .16;
        /* the miniature is drawn and animated only within about 1.2 stops of the camera and never on the overview (it is a few pixels there); it grows in on arrival */
        const mk = (1 - smooth01((Math.abs(p - (si + 1)) - 1) / .2)) * (1 - smooth01((ov - .55) / .35)), show = mk > .01;
        if (show && !s.built) buildMini(s);
        s.obj.visible = show;
        if (show) { s.tick(now + s.ph); s.obj.rotation.y = (s.slot < 0 ? 0 : now * .22 + s.ph); s.obj.scale.setScalar((1 + .16 * s.hs) * mk); s.obj.position.y = .06 * sin(now * 1.1 + s.ph) + .12 * s.hs; }
        edgeCol(s, col);
        const dim = hot && !on ? .6 : 1, warm = s.seen || s.id === 'hire' ? .75 : 1, k0 = dim * warm * (1 + s.hs * .6);
        if (!col.equals(s.lc) || Math.abs(k0 - s.lk) > 1e-4) { s.lc.copy(col); s.lk = k0; oDirty = true; const o0 = si * CIRC.length * CS * 6;   /* deck outlines: rewritten only when their colour changes */
          for (let hi = 0; hi < CIRC.length; hi++) { const kk = CIRC[hi][2] * k0; for (let q = 0; q < CS * 2; q++) put(oCol, o0 + hi * CS * 6 + q * 3, col, kk); }
          rimBand.setColorAt(si, col2.copy(col).multiplyScalar((.09 + .2 * s.hs) * dim)); }
        leds.setColorAt(si * 3, col2.copy(cPale).multiplyScalar(.5));
        leds.setColorAt(si * 3 + 1, col2.copy(cVio).multiplyScalar(.3 + .5 * (.5 + .5 * sin(now * 2.2 + s.ph))));
        leds.setColorAt(si * 3 + 2, col2.copy(on || s.hs > .5 ? cLive : s.seen ? cDone : cInd).multiplyScalar(on ? 1.2 + .8 * ((now * 2.5 % 1) < .55 ? 1 : .25) : s.seen ? 1.3 : .9));
        const w = s.w; if (!w) continue;
        /* the air is the world's own colour; focus adds a little ice-blue hologram light on top */
        addC(col2.copy(w.air).multiplyScalar(.55 * dim), cLive, .45 * s.hs + (s.id === 'hire' ? .12 : 0)); atm.setColorAt(w.ai, col2); if (w.twin) atm.setColorAt(NA - 1, col2.copy(w.air).multiplyScalar(.1));
        addC(col2.copy(w.air).multiplyScalar(.32 * dim), cLive, .3 * s.hs);
        for (let mi = 0; mi < w.mats.length; mi++) w.mats[mi].uniforms.uRim.value.copy(col2);
        w.spinG.rotation.y = wt * w.d.spin;
        if (w.ringMesh) { const m0 = w.mats[0].uniforms, e = w.ringMesh.matrixWorld, sc = G * w.hk; w.ringMesh.updateWorldMatrix(true, false);
          m0.uRC.value.setFromMatrixPosition(e); m0.uRN.value.setFromMatrixColumn(e, 2).normalize(); m0.uRI.value = w.r * 1.32 * sc; m0.uRO.value = w.r * 1.82 * sc; }
        if (w.belt) w.belt.parent.rotation.y = wt * w.beltSp;
        if (w.twin) { const th = wt * .09 + 1.2, rx = w.tw[0], rz = w.tw[1], ca = cos(th) * 3, sa = sin(th) * 2.55;
          w.twin.position.set(rx * ca + rz * sa, sin(th) * .9, rz * ca - rx * sa); w.twin.rotation.y = wt * .07;
          const hk = w.hk; dum.position.set(s.pos.x + G * hk * w.twin.position.x, s.pos.y + G * (TOPY + hk * (w.twin.position.y - w.r)), s.pos.z + G * hk * w.twin.position.z); dum.rotation.set(0, 0, 0); dum.scale.setScalar(G * 1.1 * hk);
          dum.updateMatrix(); atm.setMatrixAt(NA - 1, dum.matrix); atm.instanceMatrix.needsUpdate = true; }
        for (let mi = 0; mi < w.moons.length; mi++) { const m = w.moons[mi], th = wt * m.sp + m.ph, x = cos(th) * m.rad, z0 = sin(th) * m.rad, y = z0 * sin(m.inc), z = z0 * cos(m.inc);
          m.me.position.set(x * cos(m.node) + z * sin(m.node), y, -x * sin(m.node) + z * cos(m.node)); m.me.rotation.y = wt * .2; }
        for (let pi = 0; pi < w.pulses.length; pi++) { const k = (wt * .22 + pi * .5) % 1, pr = w.pulses[pi]; pr.scale.setScalar(w.r * (1.12 + 1. * k)); pr.material.opacity = (1 - k) * (1 - k) * .5 * dim; }
      }
      updateThemes(wt, p, ov); updateBeacons(ov, G, now);
      leds.instanceColor.needsUpdate = true; atm.instanceColor.needsUpdate = true;
      if (oDirty) { rimBand.instanceColor.needsUpdate = true; oGeo.attributes.color.needsUpdate = true; }

      /* route markers: two per leg, ice blue, brighter on the legs that touch the station in focus */
      for (let i = 0; i < NLEG; i++) { const lit = hot && (stations[i].id === hot || stations[i + 1].id === hot) ? 1.6 : 1;
        for (let k2 = 0; k2 < 2; k2++) { const u = (wt * (2.2 / legLen[i]) + k2 * .5 + i * .37) % 1, fj = u * RSEG, j = Math.min(RSEG - 1, Math.floor(fj)), fr = fj - j, a = (i * (RSEG + 1) + j) * 3, o = (i * 2 + k2) * 3;
          puPos[o] = lerp(rtPts[a], rtPts[a + 3], fr); puPos[o + 1] = lerp(rtPts[a + 1], rtPts[a + 4], fr); puPos[o + 2] = lerp(rtPts[a + 2], rtPts[a + 5], fr);
          put(puCol, o, cLive, legFade(u, legLen[i]) * .55 * lit); } }
      puGeo.attributes.position.needsUpdate = true; puGeo.attributes.color.needsUpdate = true;
      pulsePts.material.size = .5 * clamp(d / 30, .6, 3);
      updateLod();

      if (statsEl) renderer.info.reset();
      if (fx.on && rtMain) renderFx(); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
      placeLabels(G);
      if (statsEl) { const dt = stats.last ? ms - stats.last : 16.7; stats.last = ms; if (dt > 0 && dt < 1000) { stats.fps += (1000 / dt - stats.fps) * .08; stats.wAcc = Math.max(stats.wAcc, dt); }
        if (ms - stats.t0 > 1000) { stats.t0 = ms; stats.worst = stats.wAcc; stats.wAcc = 0; }
        if (++stats.n % 10 === 0) { const ri = renderer.info.render;
          statsEl.textContent = `fps ${stats.fps.toFixed(0)}  worst ${stats.worst.toFixed(1)}ms\ncalls ${ri.calls}  tris ${ri.triangles}\npr ${renderer.getPixelRatio().toFixed(2)}  bloom ${fx.on && rtMain ? 'on' : 'off'}  p ${state.p.toFixed(2)}`; } }
    }
    /* at start: the miniatures near where the page opens are built now; the rest, and the sharper surface bakes, follow in idle time (nearest first) */
    stations.forEach((s, si) => { if (Math.abs(clamp(state.p, 0, NS) - (si + 1)) < 1.3) buildMini(s); });
    const idle = window.requestIdleCallback ? f => window.requestIdleCallback(f, { timeout: 500 }) : f => setTimeout(() => f({ timeRemaining: () => 10, didTimeout: true }), 50);
    let warmed = false;
    function warmUp() {   /* compile every program now (the miniatures built so far and all four planet variants) so none compiles mid-scroll */
      warmed = true; const ws = new THREE.Scene(), w0 = worlds[0];
      if (w0) [{}, { MAP: 1 }, { TINY: 1 }, { TINY: 1, MAP: 1 }].forEach(d => { const m = new THREE.ShaderMaterial({ vertexShader: VS_W, fragmentShader: FS_PLANET, extensions: { derivatives: true }, uniforms: w0.mats[0].uniforms, defines: d });
        ws.add(new THREE.Mesh(sphereLo, m)); });
      try { renderer.compile(scene, camera); renderer.compile(ws, camera, scene); } catch (e) { /* a compile failure shows up on first draw instead */ }
      ws.children.forEach(m => { m.userData.keep = m.material; });   /* kept referenced: disposing would drop the cached programs */
      warmKeep = ws; }
    let warmKeep = null;
    function idleWork(dl) {
      const p = clamp(state.p, 0, NS); let n = 0;
      while (n < 2) { let best = null, bd = 1e9; stations.forEach((s, si) => { const dd = Math.abs(p - (si + 1)); if (!s.built && dd < bd) { bd = dd; best = s; } });
        if (!best) break; buildMini(best); n++; if (warmed) renderer.compile(best.obj, camera, scene); }
      if (!warmed) warmUp();
      else if (!n || dl.timeRemaining() > 6) { if (!bakeStrip(p) && !n) return; }
      idle(idleWork); }
    requestAnimationFrame(frame);
    idle(idleWork);

    /* click or hover the object itself, not only its label */
    const near = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 70 * 70;
      stations.forEach(s => { project(s.pos.x, s.pos.y + 1.1 * Gcur, s.pos.z, scr); const q = (scr[0] - x) * (scr[0] - x) + (scr[1] - y) * (scr[1] - y); if (scr[2] < 1 && q < bd) { bd = q; best = s.id; } }); return best; };
    canvas.addEventListener('pointermove', e => { if (state.focus || e.pointerType === 'touch') return; hoverId = near(e); canvas.style.cursor = hoverId ? 'pointer' : ''; });
    canvas.addEventListener('pointerleave', () => { hoverId = null; });
    canvas.addEventListener('click', e => { if (state.focus) return; const id = near(e); if (id && pick) pick(id); });

    return {
      screenOf(id) { const s = byId[id]; if (!s) return [W / 2, H / 2]; project(s.pos.x, s.pos.y + 1.2 * Gcur, s.pos.z, scr); return [scr[0], scr[1]]; },
      hover(id) { hoverId = id; }, seen(id) { if (byId[id]) byId[id].seen = true; }, onPick(fn) { pick = fn; }
    };
  } };
})();
