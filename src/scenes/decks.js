/* DECKS: a film about films. Animated product decks drawn in code.
   Room 1 (x 600)  one slide on a timeline: play it, drag it back, it un-draws.
   Room 2 (x 1900) the slide joins a filmstrip of 29; a wave of agents fills them; a checker ticks them.
   Room 3 (x 3200) the strip folds into one HTML file (the hero), which lands on a laptop and plays.
   Nodes driven with K.put carry data-k (looked up in init) so no CSS transform-origin applies to them. */
(() => {
  const N = 29;
  const SL = [600, 340];                      /* big slide centre */
  const TL = { x: 250, w: 700, y: 585 };      /* room 1 timeline */
  const WIN = [[.04, .30], [.36, .62], [.66, .94]];   /* phone, ticket, figure as windows of u */
  const slot = i => [1414 + (i % 10) * 108, 235 + Math.floor(i / 10) * 85];
  const dock = i => [1424 + i * 34, 492];
  const FOLD = [1900, 320];
  const LAP = [3200, 375];
  const TL3 = { x: 2800, w: 800, y: 655 };
  const s3 = i => 2696 + i * 36;

  /* the three drawn objects of the slide. p = name prefix, ln = stroke class. Local box about 480 x 270. */
  const objs = (p, ln, l2) => {
    const d = (w, el) => el.replace('/>', ` data-a="${p}d" data-w="${w}"/>`);
    const f = (w, el) => `<g data-a="${p}f" data-w="${w}">${el}</g>`;
    return `
      ${f(.0, `<rect x="-212" y="-110" width="120" height="9" rx="4.5" class="bar2"/><rect x="-212" y="-93" width="74" height="7" rx="3.5" class="f-line"/>`)}
      ${f(.2, `<rect x="-178" y="-34" width="56" height="84" rx="5" class="f-tint"/>`)}
      ${f(.24, `<rect x="-171" y="-24" width="34" height="5" rx="2.5" class="f-agent2"/><rect x="-171" y="-13" width="42" height="5" rx="2.5" class="bar2"/><rect x="-171" y="-2" width="26" height="5" rx="2.5" class="bar2"/>`)}
      ${f(.28, `<rect x="-171" y="28" width="42" height="13" rx="6.5" class="f-agent"/>`)}
      ${d('.04,.22', `<rect x="-185" y="-55" width="70" height="130" rx="13" class="${ln}"/>`)}
      ${d('.2,.26', `<path d="M-158 -45h16" class="${ln}"/>`)}
      ${d('.24,.3', `<circle cx="-150" cy="63" r="4.5" class="${l2}"/>`)}
      ${d('.29,.37', `<path d="M-108 6C-92 -24 -72 -24 -56 -4" class="${l2}"/>`)}
      ${f(.55, `<path d="M-50 -28h110v20a8 8 0 0 0 0 16v20h-110v-20a8 8 0 0 0 0-16z" class="f-tint"/>`)}
      ${f(.58, `<rect x="-38" y="-14" width="44" height="6" rx="3" class="f-agent2"/><rect x="-38" y="-2" width="30" height="6" rx="3" class="bar2"/><rect x="-38" y="10" width="38" height="6" rx="3" class="bar2"/>`)}
      ${f(.62, `<rect x="32" y="-10" width="20" height="20" rx="4" class="f-agent"/>`)}
      ${d('.36,.56', `<path d="M-50 -28h110v20a8 8 0 0 0 0 16v20h-110v-20a8 8 0 0 0 0-16z" class="${ln}"/>`)}
      ${d('.54,.6', `<path d="M22 -22v44" class="${l2}"/>`)}
      ${d('.6,.68', `<path d="M68 2C86 -28 102 -30 122 -18" class="${l2}"/>`)}
      ${f(.88, `<path d="M124 62c0-26 16-40 36-40s36 14 36 40z" class="f-tint"/>`)}
      ${f(.8, `<path d="M142 -22a18 18 0 0 1 36 0c-9 -8 -27 -8 -36 0z" class="f-hair"/>`)}
      ${d('.66,.78', `<circle cx="160" cy="-20" r="18" class="${ln}"/>`)}
      ${d('.76,.9', `<path d="M124 62c0-26 16-40 36-40s36 14 36 40z" class="${ln}"/>`)}
      ${f(.93, `<circle cx="192" cy="-40" r="13" class="f-done"/><path d="M186 -40l4 4 8-8" class="lw"/>`)}`;
  };
  /* small slide content for the filmstrip, 3 parts each, inside 92 x 52 */
  const TH = [
    ['<rect x="-36" y="-17" width="16" height="34" rx="4" class="f-agent2"/>', '<rect x="-12" y="-9" width="26" height="18" rx="4" class="f-line"/>', '<circle cx="28" cy="-6" r="7" class="f-agent"/><rect x="19" y="4" width="18" height="12" rx="6" class="f-agent2"/>'],
    ['<rect x="-36" y="-18" width="40" height="5" rx="2.5" class="bar2"/>', '<rect x="-36" y="0" width="10" height="16" rx="3" class="f-agent2"/><rect x="-21" y="-8" width="10" height="24" rx="3" class="f-agent"/><rect x="-6" y="-3" width="10" height="19" rx="3" class="f-agent2"/>', '<circle cx="26" cy="3" r="11" class="f-line"/>'],
    ['<rect x="-36" y="-18" width="50" height="5" rx="2.5" class="bar2"/><rect x="-36" y="-9" width="32" height="5" rx="2.5" class="f-line"/>', '<rect x="-36" y="2" width="33" height="16" rx="4" class="f-line"/>', '<rect x="3" y="2" width="33" height="16" rx="4" class="f-agent2"/>'],
    ['<circle cx="-20" cy="0" r="12" fill="none" style="stroke:var(--agent2);stroke-width:5"/>', '<rect x="2" y="-14" width="32" height="5" rx="2.5" class="bar2"/><rect x="2" y="-4" width="24" height="5" rx="2.500" class="f-line"/>', '<rect x="2" y="7" width="22" height="9" rx="4.5" class="f-agent"/>']
  ];
  const big = (txt, x, y, w, cls = 'pl n', tc = 'l tw') => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-21" width="${w}" height="42" rx="21" class="${cls}"/><text y="7.5" class="${tc} mid">${txt}</text></g>`;
  const rng = n => Array.from({ length: n }, (_, i) => i);
  /* guide dots along the file card's flight: k values spaced evenly in distance (inverse of K.io) */
  const ARC = rng(20).map(i => { const v = .1 + i * .037; return v < .5 ? Math.cbrt(v / 4) : 1 - Math.cbrt(2 * (1 - v)) / 2; });

  PF.scene({
    id: 'decks', label: 'An animated deck is drawn in code: one slide on a timeline, 29 slides built by agents and checked, shipped as one HTML file that plays on a laptop', dur: 30,
    svg: (() => {
      const K = PF.K;
      const ico = (d, cls) => `<g class="${cls}" transform="translate(-13 -13) scale(1.0833)" fill="none">${d}</g>`;
      return `
  <rect width="1200" height="760" class="f-card"/>
  <g data-k="world">
    <!-- ================= ROOM 1: one slide on a timeline ================= -->
    <g transform="translate(205 340)"><g data-e="lay">
      <rect x="-96" y="-109" width="200" height="230" rx="18" class="sh"/><rect x="-100" y="-115" width="200" height="230" rx="18" class="cd"/>
      <text x="-78" y="-74" class="l">Layers</text>
      ${rng(3).map(i => `<g transform="translate(0 ${-30 + i * 50})">${K.icon(['phone', 'card', 'user'][i], -64, 0, 26)}
        <rect x="-40" y="-4" width="74" height="8" rx="4" class="f-line"/><rect data-a="lbar" x="-40" y="-4" width="0" height="8" rx="4" class="f-agent2"/>
        <circle data-a="lst" cx="64" r="8" class="f-line"/></g>`).join('')}
    </g></g>
    <g transform="translate(995 340)"><g data-e="crvc">
      <rect x="-96" y="-109" width="200" height="230" rx="18" class="sh"/><rect x="-100" y="-115" width="200" height="230" rx="18" class="cd"/>
      <text x="-78" y="-74" class="l">f(t)</text>
      <path d="M-70 -44V82H76" class="lg"/>
      <line data-e="crvh" x1="-70" x2="-70" y1="82" y2="82" class="lg dash"/><line data-e="crvv" x1="-70" x2="-70" y1="82" y2="82" class="lg dash"/>
      <path data-e="crv" d="M-70 82C-20 82 0 -40 76 -40" class="ln"/>
      <circle data-k="crvdot" r="7" class="f-live"/>
    </g></g>
    <g data-k="slide"><g data-e="slideIn">
      <rect x="-235" y="-128" width="480" height="270" rx="16" class="sh"/><rect x="-240" y="-135" width="480" height="270" rx="16" class="cd"/>
      ${objs('o', 'ln', 'l2')}
    </g></g>
    <g data-e="tl">
      <path data-e="tlline" d="M${TL.x} ${TL.y}H${TL.x + TL.w}" class="li"/>
      ${rng(21).map(i => `<path data-a="tk" d="M${TL.x + i * 35} ${TL.y - 4}v${i % 5 ? -7 : -13}" class="lg"/>`).join('')}
      ${WIN.map((w, i) => `<rect x="${TL.x + TL.w * w[0]}" y="${604 + i * 14}" width="${TL.w * (w[1] - w[0])}" height="8" rx="4" class="f-tint"/><rect data-a="lane" x="${TL.x + TL.w * w[0]}" y="${604 + i * 14}" width="0" height="8" rx="4" class="f-agent2"/>`).join('')}
      ${[.04, .36, .66, .94].map(p => `<g transform="translate(${TL.x + TL.w * p} ${TL.y})"><path data-a="kf" d="M0 -8L8 0L0 8L-8 0z" class="f-grey" style="stroke:var(--night);stroke-width:1.5"/></g>`).join('')}
      <g transform="translate(150 ${TL.y})">
        <rect x="-24" y="-22" width="54" height="54" rx="16" class="sh"/><rect x="-27" y="-27" width="54" height="54" rx="16" class="tl"/>
        <g data-e="mPlay">${ico('<path d="M8 5l12 7-12 7z"/>', 'ic')}</g>
        <g data-e="mRew">${ico('<path d="M11 6l-8 6 8 6zM21 6l-8 6 8 6z"/>', 'ica')}</g>
        <g data-e="mPause">${ico('<path d="M8 5v14M16 5v14"/>', 'icg')}</g>
      </g>
      <g data-k="ph">
        <circle data-e="phring" cy="-30" r="14" class="la"/>
        <path d="M0 -20V64" class="la"/><path d="M-11 -41h22v13l-11 10-11-10z" class="f-live"/>
      </g>
      <g data-k="ro"><rect x="-56" y="-19" width="112" height="38" rx="19" class="pl k"/><text data-e="rot" y="7.5" class="l tw mid">t = 0.00</text></g>
    </g>
    <g data-k="cur"><circle data-e="curring" cx="3" cy="4" r="16" class="la"/><path d="M0 0V27l7-6 5 12 6-3-5-11h9z" class="f-ink" style="stroke:var(--night);stroke-width:1.6;stroke-linejoin:round"/></g>

    <!-- ================= ROOM 2: filmstrip of 29, agents, checker ================= -->
    ${rng(3).map(r => `<g transform="translate(1900 ${235 + r * 85})"><g data-a="band">
      <rect x="-548" y="-37" width="1096" height="74" rx="14" class="f-tint"/>
      <path d="M-531 -31H531M-531 31H531" style="stroke:var(--card);stroke-width:5;stroke-dasharray:10 17;fill:none"/></g></g>`).join('')}
    <g transform="translate(${slot(29)[0]} ${slot(29)[1]})"><circle data-e="sealb" r="6" class="ld"/><g data-e="seal"><circle r="21" class="f-done"/><path d="M-9 0l6 6 12-13" class="lw"/></g></g>
    ${rng(N).map(i => `<g data-k="th"><rect data-a="thr" x="-46" y="-26" width="92" height="52" rx="8" class="cd"/>
      ${TH[i ? 1 + (i * 5) % 3 : 0].map(pp => `<g data-a="thp">${pp}</g>`).join('')}
      <g transform="translate(36 -22)"><g data-a="tht"><circle r="10" class="f-done" style="stroke:var(--night);stroke-width:1.5"/><path d="M-4.5 0l3 3 6-6.500" class="lw"/></g></g></g>`).join('')}
    <g transform="translate(1560 0)"><g data-e="st1"><text data-e="c29" x="0" y="610" class="num mid">0</text><text x="0" y="642" class="l t2 mid">slides</text></g></g>
    <g transform="translate(1900 0)"><g data-e="st2"><text x="0" y="566" class="l t2 mid">about</text><text data-e="mins" x="0" y="610" class="num mid">0 min</text><text x="0" y="642" class="l t2 mid">of animation</text></g></g>
    <g transform="translate(2240 0)"><g data-e="st3"><text data-e="chk" x="0" y="610" class="num mid">0 / 29</text><text x="0" y="642" class="l t2 mid">checked</text></g></g>
    <g transform="translate(1900 492)"><g data-e="tray"><rect x="-506" y="-25" width="1012" height="50" rx="25" class="f-tint"/></g></g>
    ${rng(N).map(() => `<g data-k="ag"><rect x="-14" y="-14" width="28" height="28" rx="9" class="f-agent" style="stroke:var(--night);stroke-width:1.5"/>${K.icon('robot', 0, 0, 19, 'icw')}</g>`).join('')}
    <g data-k="scan"><path d="M0 190V452" class="ln"/><path d="M0 190V452" style="stroke:var(--agent);stroke-width:12;stroke-linecap:round" opacity=".08"/>
      <circle cy="172" r="19" class="f-agent"/>${K.icon('search', 0, 172, 21, 'icw')}</g>

    <!-- ================= ROOM 3: laptop ================= -->
    <g transform="translate(3200 178)"><g data-e="band3"><rect x="-526" y="-22" width="1052" height="44" rx="13" class="f-tint"/></g></g>
    ${rng(N).map(i => `<g transform="translate(${s3(i)} 178)"><g data-a="s3"><rect x="-15" y="-10" width="30" height="20" rx="4.5" class="cd"/><rect x="-9" y="-4" width="${8 + (i * 7) % 9}" height="3.5" rx="1.7" class="f-agent2"/><rect x="-9" y="2" width="${6 + (i * 5) % 11}" height="3.5" rx="1.7" class="f-line"/></g></g>`).join('')}
    <g data-k="s3hi"><rect x="-19" y="-14" width="38" height="28" rx="8" class="la"/></g>
    <g transform="translate(${LAP[0]} ${LAP[1]})">
      <circle data-e="lburst" r="6" class="ln"/>
      <g data-e="lap">
        <path d="M-282 150h576l-22 22h-532z" class="sh"/>
        <rect x="-226" y="-141" width="452" height="284" rx="18" class="f-graph" style="stroke:var(--grey);stroke-width:1.5"/>
        <rect x="-212" y="-127" width="424" height="254" rx="8" class="f-tint"/>
        <path d="M-180 -60h90M-180 -40h150M-180 -20h120" class="lg dash"/>
        <path d="M-290 143h580l-20 20a8 8 0 0 1-6 3h-528a8 8 0 0 1-6-3z" class="cd"/><rect x="-44" y="143" width="88" height="8" rx="4" class="f-line"/>
        <g data-e="scron">
          <rect x="-212" y="-127" width="424" height="254" rx="8" class="f-night"/>
          <g transform="translate(0 -10) scale(.8)">${objs('m', 'li', 'l2')}<circle data-k="mdot" r="5" class="f-live"/><circle data-k="mdot" r="5" class="f-live"/></g>
          <rect x="-190" y="104" width="380" height="5" rx="2.5" class="f-ink" opacity=".2"/><rect data-e="mprog" x="-190" y="104" width="0" height="5" rx="2.5" class="f-live"/>
        </g>
        <g data-e="mplay"><circle r="38" class="f-live"/><path d="M-11 -17l28 17-28 17z" class="f-night"/></g>
        <circle data-e="lapcam" cy="-134" r="2.6" class="f-agent2"/>
      </g>
    </g>
    <g transform="translate(2762 0)"><g data-e="sL"><text data-e="f29" y="376" class="num mid">0</text><text y="408" class="l t2 mid">slides</text></g></g>
    <g transform="translate(3638 0)"><g data-e="sR"><text y="330" class="l t2 mid">about</text><text data-e="f15" y="376" class="num mid">0 min</text><text y="408" class="l t2 mid">of animation</text></g></g>
    <g data-e="fpill">${big('One HTML file', 3200, 588, 216)}</g>
    <path data-e="tl3" d="M${TL3.x} ${TL3.y}H${TL3.x + TL3.w}" class="li"/>
    ${rng(21).map(i => `<path data-a="tk3" d="M${TL3.x + i * 40} ${TL3.y - 4}v${i % 5 ? -7 : -13}" class="lg"/>`).join('')}
    <g data-k="ph3"><circle data-e="ph3ring" cy="-25" r="10" class="la"/><path d="M0 -16V22" class="la"/><path d="M-9 -34h18v11l-9 8-9-8z" class="f-live"/></g>

    ${ARC.map(a => { const p = K.hop(FOLD, [LAP[0], LAP[1] - 6], a, 80); return `<circle data-a="arc" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" class="f-agent2"/>`; }).join('')}
    <!-- the hero in its last form: one HTML file -->
    <circle data-e="fburst" cx="${FOLD[0]}" cy="${FOLD[1]}" r="6" class="ln"/>
    <g data-k="file">
      <path d="M-55 -73h84l36 36v124h-120z" class="sh"/>
      <path d="M-60 -80h84l36 36v124h-120z" style="fill:var(--tint);stroke:var(--agent);stroke-width:2.2;stroke-linejoin:round"/>
      <path d="M24 -80v36h36" class="ln"/>
      ${K.icon('code', -4, -12, 52)}
      <rect x="-42" y="38" width="24" height="15" rx="4" class="f-agent2"/><rect x="-12" y="38" width="24" height="15" rx="4" class="f-agent2"/><rect x="18" y="38" width="24" height="15" rx="4" class="f-agent"/>
      ${big('One HTML file', 0, 118, 206)}
    </g>
  </g>
  <!-- captions stay put -->
  <g data-e="capA"><text x="60" y="78" class="xl">Every frame is a function of time</text><text x="60" y="116" class="l tg">Drag the playhead back and it un-draws</text></g>
  <g data-e="capB"><text x="60" y="78" class="xl">One agent builds each slide</text><text x="60" y="116" class="l tg">Then a checker passes over all 29</text></g>
  <g data-e="capC"><text x="60" y="78" class="xl">The whole deck ships as one file</text><text x="60" y="116" class="l tg">It plays in a browser and seeks to any frame</text></g>`;
    })(),

    init(E, K) {
      const k = E.k = {};
      E.svg.querySelectorAll('[data-k]').forEach(n => { const a = n.getAttribute('data-k'); (k[a] || (k[a] = [])).push(n); });
      ['od', 'of', 'md', 'mf'].forEach(g => E.A[g].forEach(e => { e._w = e.getAttribute('data-w').split(',').map(Number); }));
      /* measure every drawn stroke while it is still rendered */
      E.A.od.concat(E.A.md, [E.crv, E.tlline, E.tl3]).forEach(e => K.draw(e, 0));
      K.at(E.crv, 0); K.at(E.A.md[3], 0); K.at(E.A.md[6], 0);
    },

    frame(t, now, E, K) {
      const { seg, io, lerp, setA, setS, clamp } = K, k = E.k, C = K.C;
      const q2 = v => Math.round(clamp(v, 0, 1) * 100) / 100;
      const op = (e, v) => setS(e, 'opacity', q2(v));

      /* ---------- camera ---------- */
      const [cx, cy, cz] = K.camK(t, [600, 385, 1], [[.8, 2.6, 600, 400, 1.06], [9.2, 11.2, 1900, 380, 1, .07], [11.4, 19.4, 1900, 380, 1.03],
        [19.8, 21.2, 1900, 385, 1.14], [21.6, 23.6, 3200, 372, 1.04, .1], [26, 28.6, 3200, 380, 1]]);
      K.cam(k.world[0], cx, cy, cz);
      K.show(E.capA, K.win(t, .15, 9.5, .4, .4)); K.show(E.capB, K.win(t, 9.9, 21.4, .5, .4)); K.show(E.capC, seg(t, 21.9, 22.5));

      /* ---------- chapter 1: u is the slide's own time; everything on the slide reads only u ---------- */
      const u = seg(t, 1.7, 5.0) - .78 * io(seg(t, 5.7, 7.1)) + .78 * io(seg(t, 7.6, 8.8));
      const fwd = (t > 1.7 && t < 5) || (t > 7.6 && t < 8.8), rew = t > 5.7 && t < 7.1;
      const paint = (D, F, uu) => { D.forEach(e => K.draw(e, seg(uu, e._w[0], e._w[1]))); F.forEach(e => K.show(e, seg(uu, e._w[0], e._w[0] + .06))); };
      K.pop(E.slideIn, seg(t, .05, .5)); const out1 = 1 - seg(t, 8.9, 9.3);   /* side cards leave before the slide flies over them */
      K.pop(E.lay, seg(t, .25, .7) * out1); K.pop(E.crvc, seg(t, .4, .85) * out1);
      const gone = t >= 11.1;
      setS(k.slide[0], 'display', gone ? 'none' : '');
      if (!gone) {
        paint(E.A.od, E.A.of, u);
        const kh = seg(t, 9.3, 11.1), p = K.hop(SL, slot(0), kh, -30);
        K.put(k.slide[0], p[0], p[1], lerp(1, .192, io(kh)), Math.sin(Math.PI * kh) * -5);
      }
      WIN.forEach((w, i) => { const kk = seg(u, w[0], w[1]);
        setA(E.A.lbar[i], 'width', Math.round(74 * kk)); setA(E.A.lane[i], 'width', Math.round(TL.w * (w[1] - w[0]) * kk * 2) / 2);
        setA(E.A.lst[i], 'class', kk <= 0 ? 'f-line' : kk < 1 ? 'f-live' : 'f-agent');
        setA(E.A.lst[i], 'r', kk > 0 && kk < 1 ? (7.5 + Math.sin(now * 9) * 1.5).toFixed(1) : 8); });
      [.04, .36, .66, .94].forEach((p, i) => setA(E.A.kf[i], 'class', u >= p ? 'f-agent' : 'f-grey'));
      K.draw(E.crv, seg(t, 1.0, 1.6));
      const cp = u <= 0 ? (E._cp0 || (E._cp0 = K.at(E.crv, 0))) : u > .999999 ? (E._cp1 || (E._cp1 = K.at(E.crv, 1))) : K.at(E.crv, u);   /* u rests at 0 or 1 for most of the film */ K.put(k.crvdot[0], cp.x, cp.y); op(k.crvdot[0], seg(t, 1.5, 1.7));
      setA(E.crvh, 'x2', cp.x.toFixed(1)); setA(E.crvh, 'y1', cp.y.toFixed(1)); setA(E.crvh, 'y2', cp.y.toFixed(1));
      setA(E.crvv, 'x1', cp.x.toFixed(1)); setA(E.crvv, 'x2', cp.x.toFixed(1)); setA(E.crvv, 'y1', cp.y.toFixed(1));
      K.show(E.tl, seg(t, .3, .5)); K.draw(E.tlline, seg(t, .3, 1.2));
      K.stag(E.A.tk, t, .45, .035, .2, K.show);
      K.show(E.mPlay, fwd ? 1 : 0); K.show(E.mRew, rew ? 1 : 0); K.show(E.mPause, fwd || rew ? 0 : 1);
      const phx = TL.x + TL.w * u;
      K.put(k.ph[0], phx, TL.y); op(k.ph[0], seg(t, 1.2, 1.5));
      K.burst(E.phring, (now * .9) % 1, 10, 24);
      K.put(k.ro[0], phx, 524); op(k.ro[0], seg(t, 1.3, 1.6)); K.text(E.rot, 't = ' + u.toFixed(2));
      const ca = io(seg(t, 5.1, 5.65)) * (1 - io(seg(t, 7.2, 7.75)));
      K.put(k.cur[0], lerp(1010, phx - 2, ca), lerp(700, TL.y - 32, ca) - Math.sin(Math.PI * ca) * 24); op(k.cur[0], K.win(t, 5.0, 7.9, .2, .25));
      op(E.curring, t > 5.65 && t < 7.2 ? .5 + .4 * Math.sin(now * 10) : 0);

      /* ---------- chapter 2: filmstrip of 29, agent wave, checker ---------- */
      K.stag(E.A.band, t, 9.9, .2, .7, (e, kk) => K.rise(e, kk * (1 - seg(t, 20.2, 20.7)), 16));
      K.rise(E.st1, seg(t, 10.5, 11.0), 14); K.count(E.c29, 0, N, seg(t, 10.6, 12.5));
      K.rise(E.st2, seg(t, 13.4, 13.9), 14); K.count(E.mins, 0, 15, seg(t, 14.4, 17.2), v => Math.round(v) + ' min');
      K.rise(E.st3, seg(t, 16.6, 17.1), 14);
      const away = 1 - seg(t, 19.75, 20.15);
      K.rise(E.tray, seg(t, 12.1, 12.6) * away, 14);
      const sx = lerp(1340, 2460, seg(t, 17.1, 19.3));
      K.put(k.scan[0], sx, 0); op(k.scan[0], K.win(t, 16.8, 19.7, .3, .3));
      let nchk = 0;
      for (let i = 0; i < N; i++) {
        const S = slot(i), th = k.th[i], ag = k.ag[i], D = dock(i);
        const ka = i ? seg(t, 10.6 + i * .055, 11.0 + i * .055) : (gone ? 1 : 0);
        const h0 = 13.5 + i * .07, kh = seg(t, h0, h0 + .9), w = seg(t, h0 + .9, h0 + 1.8);
        const c0 = 17.1 + (S[0] - 1340) / 1120 * 2.2, kc = seg(t, c0, c0 + .35);
        const kf = seg(t, 19.9 + i * .02, 20.65 + i * .02), e = io(kf);
        if (t >= c0) nchk++;
        K.put(th, lerp(S[0], FOLD[0], e), lerp(S[1], FOLD[1], e), (.7 + .3 * K.back(ka)) * (1 - .7 * e));
        op(th, Math.min(1, ka * 2) * (1 - seg(kf, .7, 1)));
        const r = E.A.thr[i], work = kh >= 1 && w < 1;
        setS(r, 'stroke', kc > 0 ? C.done : work ? C.live : (w >= 1 || !i) ? C.agent2 : C.grey);
        setS(r, 'strokeWidth', work || kc > 0 ? 2.2 : 1.5); setS(r, 'strokeDasharray', kh >= 1 || !i ? 'none' : '4 5');
        for (let j = 0; j < 3; j++) K.pop(E.A.thp[i * 3 + j], i ? seg(w, j * .28, j * .28 + .4) : 1);
        K.pop(E.A.tht[i], kc);
        /* its agent: pops in the dock, hops to the slide, bobs while it works, leaves when the tick lands */
        const kd = seg(t, 12.5 + i * .03, 12.85 + i * .03), tg = [S[0] + 32, S[1] + 14], p = K.hop(D, tg, kh, 26 + (i % 3) * 14);
        /* once its slide is ticked it hops back to the dock */
        const kr = seg(t, c0 + .1, c0 + .65), pr = kr > 0 ? K.hop(tg, D, kr, 30) : p;
        K.put(ag, pr[0], pr[1] + (work ? Math.sin(now * 9 + i) * 2 : 0), .6 + .4 * K.back(kd), work ? Math.sin(now * 7 + i) * 6 : 0);
        op(ag, Math.min(1, kd * 2) * away);
      }
      K.text(E.chk, nchk + ' / 29'); setA(E.chk, 'class', 'num mid' + (nchk >= N ? ' td' : ''));
      K.pop(E.seal, seg(t, 19.35, 19.8) * (1 - seg(t, 20.0, 20.4))); K.burst(E.sealb, seg(t, 19.4, 20.1), 20, 54);

      /* ---------- chapter 3: one HTML file lands on a laptop and plays ---------- */
      const kp = seg(t, 20.7, 21.2), kh = seg(t, 21.7, 23.5), ks = seg(t, 23.55, 24.15);
      const fp = K.hop(FOLD, [LAP[0], LAP[1] - 6], kh, 80);
      K.put(k.file[0], fp[0], fp[1] + (kp >= 1 && kh <= 0 ? Math.sin(now * 2.4) * 3 : 0), (.5 + .5 * K.back(kp)) * lerp(1, .8, io(kh)) * (1 - .8 * io(ks)), Math.sin(Math.PI * kh) * 7);
      op(k.file[0], Math.min(1, kp * 2) * (1 - seg(ks, .2, .7)));
      K.burst(E.fburst, seg(t, 20.75, 21.6), 50, 170);
      K.pop(E.lap, seg(t, 21.8, 22.3));
      K.burst(E.lburst, seg(t, 23.8, 24.7), 120, 225);
      E.A.arc.forEach((e, i) => op(e, seg(t, 21.15 + i * .028, 21.35 + i * .028) * clamp((ARC[i] - kh - .02) * 30, 0, 1)));
      K.show(E.scron, seg(t, 23.9, 24.3));
      /* the film on the laptop is driven by t (not the wall clock), so it seeks and always ends complete */
      const loc = seg(t, 24.2, 28.8), um = seg(loc, .02, .9);
      paint(E.A.md, E.A.mf, um);
      setA(E.mprog, 'width', Math.round(380 * loc));
      /* ambient: a gold dot keeps riding each connector once it is drawn */
      [[3, .37], [6, .68]].forEach(([wi, at], j) => { if (um >= at) { const pt = K.at(E.A.md[wi], (now * .55 + j * .5) % 1); K.put(k.mdot[j], pt.x, pt.y); }
        op(k.mdot[j], um >= at ? .5 + .5 * Math.sin(Math.PI * ((now * .55 + j * .5) % 1)) : 0); });
      K.pop(E.mplay, K.win(t, 24.0, 24.9, .35, .3));
      op(E.lapcam, .5 + .5 * Math.sin(now * 3));
      K.rise(E.fpill, seg(t, 24.6, 25.2), 14);
      K.rise(E.band3, seg(t, 24.5, 25.1), 12);
      K.stag(E.A.s3, t, 24.8, .05, .35, K.pop);
      const hi = Math.min(N - 1, Math.floor(loc * N));
      K.put(k.s3hi[0], s3(hi), 178); op(k.s3hi[0], seg(t, 25.5, 25.8) * (.75 + .25 * Math.sin(now * 5)));
      K.draw(E.tl3, seg(t, 24.6, 25.4)); K.stag(E.A.tk3, t, 24.7, .035, .2, K.show);
      K.put(k.ph3[0], TL3.x + TL3.w * loc, TL3.y); op(k.ph3[0], seg(t, 25.3, 25.6)); K.burst(E.ph3ring, (now * .9) % 1, 8, 20);
      K.rise(E.sL, seg(t, 26.8, 27.4), 14); K.count(E.f29, 0, N, seg(t, 26.9, 27.8));
      K.rise(E.sR, seg(t, 27.4, 28.0), 14); K.count(E.f15, 0, 15, seg(t, 27.5, 28.4), v => Math.round(v) + ' min');
    }
  });
})();
