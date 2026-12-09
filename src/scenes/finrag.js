/* FINRAG: a question asked of financial reports.
   Room 1 (x~400)  reports are sliced into chunks and sent through the embedder.
   Room 2 (x~1500) the vector store: a field of dots; the question card lands and finds its neighbours.
   Room 3 (x~2430) three chunks, the answer tethered to them, and the memory gauge.
   Hero object: the coral question card. */
(function () {
  const K = PF.K, { lerp, clamp } = K;
  /* ---------- world layout ---------- */
  const SX = [210, 400, 590], SY = 400;              /* the three report sheets */
  const M = [960, 400];                              /* embedder */
  const F = [1500, 400], R = 300;                    /* vector store plate */
  const Q = [1600, 345], QC = [1600, 222];           /* query point, question card above it */
  const QD = [2252, 214];                            /* question card docked on the answer */
  const P = [[1960, 220], [1960, 400], [1960, 580]]; /* pulled chunks at rest */
  const RY = [352, 418, 484];                        /* answer rows */
  const G = [2830, 440];                             /* gauge dial centre */
  const ROW_T = [17.2, 18.95, 20.7];                 /* when each answer row starts */
  const LAYOUT = [['h', 't', 'c', 'x'], ['h', 'c', 's', 't'], ['h', 'x', 't', 'c']];
  const T_FLY = o => 4.5 + o * .22;                  /* launch time of strip number o */

  /* ---------- the dots of the vector store (seeded, so every load is identical) ---------- */
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const dots = [];
  [[44, -30], [52, 35], [58, 100], [80, 150], [88, 200], [92, 65]].forEach(([r, a], i) =>
    dots.push({ x: Q[0] + Math.cos(a * Math.PI / 180) * r, y: Q[1] + Math.sin(a * Math.PI / 180) * r, nb: i }));
  const ok = (x, y) => Math.hypot(x - F[0], y - F[1]) < R - 28 && !(x > 1486 && x < 1714 && y < 272) &&
    Math.hypot(x - Q[0], y - Q[1]) > 111 && !(y > 668 && Math.abs(x - F[0]) < 120) && dots.every(d => Math.hypot(d.x - x, d.y - y) > 19);
  const CL = [[Q[0], Q[1], 11, 134, 112], [1370, 262, 12, 70, 0], [1335, 480, 13, 74, 0], [1530, 585, 11, 60, 0], [1705, 535, 7, 42, 0], [F[0], F[1], 5, 270, 0]];
  CL.forEach(([cx, cy, n, sp, r0]) => { for (let i = 0, g = 0; i < n && g < 4000; g++) {
    const a = rnd() * 6.283, r = r0 + (sp - r0) * Math.sqrt(rnd()), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .9;
    if (ok(x, y)) { dots.push({ x, y, nb: -1 }); i++; } } });
  const others = dots.filter(d => d.nb < 0);
  others.forEach((d, i) => { d.tIn = 5.5 + ((i * 7) % others.length) * .066; d.ph = rnd() * 6.28; d.r = 5 + rnd() * 2.5; });
  for (let o = 0; o < 12; o++) others[Math.floor(o * others.length / 12 + 1)].o = o;   /* 12 dots are fed by flying strips */
  dots.forEach(d => { if (d.nb >= 0) { d.tIn = 6.2 + d.nb * .35; d.r = 6.5; d.ph = 0; } });

  /* ---------- drawing helpers ---------- */
  const tag = (txt, x, y, cls, w) => { w = w || txt.length * 11.6 + 44;
    return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-21" width="${w}" height="42" rx="21" class="${cls}"/><text y="7.500" class="l mid ${cls === 'pl' ? '' : 'tw'}" style="font-size:24px">${txt}</text></g>`; };
  const rr = (x, y, w, h, r, cls, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}" ${extra}/>`;
  const chartBars = (x0, base, hs, w, step) => hs.map((h, i) => `<rect data-a="cb" data-h="${h}" data-b="${base}" x="${x0 + i * step}" y="${base - h}" width="${w}" height="${h}" rx="2.500" class="${i === hs.length - 2 ? 'f-agent' : 'f-agent2'}"/>`).join('');
  const tableRows = (x, y, cw, gap, rows, rh) => { let s = ''; for (let r = 0; r < rows; r++) for (let c = 0; c < 3; c++)
    s += rr(x + c * (cw + gap), y + r * rh, c ? cw * .7 : cw, 7, 3.5, r ? 'f-line' : 'bar2'); return s; };
  const body = { /* the inside of one sheet strip, 170 x 62 centred on 0,0 */
    h: () => rr(-73, -19, 18, 18, 5, 'f-agent') + rr(-47, -18, 74, 7, 3.5, 'bar2') + rr(-47, -6, 104, 5, 2.5, 'f-line') + rr(-73, 12, 146, 5, 2.5, 'f-line'),
    t: () => tableRows(-73, -21, 44, 8, 3, 16) + `<path class="lg" style="opacity:.5" d="M-73 -10h146M-73 6h146"/>`,
    c: () => `<path class="lg" d="M-70 23h140"/>` + chartBars(-64, 22, [18, 30, 24, 38, 28, 44, 34], 12, 19),
    x: () => K.bars(-73, -21, [146, 120, 138, 84], 11, 5, 'f-line'),
    s: () => rr(-73, -22, 60, 6, 3, 'bar2') + `<path data-a="spk" class="ln" d="M-70 16 L-44 6 L-22 12 L2 -4 L26 4 L48 -12 L68 -16"/><circle cx="68" cy="-16" r="4" class="f-agent"/>`
  };
  const chunkBody = [ /* the three pulled chunk cards, 150 x 96 */
    tableRows(-28, -30, 32, 6, 1, 0) + tableRows(-58, -8, 40, 8, 3, 15),
    rr(-28, -30, 70, 7, 3.5, 'bar2') + `<path class="lg" d="M-58 34h116"/>` + chartBars(-54, 33, [16, 26, 20, 36, 28, 42], 12, 19),
    rr(-28, -30, 70, 7, 3.5, 'bar2') + K.bars(-58, -8, [116, 96, 110, 70], 12, 6, 'f-line')
  ];
  const badge = (n, x, y, e = '') => `<circle cx="${x}" cy="${y}" r="16" class="f-agent" ${e}/><text x="${x}" y="${y + 7.5}" class="mid tw b" style="font-size:22px">${n}</text>`;
  const pull = i => { const d = dots[i]; return `M${d.x.toFixed(1)} ${d.y.toFixed(1)} C ${(d.x + 150).toFixed(1)} ${d.y.toFixed(1)}, ${P[i][0] - 190} ${P[i][1]}, ${P[i][0]} ${P[i][1]}`; };
  const tether = i => `M2037 ${P[i][1]} C 2104 ${P[i][1]}, 2104 ${RY[i]}, 2172 ${RY[i]}`;
  const cap = (i, txt) => `<g data-a="cap">${rr(44, 42, txt.length * 14.6 + 34, 52, 16, 'f-card', 'style="opacity:.92"')}<text x="60" y="78" class="xl">${txt}</text></g>`;
  const arc = `M${G[0] - 92} ${G[1]} A92 92 0 0 1 ${G[0] + 92} ${G[1]}`, ARC = Math.PI * 92;

  PF.scene({
    id: 'finrag', label: 'Financial reports are cut into chunks and stored as vectors; a question retrieves the three closest chunks and the answer is written only from them, using 61 percent less memory', dur: 29,
    svg: `
  <rect width="1200" height="760" class="f-card"/>
  <g data-w="1">
    <!-- room 2: the vector store -->
    <circle cx="${F[0] + 5}" cy="${F[1] + 8}" r="${R}" class="sh" data-e="plateSh"/>
    <g transform="translate(${F[0]} ${F[1]})"><g data-e="plate">
      <circle r="${R}" class="cd"/><circle r="200" class="lg dash" style="opacity:.55"/><circle r="100" class="lg dash" style="opacity:.55"/>
      <path class="lg" style="opacity:.4" d="M${-R + 16} 0H${R - 16}M0 ${-R + 16}V${R - 16}"/>
    </g><circle data-e="orbit" r="${R - 12}" class="l2 dot" style="opacity:.7"/></g>
    ${[[Q[0], Q[1], 146], [1370, 262, 90], [1335, 480, 96], [1530, 585, 80], [1705, 535, 60]].map(b => `<g data-a="blob"><circle cx="${b[0]}" cy="${b[1]}" r="${b[2]}" class="f-tint" style="opacity:.42"/><circle data-a="blobR" cx="${b[0]}" cy="${b[1]}" r="${b[2]}" class="l2 dash" style="opacity:.75"/></g>`).join('')}
    <g transform="translate(${F[0]} 700)"><g data-e="storeTag">${tag('Vector store', 0, 0, 'pl n')}</g></g>
    <!-- wire from the sheets through the embedder into the store -->
    <path data-e="wire" class="l2" d="M690 400 H${M[0] - 62} M${M[0] + 62} 400 H${F[0] - R}"/>
    ${[0, 1, 2].map(() => `<circle data-a="wd" r="4.500" class="f-live"/>`).join('')}
    <!-- embedder -->
    <g transform="translate(${M[0]} ${M[1]})"><g data-e="emb">
      <circle cx="3" cy="5" r="50" class="sh"/><circle r="50" class="cd"/>${K.icon('cpu', 0, 0, 46)}</g>
      <circle data-e="embRing" r="62" class="la dash"/>
      <g data-e="embLab"><text y="108" class="mid b" style="font-size:26px">Embed</text></g></g>
    <!-- query geometry, under the dots -->
    <g transform="translate(${Q[0]} ${Q[1]})"><circle data-e="rad" r="106" class="la dash"/></g>
    <circle data-a="qb" cx="${Q[0]}" cy="${Q[1]}" r="6" class="la"/><circle data-a="qb" cx="${Q[0]}" cy="${Q[1]}" r="6" class="la"/>
    ${dots.slice(0, 6).map(d => `<line data-a="ql" class="la" x1="${Q[0]}" y1="${Q[1]}" x2="${d.x.toFixed(1)}" y2="${d.y.toFixed(1)}"/>`).join('')}
    ${[0, 1, 2].map(i => `<path data-a="pull" class="ln" d="${pull(i)}"/>`).join('')}
    ${[0, 1, 2].map(i => `<circle data-a="halo" cx="${dots[i].x.toFixed(1)}" cy="${dots[i].y.toFixed(1)}" r="14" class="la"/>`).join('')}
    ${dots.map(d => `<circle data-a="dot" cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${d.r.toFixed(1)}" class="f-agent2"/>`).join('')}
    <line data-e="stem" class="la" x1="${Q[0]}" y1="${QC[1] + 32}" x2="${Q[0]}" y2="${Q[1] - 12}"/>
    <g transform="translate(${Q[0]} ${Q[1]})"><g data-e="pin"><circle r="11" class="f-live"/><circle r="4" class="f-card"/></g></g>
    <!-- room 1: report sheets, each built from four strips -->
    ${[0, 1, 2].map(s => rr(SX[s] - 85, SY - 129, 170, 258, 12, 'lg dash', 'data-a="ghost"')).join('')}
    <g data-e="repLab"><text x="400" y="592" class="mid b" style="font-size:24px">Financial reports</text></g>
    ${[0, 1, 2].map(() => `<g data-a="sback">${rr(-80, -117, 170, 248, 12, 'sh')}</g>`).join('')}
    ${[0, 1, 2].map(s => [0, 1, 2, 3].map(r => `<g data-a="strip">${rr(-85, -31, 170, 62, 5, 'f-tint')}${body[LAYOUT[s][r]]()}${rr(-85, -31, 170, 62, 9, 'cd', 'data-a="so" style="fill:none"')}</g>`).join('')).join('')}
    ${[0, 1, 2].map(() => `<g data-a="sout">${rr(-85, -124, 170, 248, 12, 'cd', 'style="fill:none"')}</g>`).join('')}
    ${[0, 1, 2].map(s => [0, 1, 2].map(c => `<line data-a="cut" class="la" x1="${SX[s] - 98}" x2="${SX[s] + 98}" y1="${SY + (c - 1) * 62}" y2="${SY + (c - 1) * 62}"/>`).join('')).join('')}
    ${[0, 1, 2].map(() => `<g data-a="blade"><circle r="9" class="f-card"/><circle r="9" class="la"/><circle r="3.500" class="f-live"/></g>`).join('')}
    <!-- room 3: answer card -->
    <g transform="translate(2370 418)"><g data-e="ans">
      ${rr(-215, -153, 440, 320, 22, 'sh')}${rr(-220, -160, 440, 320, 22, 'cd')}
      ${K.icon('chat', -186, -118, 28)}<text x="-164" y="-110" class="l">Answer</text>
      <path class="lg" style="opacity:.6" d="M-196 -94H196"/></g>
      ${[0, 1, 2].map(i => `<circle data-a="td" cx="${-70 + i * 14}" cy="-118" r="4" class="f-live"/>`).join('')}
      <g transform="translate(184 -118)"><g data-e="ansTick"><circle r="13" class="f-done"/><path d="M-6 0l4 4 8-8" class="lw"/></g></g>
      <g data-e="foot">${K.icon('shield', -184, 124, 28, 'icd')}<text x="-162" y="132" class="l td">Only retrieved text</text></g></g>
    ${[0, 1, 2].map(i => `${rr(2222, RY[i] - 13, 0, 8, 4, 'bar2', 'data-a="rb"')}${rr(2222, RY[i] + 5, 0, 8, 4, 'f-line', 'data-a="rb"')}
      <rect data-a="caret" x="0" y="${RY[i] - 16}" width="3" height="14" rx="1.500" class="f-live"/>
      <g transform="translate(2558 ${RY[i]})"><g data-a="rtick"><circle r="11" class="f-done"/><path d="M-5 0l3.500 3.500 6.500 -6.500" class="lw"/></g></g>`).join('')}
    ${[0, 1, 2].map(i => `<path data-a="teth" class="ln" d="${tether(i)}"/>`).join('')}
    ${[0, 1, 2].map(() => `<circle data-a="tdot" r="4.500" class="f-live"/>`).join('')}
    ${[0, 1, 2].map(i => `<circle data-a="mkb" cx="2190" cy="${RY[i]}" r="8" class="la"/>`).join('')}
    <!-- the three chunks pulled out of the store -->
    ${[0, 1, 2].map(i => `<g data-a="chunk">${rr(-71, -42, 150, 96, 14, 'sh')}${rr(-75, -48, 150, 96, 14, 'cd')}${chunkBody[i]}${badge(i + 1, -50, -26)}
      ${rr(-75, -48, 150, 96, 14, 'la', 'data-a="cLive"')}${rr(-75, -48, 150, 96, 14, 'ld', 'data-a="cDone"')}</g>`).join('')}
    ${[0, 1, 2].map(i => `<g data-a="mk">${badge(i + 1, 0, 0, 'data-a="mkc"')}</g>`).join('')}
    <!-- memory gauge -->
    <g transform="translate(${G[0]} 405)"><g data-e="gPanel">${rr(-131, -198, 270, 410, 22, 'sh')}${rr(-135, -205, 270, 410, 22, 'cd')}
      ${K.icon('cpu', -52, -170, 28)}<text x="-30" y="-162" class="l">Memory</text>
      ${rr(-104, -138, 208, 46, 7, 'cd')}${Array.from({ length: 13 }, (_, i) => rr(-96 + i * 15.2, -90, 9, 9, 2, 'f-grey')).join('')}
      ${Array.from({ length: 10 }, (_, i) => rr(-95 + i * 19.4, -130, 15, 30, 3.5, 'f-line')).join('')}</g>
      ${Array.from({ length: 10 }, (_, i) => rr(-95 + i * 19.4, -130, 15, 30, 3.5, 'f-live', 'data-a="cell"')).join('')}</g>
    <path data-e="gTrack" class="lg" style="stroke-width:16;stroke:var(--tint)" d="${arc}"/>
    <path data-e="gVal" class="la" style="stroke-width:16" d="${arc}"/>
    <line data-e="gWas" class="lg dash" style="stroke-width:2.500" x1="0" y1="0" x2="0" y2="0"/>
    <line data-e="ndl" class="li" style="stroke-width:4" x1="${G[0]}" y1="${G[1]}" x2="${G[0]}" y2="${G[1]}"/>
    <circle data-e="hub" cx="${G[0]}" cy="${G[1]}" r="9" class="f-ink"/>
    <text data-e="gNum" x="${G[0]}" y="${G[1] + 62}" class="num mid">0 MB</text>
    <g data-e="gWasT"><text x="${G[0]}" y="${G[1] + 97}" class="l mid t3">was 950 MB</text></g>
    <circle data-e="gBurst" cx="${G[0]}" cy="${G[1] + 133}" r="6" class="ld"/>
    <g transform="translate(${G[0]} ${G[1] + 133})"><g data-e="gTag">${tag('61% less memory', 0, 0, 'pl d', 232)}</g></g>
    <!-- the hero: the question card -->
    <g data-e="q">${rr(-91, -27, 190, 64, 18, 'sh')}${rr(-95, -32, 190, 64, 18, 'f-live')}${K.icon('search', -64, 0, 28, 'icw')}
      <text x="-40" y="8" class="l tw">Question</text></g>
    <circle data-e="qRing" cx="${QD[0]}" cy="${QD[1]}" r="6" class="la"/>
  </g>
  ${cap(0, 'Reports are cut into chunks and stored')}${cap(1, 'A question finds the closest chunks')}${cap(2, 'The answer cites only those chunks')}
  <g transform="translate(600 694)"><path data-e="sumLn" class="ld" d="M-210 0h40M-20 0h40M170 0h40"/><circle data-e="sumDot" r="4.500" cy="0" class="f-done"/>
    ${['Chunk', 'Embed', 'Retrieve', 'Cite'].map((w, i) => `<g transform="translate(${(i - 1.5) * 190} 0)"><g data-a="sum">${rr(-75, -21, 150, 42, 21, 'pl')}
      <g data-a="sumT"><circle cx="-52" r="11" class="f-done"/><path d="M-57 0l3.500 3.500 6.500 -6.500" class="lw"/></g><text x="12" y="7.500" class="l mid">${w}</text></g></g>`).join('')}</g>
  ${[0, 1, 2].map(i => `<rect data-a="step" x="${60 + i * 34}" y="104" width="26" height="6" rx="3" class="f-line"/>`).join('')}`,

    init(E, K) {
      E.world = E.svg.querySelector('g[data-w]');
      E.A.cb.forEach(b => { b._h = +b.getAttribute('data-h'); b._b = +b.getAttribute('data-b'); });
      E.strips = E.A.strip.map((e, j) => ({ e, s: Math.floor(j / 4), r: j % 4, o: (j % 4) * 3 + Math.floor(j / 4), so: E.A.so[j] }));
      E.stripsBy = [0, 1, 2].map(s => E.strips.filter(st => st.s === s));   /* grouped once, not filtered every frame */
      E.fed = []; dots.forEach((d, i) => { if (d.o != null) E.fed[d.o] = i; });
    },

    frame(t, now, E, K) {
      const { seg, io, ease, win, setA, setS } = K, A = E.A, PI = Math.PI;
      /* point on a path; the two end points are measured once and reused while an element rests there */
      const atC = (p, k) => k <= 0 ? (p._p0 || (p._p0 = K.at(p, 0))) : k >= 1 ? (p._p1 || (p._p1 = K.at(p, 1))) : K.at(p, k);
      /* ---------- camera ---------- */
      const [cx, cy, cz] = K.camK(t, [400, 385, 1.3], [[3.0, 4.4, 700, 400, .92], [5.8, 8.2, 1330, 400, .95], [8.8, 10.0, 1450, 400, 1.08],
        [13.0, 14.8, 1700, 400, .95], [15.3, 17.0, 2237, 388, 1.25, .08], [20.9, 22.1, 2430, 405, .98], [23.2, 24.2, 2560, 405, 1.1], [26.3, 27.7, 2430, 405, .98]]);
      K.cam(E.world, cx, cy, cz);
      /* captions and chapter steps */
      const ch = t < 9.4 ? 0 : t < 15.6 ? 1 : 2, CT = [[.2, 9.3], [9.5, 15.5], [15.7, 99]];
      A.cap.forEach((c, i) => K.rise(c, win(t, CT[i][0], CT[i][1], .5, .25), 12));
      A.step.forEach((s, i) => setA(s, 'class', i === ch ? 'f-agent' : i < ch ? 'f-agent2' : 'f-line'));

      /* ---------- chapter 1: sheets, slicing, flight through the embedder ---------- */
      const fan = io(seg(t, .9, 1.6));
      for (let s = 0; s < 3; s++) {
        const pk = seg(t, .12 + s * .14, .58 + s * .14), sc = .72 + .28 * K.back(pk), op = clamp(pk * 5, 0, 1);
        const x0 = lerp(400 + (s - 1) * 14, SX[s], fan), y0 = lerp(SY - (s - 1) * 9, SY, fan), gap = io(seg(t, 2.65 + s * .3, 3.15 + s * .3));
        K.put(A.sback[s], x0, y0, sc); setS(A.sback[s], 'opacity', op * (1 - gap));
        K.put(A.sout[s], x0, y0, sc); setS(A.sout[s], 'opacity', op * (1 - gap));
        E.stripsBy[s].forEach(st => {
          const T = T_FLY(st.o), fk = seg(t, T, T + .9), home = [x0, y0 + (st.r - 1.5) * (62 + 8 * gap) * sc];
          const p = K.hop(home, M, fk, 70 + (st.o % 4) * 26);
          K.put(st.e, p[0], p[1], sc * lerp(1, .2, io(fk)), Math.sin(PI * fk) * (st.o % 2 ? 12 : -12));
          setS(st.e, 'opacity', Math.min(op, 1 - seg(fk, .78, 1))); setS(st.so, 'opacity', gap);
        });
        /* three cuts per sheet, a blade riding the head of each */
        let bx = 0, by = 0, bo = 0;
        for (let c = 0; c < 3; c++) { const a = 2.1 + s * .3 + c * .14, k = seg(t, a, a + .34), ln = A.cut[s * 3 + c];
          K.draw(ln, k); setS(ln, 'opacity', 1 - gap);
          if (k > 0 && k < 1) { bx = lerp(SX[s] - 98, SX[s] + 98, k); by = SY + (c - 1) * 62; bo = 1; } }
        K.put(A.blade[s], bx, by); setS(A.blade[s], 'opacity', bo);
        K.show(A.ghost[s], seg(t, T_FLY(s), T_FLY(9 + s) + .6) * .9);
      }
      A.cb.forEach((b, i) => { const h = b._h * (.15 + .85 * ease(seg(t, 1.0 + (i % 7) * .07, 1.7 + (i % 7) * .07))) * (1 + .07 * Math.sin(now * 2.4 + i));
        setA(b, 'height', h.toFixed(1)); setA(b, 'y', (b._b - h).toFixed(1)); });
      A.spk.forEach(p => K.draw(p, seg(t, 1.3, 2.2)));
      K.rise(E.repLab, seg(t, 1.5, 2.1), 12);
      /* embedder and wire */
      let hit = 0; for (let o = 0; o < 12; o++) hit = Math.max(hit, Math.sin(PI * seg(t, T_FLY(o) + .7, T_FLY(o) + 1.05)));
      K.pop(E.emb, seg(t, 3.3, 3.8)); setS(E.emb, 'transform', `scale(${(.72 + .28 * K.back(seg(t, 3.3, 3.8)) + hit * .09).toFixed(3)})`);
      K.rise(E.embLab, seg(t, 3.7, 4.2), 12);
      setS(E.embRing, 'opacity', seg(t, 3.6, 4.0) * (.35 + .65 * Math.max(hit, 1 - seg(t, 8.6, 9.2)) * (t > 4.4 ? 1 : .5)));
      setA(E.embRing, 'transform', `rotate(${((now * 50) % 360).toFixed(1)})`);
      K.draw(E.wire, seg(t, 3.5, 4.5));
      A.wd.forEach((d, i) => { const k = (now * .45 + i / 3) % 1, x = lerp(690, F[0] - R, k), on = win(t, 4.5, 9.0, .3, .5);
        setA(d, 'cx', x.toFixed(1)); setA(d, 'cy', 400); setA(d, 'class', x > M[0] ? 'f-agent' : 'f-live');
        setS(d, 'opacity', Math.abs(x - M[0]) < 62 ? 0 : on); });
      /* store plate */
      K.pop(E.plate, seg(t, 3.7, 4.3)); setS(E.plateSh, 'opacity', (.09 * seg(t, 3.9, 4.4)).toFixed(3));
      K.show(E.orbit, seg(t, 4.2, 4.8)); setA(E.orbit, 'transform', `rotate(${((now * 4) % 360).toFixed(2)})`);
      K.pop(E.storeTag, seg(t, 4.3, 4.8));
      A.blob.forEach((b, i) => { K.pop(b, seg(t, 7.6 + i * .22, 8.2 + i * .22)); setA(A.blobR[i], 'transform', `rotate(${((now * (i % 2 ? -5 : 5)) % 360).toFixed(1)})`); });

      /* ---------- the dots ---------- */
      const litT = i => 11.7 + i * .16, RBW = E.RBW || (E.RBW = [[300, 214], [262, 306], [310, 168]]);
      A.dot.forEach((e, i) => { const d = dots[i]; let x = d.x, y = d.y, cls = 'f-agent2', r = d.r;
        if (d.nb < 0) { x += Math.sin(now * .7 + d.ph) * 2.2; y += Math.cos(now * .55 + d.ph * 1.7) * 2.2; }
        if (d.o != null) { const T = T_FLY(d.o) + .85, k = seg(t, T, T + .85), p = K.hop(M, [x, y], k, 46);
          x = p[0]; y = p[1]; K.pop(e, seg(t, T, T + .2)); if (k < 1) { cls = 'f-live'; r = 6.5; } r += 5 * Math.sin(PI * seg(t, T + .85, T + 1.25));
        } else K.pop(e, seg(t, d.tIn, d.tIn + .4));
        if (d.nb >= 0) { const lk = seg(t, litT(d.nb), litT(d.nb) + .3), keep = d.nb < 3 ? 1 : 1 - seg(t, 13.2, 13.6);
          if (lk > 0 && keep > 0) cls = 'f-live'; else if (d.nb < 3 && lk > 0) cls = 'f-agent';
          r = 6.5 + 2.5 * lk * keep + 4 * Math.sin(PI * lk) + (d.nb < 3 && lk >= 1 ? Math.sin(now * 3 + d.nb) * .8 : 0); }
        setA(e, 'cx', x.toFixed(1)); setA(e, 'cy', y.toFixed(1)); setA(e, 'r', r.toFixed(1)); setA(e, 'class', cls); });

      /* ---------- chapter 2: the question lands and finds its neighbours ---------- */
      const inK = seg(t, 9.6, 10.8), outK = seg(t, 15.3, 16.9);
      /* the dock hop peaks early (over chunk 1) and comes in low, clear of the caption */
      let qp = outK > 0 ? [lerp(QC[0], QD[0], io(outK)), lerp(QC[1], QD[1], io(outK)) - Math.sin(PI * Math.pow(outK, .65)) * 70] : K.hop([1640, -70], QC, inK, 30);
      const rest = (inK >= 1 && outK <= 0) || outK >= 1;
      K.put(E.q, qp[0], qp[1] + (rest ? Math.sin(now * 1.8) * 2 : 0) + K.vib(seg(t, 10.8, 11.5), 5), 1 + .06 * Math.sin(PI * outK),
        inK < 1 ? (1 - K.ease(inK)) * -14 : Math.sin(PI * outK) * 7);
      setS(E.q, 'opacity', seg(t, 9.6, 9.75));
      K.burst(E.qRing, seg(t, 16.85, 17.6), 30, 120);
      K.draw(E.stem, seg(t, 10.8, 11.15)); setS(E.stem, 'opacity', 1 - seg(t, 15.1, 15.4));
      K.pop(E.pin, seg(t, 11.05, 11.5)); setS(E.pin, 'transform', `scale(${(.72 + .28 * K.back(seg(t, 11.05, 11.5)) + .08 * Math.sin(now * 4)).toFixed(3)})`);
      K.burst(A.qb[0], seg(t, 11.2, 12.2), 10, 150); K.burst(A.qb[1], seg(t, 11.55, 12.55), 10, 150);
      const rk = seg(t, 11.4, 12.1); setA(E.rad, 'r', (106 * K.back(rk)).toFixed(1)); setS(E.rad, 'opacity', rk > 0 ? .9 : 0);
      setA(E.rad, 'transform', `rotate(${((now * 14) % 360).toFixed(1)})`);
      A.ql.forEach((l, i) => { K.draw(l, seg(t, litT(i) - .1, litT(i) + .3)); setS(l, 'opacity', i < 3 ? 1 : 1 - seg(t, 13.2, 13.6)); });
      A.halo.forEach((h, i) => { const k = seg(t, 12.7 + i * .2, 13.1 + i * .2); setA(h, 'r', (14 * K.back(k) + Math.sin(now * 3 + i) * 1.2).toFixed(1)); setS(h, 'opacity', k > 0 ? 1 : 0); });
      /* three chunks are pulled out along drawn lines */
      A.chunk.forEach((c, i) => { const a = 13.5 + i * .4, k = seg(t, a, a + 1.25), p = atC(A.pull[i], io(k));
        K.draw(A.pull[i], seg(t, 13.0 + i * .3, 13.8 + i * .3));
        K.put(c, p.x, p.y, lerp(.18, 1, ease(k)) + .05 * Math.sin(PI * seg(t, a + 1.25, a + 1.6)), Math.sin(PI * k) * (i - 1) * 5);
        setS(c, 'opacity', seg(k, 0, .12));
        const done = seg(t, ROW_T[i] + 1.7, ROW_T[i] + 2.0);
        setS(A.cLive[i], 'opacity', Math.max(1 - seg(t, a + 1.3, a + 1.8), win(t, ROW_T[i], ROW_T[i] + 1.9, .25, .3)) * (1 - done)); setS(A.cDone[i], 'opacity', done); });

      /* ---------- chapter 3: the answer, tethered line by line ---------- */
      K.rise(E.ans, seg(t, 16.3, 17.0), 26);
      const writing = win(t, 17.3, 22.7, .3, .3);
      A.td.forEach((d, i) => setS(d, 'opacity', writing * (.25 + .75 * K.tri(now * 1.6 - i * .22))));
      K.pop(E.ansTick, seg(t, 22.7, 23.15)); K.rise(E.foot, seg(t, 22.9, 23.5), 12);
      for (let i = 0; i < 3; i++) { const T = ROW_T[i], dk = seg(t, T, T + .5), mk = seg(t, T + .35, T + 1.0), done = seg(t, T + 1.7, T + 2.0);
        K.draw(A.teth[i], dk); setA(A.teth[i], 'class', done > 0 ? 'ld' : dk < 1 || mk < 1 ? 'la' : 'ln');
        const mp = atC(A.teth[i], io(mk)), land = seg(t, T + 1.0, T + 1.35);
        K.put(A.mk[i], lerp(mp.x, 2190, seg(mk, .85, 1)), mp.y, 1 + .25 * Math.sin(PI * land)); setS(A.mk[i], 'opacity', seg(mk, 0, .1));
        setA(A.mkc[i], 'class', mk < 1 ? 'f-live' : 'f-agent'); K.burst(A.mkb[i], seg(t, T + 1.0, T + 1.7), 14, 46);
        const W = RBW[i], k1 = seg(t, T + 1.0, T + 1.4), k2 = seg(t, T + 1.35, T + 1.75);
        setA(A.rb[i * 2], 'width', (W[0] * k1).toFixed(1)); setA(A.rb[i * 2 + 1], 'width', (W[1] * k2).toFixed(1));
        const typing = k1 > 0 && k2 < 1; setA(A.caret[i], 'x', (2224 + (k1 < 1 ? W[0] * k1 : W[1] * k2)).toFixed(1));
        setA(A.caret[i], 'y', k1 < 1 ? RY[i] - 16 : RY[i] + 2); setS(A.caret[i], 'opacity', typing ? 1 : 0);
        K.pop(A.rtick[i], done);
        const fk = (now * .55 + i * .31) % 1;
        if (mk >= 1) { const fp = K.at(A.teth[i], fk); setA(A.tdot[i], 'cx', fp.x.toFixed(1)); setA(A.tdot[i], 'cy', fp.y.toFixed(1)); }   /* the dot is invisible until the marker has landed */
        setA(A.tdot[i], 'class', done > 0 ? 'f-done' : 'f-live');
        setS(A.tdot[i], 'opacity', mk >= 1 ? Math.sin(PI * fk) : 0); }

      /* ---------- memory gauge: 950 MB falls to 370 MB ---------- */
      K.pop(E.gPanel, seg(t, 21.3, 21.85));
      const gOn = seg(t, 21.6, 22.0), dropK = seg(t, 24.0, 26.0), fin = seg(t, 26.0, 26.3);
      const v = t < 24 ? 950 * io(seg(t, 22.0, 23.0)) : lerp(950, 370, io(dropK)), fr = v / 1000 + (fin >= 1 ? Math.sin(now * 2.2) * .004 : 0);
      const ang = PI * (1 - fr), col = fin > 0 ? 'done' : 'live', wa = PI * .05;
      [E.gTrack, E.gVal, E.ndl, E.hub, E.gNum].forEach(e => setS(e, 'opacity', gOn));
      setA(E.gVal, 'stroke-dasharray', `${(ARC * fr).toFixed(1)} 999`); setA(E.gVal, 'class', fin > 0 ? 'ld' : 'la');
      setA(E.ndl, 'x2', (G[0] + Math.cos(ang) * 70).toFixed(1)); setA(E.ndl, 'y2', (G[1] - Math.sin(ang) * 70).toFixed(1));
      K.text(E.gNum, Math.round(v) + ' MB'); setA(E.gNum, 'class', 'num mid ' + (fin > 0 ? 'td' : t >= 24 ? 'ta' : ''));
      setA(E.gWas, 'x1', (G[0] + Math.cos(wa) * 76).toFixed(1)); setA(E.gWas, 'y1', (G[1] - Math.sin(wa) * 76).toFixed(1));
      setA(E.gWas, 'x2', (G[0] + Math.cos(wa) * 112).toFixed(1)); setA(E.gWas, 'y2', (G[1] - Math.sin(wa) * 112).toFixed(1));
      setS(E.gWas, 'opacity', seg(t, 24.0, 24.4)); K.rise(E.gWasT, seg(t, 24.2, 24.8), 10);
      A.cell.forEach((c, i) => { setS(c, 'opacity', gOn * clamp(v / 100 - i, 0, 1)); setA(c, 'class', 'f-' + col); });
      A.sum.forEach((e, i) => { K.pop(e, seg(t, 23.0 + i * .22, 23.5 + i * .22)); K.pop(A.sumT[i], seg(t, 23.3 + i * .22, 23.75 + i * .22)); });
      K.draw(E.sumLn, seg(t, 24.0, 24.6)); const sk = (now * .22) % 1; setA(E.sumDot, 'cx', lerp(-285, 285, sk).toFixed(1)); setS(E.sumDot, 'opacity', seg(t, 24.5, 24.9));
      K.pop(E.gTag, seg(t, 26.2, 26.7)); K.burst(E.gBurst, seg(t, 26.2, 27.1), 60, 132);
    }
  });
})();
