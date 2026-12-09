/* CARD CHECK. An operator signs in, 13 simulated cards are slotted into a hub, each is written
   and read back, one is rejected, and every result waits in an offline outbox until the sheet
   is reachable. Hero object: the middle card (gold), then its log line, then its sheet row.
   Rooms (world x): 1 sign-in window 150..690 | 2 hub 1090..1910 + reject tray 2010 |
   3 outbox 2200, cloud 2340, sheet 2440..2740, mail 2660. */
(() => {
  const N = 13, HERO = 6, BAD = 10, CY = 375, RC = 2 * Math.PI * 15;
  const X = i => 1140 + i * 60;
  const DEAL = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 6];          /* dealing order, hero last */
  const dealT = i => i === HERO ? [9.3, 10.4] : [6.2 + DEAL.indexOf(i) * .25, 6.95 + DEAL.indexOf(i) * .25];
  const ST = [10.6, 10.7, 10.8, 10.9, 11.0, 11.1, 11.6, 11.2, 11.3, 11.4, 10.9, 11.5, 11.7];
  const FIN = [14.2, 15.4, 13.6, 17.0, 14.8, 18.6, 16.0, 15.0, 19.2, 13.9, 21.38, 16.6, 18.0];
  const FAIL = 17.4, EJ = [17.9, 19.1], TRAY = [2010, 506];
  const CH = [6, 12, 11, 10, 9, 8, 7, 5, 4, 3, 2, 1, 0];             /* log lines: hero leads */
  const chipT = n => n === 0 ? [20.5, 22.2] : [21.5 + (n - 1) * .2, 22.6 + (n - 1) * .2];
  const FL = 26.2, FG = .24, leaveT = n => FL + n * FG, landT = n => leaveT(n) + 1.0;
  const SD = 'M-23 -25a6 6 0 0 1 6-6h28l12 12v44a6 6 0 0 1-6 6h-34a6 6 0 0 1-6-6z';
  const CLOUD = 'M-62 30a30 30 0 0 1 2-60a42 42 0 0 1 80-14a34 34 0 0 1 36 74z';
  const CAPS = [[.4, 4.4, 'An operator signs in'], [4.9, 10.5, 'Demo mode: 13 simulated cards'],
    [10.9, 20.2, 'Each card is written, then read back'], [20.7, 25.1, 'Offline: results wait in the outbox'],
    [25.5, 32.4, 'Back online: the sheet fills row by row']];
  const fan = i => { const a = (i - 6) * 7.5 * Math.PI / 180; return [1500 + Math.sin(a) * 150, 322 - Math.cos(a) * 150, (i - 6) * 7.5]; };

  PF.scene({
    id: 'cardcheck', label: 'An operator signs in, thirteen memory cards are checked at once, and every result reaches a sheet through an offline outbox', dur: 36.5,
    svg: (() => {
      const K = PF.K, R = n => Array.from({ length: n }, (_, i) => i);
      const card = i => `<g data-a="cg"><g data-a="card">
        <path d="${SD}" transform="translate(3 4)" class="sh"/>
        <path d="${SD}" class="cd" style="stroke:var(--agent);stroke-width:1.8"/>
        <rect x="-26" y="-9" width="5" height="11" rx="2" class="f-agent"/>
        <rect data-a="clab" x="-15" y="-15" width="32" height="25" rx="5" class="f-tint"/>
        <rect x="-10" y="-8" width="16" height="3.5" rx="1.7" class="barw"/><rect x="-10" y="-1" width="22" height="3.500" rx="1.7" class="barw"/>
        ${R(5).map(j => `<rect x="${-15 + j * 7}" y="16" width="4" height="10" rx="1.5" class="f-line"/>`).join('')}
        <g data-a="cmark"><circle cx="-17" cy="-27" r="10.5" class="${i === BAD ? 'f-live' : 'f-done'}"/>
          <path d="${i === BAD ? 'M-21 -31l8 8M-13 -31l-8 8' : 'M-22 -27l3.500 3.500 7-7.500'}" class="lw" style="stroke-width:2"/></g>
      </g></g>`;
      const slot = i => `<g transform="translate(${X(i)} 440)">
        <circle data-a="rb" r="15" class="lg" style="stroke-width:3.500;stroke:var(--line)"/>
        <g transform="rotate(-90)"><circle data-a="ring" r="15" class="ln" style="stroke-width:3.500;stroke-dasharray:${RC.toFixed(2)}"/></g>
        <circle data-a="led" r="4.500" class="f-grey"/>
        <path d="M0 20v20" class="l2"/><circle data-a="stub" cy="38" r="2.600" class="f-agent"/></g>`;
      const row = n => `<g transform="translate(2440 ${282 + n * 29})"><g data-a="row">
        <rect data-a="rfl" x="4" y="-12" width="292" height="24" rx="6" class="f-live"/>
        <circle cx="20" r="5" class="${CH[n] === BAD ? 'f-live' : 'f-done'}"/>
        <rect x="46" y="-3" width="${52 + (n * 7) % 12}" height="6" rx="3" class="bar2"/><rect x="122" y="-3" width="${44 + (n * 5) % 16}" height="6" rx="3" class="f-line"/>
        <rect x="200" y="-3" width="38" height="6" rx="3" class="f-line"/>
        <path d="${CH[n] === BAD ? 'M270 -5l10 10M280 -5l-10 10' : 'M269 0l4.500 4.500 8-9'}" class="${CH[n] === BAD ? 'la' : 'ld'}"/></g></g>`;
      const chip = n => `<g data-a="chip"><rect x="-63" y="-6.500" width="126" height="13" rx="6.500" class="cd"${n === 0 ? ' style="stroke:var(--live);stroke-width:2"' : ''}/>
        <circle cx="-53" r="3.500" class="${CH[n] === BAD ? 'f-live' : 'f-done'}"/><rect x="-44" y="-2" width="50" height="4" rx="2" class="bar2"/><rect x="12" y="-2" width="38" height="4" rx="2" class="f-line"/></g>`;
      return `
  <rect width="1200" height="760" class="f-card"/>
  <g data-e="world">
    <!-- ROOM 1: the desktop window -->
    <g transform="translate(420 380)"><g data-e="win">
      <rect x="-264" y="-187" width="540" height="390" rx="24" class="sh"/><rect x="-270" y="-195" width="540" height="390" rx="24" class="cd"/>
      <path d="M-270 -145v-26a24 24 0 0 1 24-24h492a24 24 0 0 1 24 24v26z" class="f-tint"/>
      <circle cx="-242" cy="-170" r="6" class="f-agent"/><circle cx="-222" cy="-170" r="6" class="f-grey"/><circle cx="-202" cy="-170" r="6" class="f-agent2"/>
      <text x="-176" y="-162" class="l">Card check</text><path d="M214 -170h14M236 -176h12v12h-12z" class="lg"/>
      <g transform="translate(-180 -30)"><g data-e="av"><circle r="52" class="f-tint"/><path d="M-32 34a32 32 0 0 1 64 0z" class="f-agent2"/>
        <circle cy="-12" r="17" fill="${K.C.skin}"/><path d="M-17 -14a17 17 0 0 1 34 0q-17 -10 -34 0z" class="f-hair"/></g></g>
      <g data-e="avb">${K.bars(-222, 42, [84, 60], 14, 6, 'f-line')}</g>
      <g data-e="f1"><text x="-100" y="-108" style="font-size:20px" class="t2">Name</text>
        <rect data-e="f1r" x="-100" y="-98" width="330" height="44" rx="12" class="cd"/>
        <rect data-e="n1" x="-84" y="-81" width="0" height="10" rx="5" class="f-ink"/><rect data-e="n2" x="-6" y="-81" width="0" height="10" rx="5" class="f-ink"/>
        <path data-e="car" d="M0 -88v24" class="ln"/></g>
      <g data-e="f2"><text x="-100" y="-22" style="font-size:20px" class="t2">Mobile</text>
        <rect data-e="f2r" x="-100" y="-12" width="330" height="44" rx="12" class="cd"/>
        ${R(10).map(j => `<circle data-a="dg" cx="${-80 + j * 18 + (j > 4 ? 10 : 0)}" cy="10" r="5" class="f-ink"/>`).join('')}</g>
      <g transform="translate(65 86)"><g data-e="btn"><rect data-e="btnr" x="-165" y="-24" width="330" height="48" rx="24" class="f-agent"/>
        <text data-e="btnt" y="7.500" class="mid tw b" style="font-size:21px">Sign in</text>
        <g data-e="btnk"><path d="M-74 0l6 6 11-12" class="lw"/></g></g></g>
      <g data-e="stat">${K.icon('shield', -86, 150, 26, 'icd')}${K.bars(-62, 141, [150], 12, 6, 'f-line')}${K.bars(-62, 154, [96], 12, 6, 'f-line')}</g>
    </g></g>
    <circle data-e="clk" cx="560" cy="470" r="6" class="la"/>
    <g data-e="cur"><path d="M0 0v24l6.500-5.500 4.500 10 5-2.300-4.500-9.700h8.500z" class="f-ink" style="stroke:var(--night);stroke-width:1.5"/></g>
    <!-- cable from the PC to the hub -->
    <path data-e="cable" d="M690 430C830 430 850 580 960 580S1030 446 1090 446" class="li" style="stroke-width:5"/>
    ${R(4).map(j => `<circle data-a="cdot" r="5" class="${j % 2 ? 'f-agent2' : 'f-live'}" style="stroke:var(--night);stroke-width:1.500"/>`).join('')}
    <!-- ROOM 2: hub back, cards, hub front -->
    <g transform="translate(1500 446)"><g data-e="hubb"><rect x="-404" y="-48" width="820" height="108" rx="24" class="sh"/>
      <rect x="-410" y="-62" width="820" height="40" rx="16" class="f-night"/></g></g>
    <g transform="translate(${TRAY[0]} 510)"><g data-e="rtb"><rect x="-62" y="-36" width="124" height="70" rx="14" class="f-card"/></g></g>
    ${R(N).map(card).join('')}
    <g transform="translate(1500 446)"><g data-e="hub"><rect x="-410" y="-49" width="820" height="103" rx="22" class="cd" style="stroke:var(--agent);stroke-width:1.8"/>
      <rect x="-430" y="-12" width="26" height="24" rx="6" class="f-ink"/>
      <circle data-e="pwr" cx="-384" cy="-28" r="4" class="f-done"/><path d="M-388 34H388" class="l2"/></g></g>
    ${R(N).map(i => `<g data-a="slot">${slot(i)}</g>`).join('')}
    ${R(6).map(j => `<circle data-a="bdot" cy="480" r="3.600" class="${j % 2 ? 'f-agent2' : 'f-live'}"/>`).join('')}
    <g transform="translate(1100 548)"><g data-e="demo"><rect data-e="dtr" width="54" height="28" rx="14" class="f-grey"/><circle data-e="dkn" cx="14" cy="14" r="10" class="f-ink" style="stroke:var(--night);stroke-width:1.5"/>
      <text x="68" y="24" style="font-size:28px" class="b">Demo mode</text></g></g>
    <g transform="translate(${TRAY[0]} 510)"><g data-e="rtf"><path d="M-62 12v8a14 14 0 0 0 14 14h96a14 14 0 0 0 14-14v-8z" class="f-tint"/>
      <path d="M-62 -36v56a14 14 0 0 0 14 14h96a14 14 0 0 0 14-14v-56" class="lg" style="stroke:var(--ink2);stroke-width:2"/>
      <text y="80" class="mid b" style="font-size:34px">Reject</text></g></g>
    ${R(N).map(i => `<circle data-a="cb" cx="${X(i)}" cy="${CY - 6}" r="6" class="${i === BAD ? 'la' : 'ld'}"/>`).join('')}
    <circle data-e="hb" cx="${X(HERO)}" cy="${CY}" r="6" class="la"/>
    <!-- hero call-out: memory blocks written, then read back -->
    <g data-e="callf"><g transform="translate(1500 262)"><g data-e="call">
      <rect x="-126" y="-44" width="260" height="94" rx="14" class="sh"/>
      <path d="M-116 -50h232a14 14 0 0 1 14 14v66a14 14 0 0 1-14 14h-104l-12 13-12-13h-104a14 14 0 0 1-14-14v-66a14 14 0 0 1 14-14z" class="cd"/>
      <text data-e="ctx" x="-112" y="-22" class="b" style="font-size:15px">Write</text>
      <g data-e="cok"><circle cx="104" cy="-27" r="11" class="f-done"/><path d="M99 -27l3.500 3.500 7-7.500" class="lw" style="stroke-width:2"/></g>
      ${R(16).map(j => `<rect data-a="cell" x="${-112 + j * 14.2}" y="-8" width="11" height="22" rx="3" class="f-line"/>`).join('')}
      <path data-e="head" d="M-5 24l5-6 5 6z" class="f-ink"/>
    </g></g></g>
    <!-- ROOM 3: outbox, cloud, sheet -->
    <g transform="translate(2200 450)"><g data-e="obb"><rect x="-83" y="-152" width="176" height="218" rx="16" class="sh"/><rect x="-88" y="-160" width="176" height="218" rx="16" class="f-card"/></g></g>
    <path data-e="w1o" d="M2288 470C2340 470 2340 380 2340 200" class="lg dash"/>
    <path data-e="w1" d="M2288 470C2340 470 2340 380 2340 200" class="ln"/>
    <path data-e="w2" d="M2412 172C2456 172 2480 172 2480 190" class="ln"/>
    <circle data-e="retry" r="5" class="f-live"/>
    <g transform="translate(2340 156)">
      <g data-e="cl0"><path d="${CLOUD}" class="lg dash" style="fill:var(--tint);stroke-width:2"/><path d="M-30 26l54-66" class="lg" style="stroke-width:2.500"/></g>
      <g data-e="cl1f"><path d="${CLOUD}" class="f-tint"/></g><path data-e="cl1" d="${CLOUD}" class="ln" style="stroke-width:2.200"/>
      <g data-e="clok"><path d="M-16 -4l10 10 20-22" class="ld" style="stroke-width:3.500"/></g>
      <g transform="translate(46 34)"><g data-e="clx"><circle r="13" class="f-live"/><path d="M-5 -5l10 10M5 -5l-10 10" class="lw"/></g></g>
      <g transform="translate(0 -88)"><g data-e="off"><text class="mid b t2" style="font-size:34px">Offline</text></g></g>
      <g transform="translate(0 -88)"><g data-e="on"><text class="mid b td" style="font-size:34px">Online</text></g></g>
    </g>
    <g transform="translate(2590 420)"><g data-e="sheet">
      <rect x="-144" y="-222" width="300" height="460" rx="18" class="sh"/><rect x="-150" y="-230" width="300" height="460" rx="18" class="cd"/>
      <path d="M-150 -180v-32a18 18 0 0 1 18-18h264a18 18 0 0 1 18 18v32z" class="f-graph"/>
      ${K.icon('sheet', -124, -205, 28, 'ic')}<rect x="-100" y="-209" width="92" height="8" rx="4" class="bar2"/>
      <text data-e="rc" x="134" y="-193" class="b end" style="font-size:34px">0</text>
      <text y="282" class="mid b" style="font-size:34px">Google Sheet</text>
      <rect x="-150" y="-180" width="300" height="24" class="f-tint"/>${[-104, -28, 50].map((x, j) => `<rect x="${x}" y="-171" width="${[40, 52, 30][j]}" height="6" rx="3" class="f-grey"/>`).join('')}
      <path d="M-114 -180v410M-38 -180v410M40 -180v410M104 -180v410" class="lg" style="stroke:var(--line)"/>
      ${R(N + 1).map(r => `<path d="M-150 ${-153 + r * 29}h300" class="lg" style="stroke:var(--line);stroke-width:1"/>`).join('')}
    </g></g>
    ${R(N).map(row).join('')}
    <rect data-e="cellc" x="2444" y="270" width="292" height="24" rx="5" class="ln" style="stroke-width:1.600"/>
    ${R(N).map(chip).join('')}
    <g transform="translate(2200 450)"><g data-e="obf"><path d="M-88 38v6a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16v-6z" class="f-tint"/>
      <path d="M-88 -160v204a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16v-204" class="ln"/><path d="M-26 49h52" class="l2" style="stroke-width:4"/>
      <text y="118" class="mid b" style="font-size:34px">Outbox</text></g></g>
    <g transform="translate(2290 290)"><g data-e="obn"><circle data-e="obc" r="21" class="f-agent"/><text data-e="obt" y="8.500" class="mid tw b" style="font-size:24px">0</text>
      <g data-e="obk"><path d="M-9 0l6 6 12-13" class="lw" style="stroke-width:2.800"/></g></g></g>
    ${R(N).map(() => `<circle data-a="fd" r="6" class="f-live" style="stroke:var(--night);stroke-width:1.500"/>`).join('')}
    <circle data-e="sync" r="5" class="f-done" style="stroke:var(--night);stroke-width:1.500"/>
    ${R(3).map(() => `<path data-a="trail" d="M0 0h22" class="l2" style="stroke-width:3"/>`).join('')}
    <g transform="translate(2660 84)"><g data-e="envg"><rect x="-42" y="-29" width="84" height="58" rx="10" class="lg dash"/><path d="M-40 -24l40 30 40-30" class="lg dash"/></g></g>
    <g data-e="env"><g data-e="envi"><rect x="-39" y="-25" width="84" height="58" rx="10" class="sh"/><rect x="-42" y="-29" width="84" height="58" rx="10" class="cd" style="stroke:var(--agent);stroke-width:2"/>
      <path d="M-40 -24l40 30 40-30" class="ln"/><path d="M-40 26l26-24M40 26l-26-24" class="l2"/>
      <g data-e="envk"><circle cx="40" cy="-28" r="13" class="f-done"/><path d="M34 -28l4.500 4.500 8-9" class="lw"/></g></g></g>
    <g transform="translate(2644 166)"><g data-e="envl"><text data-e="envt" class="mid b t3" style="font-size:34px">Daily mail</text></g></g>
  </g>
  <!-- HUD: stays put while the camera moves -->
  <g data-e="hud"><text data-e="hn" x="60" y="92" class="num">0 / 13</text><text data-e="hl" x="62" y="124" class="l t2">cards in</text></g>
  ${CAPS.map(c => `<g data-a="cap"><text x="60" y="706" class="xl">${c[2]}</text></g>`).join('')}
  <g data-e="fin"><text x="60" y="78" class="xl">Demo run: 13 cards checked, every result logged</text></g>
  <g transform="translate(60 628)"><g data-e="tp"><rect x="4" y="7" width="520" height="92" rx="24" class="sh"/><rect width="520" height="92" rx="24" class="cd"/>
    <circle cx="48" cy="46" r="25" class="lg" style="stroke-width:3;stroke:var(--line)"/>
    <g data-e="tk"><circle cx="48" cy="46" r="25" class="f-done"/><path d="M36 46l8.500 8.500 16-18" class="lw" style="stroke-width:3.200"/></g>
    <text data-e="tn" x="88" y="62" class="num">0</text><text x="204" y="42" class="l">automated</text><text x="204" y="68" class="l">tests</text>
    ${R(40).map(j => `<rect data-a="td" x="${334 + (j % 10) * 17}" y="${17 + Math.floor(j / 10) * 16}" width="12" height="11" rx="3.500" class="f-line"/>`).join('')}
    <circle data-e="tkb" cx="48" cy="46" r="6" class="ld"/></g></g>`;
    })(),

    init(E, K) {
      /* groups driven by K.put / K.cam use plain SVG coordinates */
      [E.world, E.cur, E.env, ...E.A.cg, ...E.A.chip, ...E.A.trail, E.head].forEach(e => { e.style.transformBox = 'view-box'; e.style.transformOrigin = '0 0'; });
    },

    frame(t, now, E, K) {
      const { seg, win, io, ease, lerp, clamp, setA, setS, put, pop, rise, show } = K, A = E.A, PI = Math.PI;
      const cls = (e, c) => setA(e, 'class', c);
      const [cx, cy, cz] = K.camK(t, [420, 372, 1.28], [[4.4, 6.0, 1470, 385, .95, .06], [8.9, 10.2, 1500, 385, 1.2],
        [11.0, 12.4, 1500, 385, 2.0], [16.4, 17.4, 1585, 415, 1.08, .03], [20.4, 22.5, 2350, 385, .95, .06], [32.0, 34.0, 1915, 400, .66, .03]]);
      K.cam(E.world, cx, cy, cz);

      /* ---------- chapter 1: sign in ---------- */
      pop(E.win, seg(t, .1, .6)); pop(E.av, seg(t, .5, .95)); rise(E.avb, seg(t, .8, 1.3), 10);
      rise(E.f1, seg(t, .6, 1.1), 14); rise(E.f2, seg(t, .8, 1.3), 14); rise(E.stat, seg(t, 1.2, 1.7), 10);
      const w1 = 68 * seg(t, 1.35, 1.95), w2 = 96 * seg(t, 2.0, 2.65);
      setA(E.n1, 'width', Math.round(w1)); setA(E.n2, 'width', Math.round(w2));
      const typing1 = t > 1.25 && t < 2.75, typing2 = t >= 2.75 && t < 3.6, nd = Math.floor(clamp((t - 2.8) / .07, 0, 10));
      setS(E.f1r, 'stroke', typing1 ? K.C.agent : K.C.line); setS(E.f2r, 'stroke', typing2 ? K.C.agent : K.C.line);
      A.dg.forEach((d, j) => pop(d, seg(t, 2.8 + j * .07, 3.0 + j * .07)));
      const carX = typing1 ? (w2 > 0 ? -6 + w2 : -84 + w1) + 5 : -80 + nd * 18 + (nd > 5 ? 10 : 0) - 9;
      setA(E.car, 'transform', `translate(${Math.round(carX)} ${typing1 ? 0 : 86})`);
      setS(E.car, 'opacity', (typing1 || typing2) && Math.sin(now * 9) > -.3 ? 1 : 0);
      const ck = seg(t, 3.25, 3.75), cp = [lerp(700, 566, io(ck)), lerp(640, 480, io(ck))];
      put(E.cur, cp[0], cp[1]); setS(E.cur, 'opacity', win(t, 2.9, 4.5, .3, .3));
      const press = Math.sin(PI * seg(t, 3.75, 4.0)), okk = seg(t, 3.9, 4.35), ok = t >= 3.9;
      rise(E.btn, seg(t, 1.0, 1.5), 14);
      if (t >= 1.5) setS(E.btn, 'transform', `scale(${(1 - .05 * press).toFixed(3)})`);
      cls(E.btnr, ok ? 'f-done' : 'f-agent'); K.text(E.btnt, ok ? 'Signed in' : 'Sign in'); pop(E.btnk, okk);
      K.burst(E.clk, seg(t, 3.8, 4.5), 8, 70);

      /* ---------- hub, cable, dealing ---------- */
      K.draw(E.cable, seg(t, 4.3, 5.6));
      pop(E.hubb, seg(t, 5.0, 5.5)); pop(E.hub, seg(t, 5.0, 5.5));
      setS(E.pwr, 'opacity', .55 + .45 * Math.sin(now * 3));
      rise(E.demo, seg(t, 5.5, 6.0) * (1 - seg(t, 10.5, 10.9)), 10);
      const dk = ease(seg(t, 5.9, 6.3)); setA(E.dkn, 'cx', 14 + 26 * dk); cls(E.dtr, dk > .5 ? 'f-agent' : 'f-grey');
      const testing = t >= 10.6 && t < 19.2;
      let nIn = 0, nChk = 0;
      for (let i = 0; i < N; i++) {
        const hero = i === HERO, bad = i === BAD, F = fan(i), [a, b] = dealT(i), k = seg(t, a, b);
        /* pose: fan -> hop above the slot -> click down; the bad card is later ejected to the tray */
        let x = F[0], y = F[1], r = F[2], s = 1;
        if (k > 0) { const k1 = seg(k, 0, .7), k2 = seg(k, .7, 1), p = K.hop([F[0], F[1]], [X(i), CY - 44], k1, hero ? 70 : 34);
          x = p[0]; y = p[1] + 44 * K.back(k2); r = F[2] * (1 - io(k1)); s = hero ? 1 + .25 * Math.sin(PI * k1) : 1; }
        if (bad) { x += K.vib(seg(t, FAIL, FAIL + .5), 4) * (t >= FAIL ? 1 : 0);
          const e = seg(t, EJ[0], EJ[1]); if (e > 0) { const e1 = ease(seg(e, 0, .25)), e2 = seg(e, .25, 1), p = K.hop([X(i), CY - 44], TRAY, e2, 120);
            x = p[0]; y = e2 > 0 ? p[1] : CY - 44 * e1; r = lerp(0, 442, io(e2)); } }
        put(A.cg[i], x, y, s, r); pop(A.card[i], seg(t, 5.5 + i * .04, 5.9 + i * .04));
        if (k >= 1) nIn++;
        const failed = bad && t >= FAIL, done = !bad && t >= FIN[i], act = t >= ST[i] && !done && !failed;
        if (done || failed) nChk++;
        const p = Math.min(seg(t, ST[i], FIN[i]), bad ? .62 : 1);
        cls(A.clab[i], done ? 'f-done' : (hero || failed) ? 'f-live' : act ? 'f-agent2' : 'f-tint');
        pop(A.cmark[i], seg(t, bad ? FAIL : FIN[i], (bad ? FAIL : FIN[i]) + .45));
        /* slot: ring, LED, bus stub */
        pop(A.slot[i], seg(t, 5.12 + i * .04, 5.52 + i * .04));
        const emp = bad ? seg(t, EJ[0] + .2, EJ[0] + .7) : 0;
        setS(A.ring[i], 'strokeDashoffset', (RC * (1 - p)).toFixed(1)); setS(A.ring[i], 'visibility', p > 0 && emp < 1 ? 'visible' : 'hidden'); setS(A.ring[i], 'opacity', (1 - emp).toFixed(2));
        cls(A.ring[i], done ? 'ld' : (hero || failed) ? 'la' : 'ln');
        cls(A.led[i], done ? 'f-done' : emp >= 1 ? 'f-grey' : failed ? 'f-live' : act ? (hero ? 'f-live' : 'f-agent') : k >= 1 ? 'f-agent2' : 'f-grey');
        setS(A.led[i], 'opacity', act ? (.55 + .45 * Math.sin(now * 10 + i * 1.7)).toFixed(2) : emp >= 1 ? 1 : failed ? (.6 + .4 * Math.sin(now * 5)).toFixed(2) : done ? (.8 + .2 * Math.sin(now * 2 + i)).toFixed(2) : 1);
        if (act) setA(A.stub[i], 'cy', (38 - K.tri(now * 1.7 + i * .37) * 18).toFixed(1)); setS(A.stub[i], 'opacity', act ? 1 : 0);
        K.burst(A.cb[i], bad ? seg(t, FAIL, FAIL + .7) : seg(t, FIN[i], FIN[i] + .7), 16, hero ? 64 : 44);
      }
      K.burst(E.hb, seg(t, 10.3, 11.0), 20, 70);
      pop(E.rtb, seg(t, 17.25, 17.7)); pop(E.rtf, seg(t, 17.25, 17.7));
      /* write pulses out, read pulses back: on the cable and on the hub bus */
      A.cdot.forEach((d, j) => { const u = (now * .3 + j / 4) % 1;
        if (testing) { const pt = K.at(E.cable, j % 2 ? 1 - u : u); setA(d, 'cx', pt.x.toFixed(1)); setA(d, 'cy', pt.y.toFixed(1)); }   /* invisible unless testing */
        setS(d, 'opacity', testing ? Math.min(1, Math.sin(PI * u) * 4).toFixed(2) : 0); });
      A.bdot.forEach((d, j) => { const u = (now * .2 + j / 6) % 1; if (testing) setA(d, 'cx', (1112 + (j % 2 ? 1 - u : u) * 776).toFixed(1));
        setS(d, 'opacity', testing ? Math.min(1, Math.sin(PI * u) * 5).toFixed(2) : 0); });

      /* ---------- chapter 2: the hero card up close ---------- */
      const hp = seg(t, ST[HERO], FIN[HERO]), wr = clamp(hp * 2, 0, 1) * 16, rd = clamp(hp * 2 - 1, 0, 1) * 16;
      show(E.callf, 1 - seg(t, 16.5, 16.8)); pop(E.call, seg(t, 12.2, 12.65));
      A.cell.forEach((c, j) => cls(c, j < Math.floor(rd) ? 'f-done' : j < Math.floor(wr) ? 'f-live' : 'f-line'));
      K.text(E.ctx, hp >= 1 ? 'Pass' : hp >= .5 ? 'Read back' : 'Write'); cls(E.ctx, 'b' + (hp >= 1 ? ' td' : ''));
      put(E.head, -106.5 + Math.min(15, hp >= .5 ? rd : wr) * 14.2, Math.sin(now * 14) * (hp < 1 ? 1.2 : 0)); setS(E.head, 'opacity', hp >= 1 ? 0 : 1);
      pop(E.cok, seg(t, FIN[HERO], FIN[HERO] + .45));

      /* ---------- chapter 3: outbox, offline, flush ---------- */
      pop(E.obb, seg(t, 20.9, 21.35)); pop(E.obf, seg(t, 20.9, 21.35)); pop(E.sheet, seg(t, 21.5, 21.95));
      const online = seg(t, 25.2, 25.6);
      show(E.cl0, seg(t, 21.2, 21.6) * (1 - online)); pop(E.clx, seg(t, 21.7, 22.1) * (1 - online));
      setS(E.clx, 'opacity', t >= 22.1 && online <= 0 ? (.65 + .35 * Math.sin(now * 6)).toFixed(2) : Math.min(seg(t, 21.7, 22.0), 1 - online));
      rise(E.off, seg(t, 21.8, 22.2) * (1 - online), 10); pop(E.on, seg(t, 25.5, 25.95));
      show(E.cl1f, online); K.draw(E.cl1, seg(t, 25.2, 25.9)); pop(E.clok, seg(t, 25.7, 26.15));
      show(E.w1o, seg(t, 21.6, 22.0) * (1 - seg(t, 25.3, 25.7))); K.draw(E.w1, seg(t, 25.3, 25.9)); K.draw(E.w2, seg(t, 25.7, 26.2));
      if (t > 22.3 && t < 25.1) { const rp = K.at(E.w1o, .42 * K.tri((t - 22.3) / 1.2)); setA(E.retry, 'cx', rp.x.toFixed(1)); setA(E.retry, 'cy', rp.y.toFixed(1)); }
      setS(E.retry, 'opacity', win(t, 22.3, 25.1, .2, .2));
      let inBox = 0, rows = 0; const gone = clamp((t - FL) / FG, 0, N);
      for (let n = 0; n < N; n++) {
        const ci = CH[n], src = ci === BAD ? [TRAY[0], 462] : [X(ci), ci % 2 ? 300 : 318], [a, b] = chipT(n), h = seg(t, a, b);
        const Lt = leaveT(n), out = seg(t, Lt, Lt + .25), pk = seg(t, 19.5 + n * .05, 19.85 + n * .05);
        const p = K.hop(src, [2200, 480 - Math.max(0, n - gone) * 15], h, n === 0 ? 170 : 90 + (n % 3) * 18);
        put(A.chip[n], p[0] + 78 * ease(out), p[1] - (h <= 0 ? 6 * (1 - K.back(pk)) : 0), lerp(.68, 1, io(h)) * (1 - .6 * out), Math.sin(PI * h) * -9);
        const o = Math.min(pk * 1.6, 1) * (1 - out); setS(A.chip[n], 'opacity', o.toFixed(2)); setS(A.chip[n], 'display', o <= 0 ? 'none' : '');
        if (h >= 1 && t < Lt) inBox++;
        /* the line travels as a dot: outbox -> cloud -> sheet, then lands as a row */
        const d = seg(t, Lt + .1, Lt + 1.0);   /* 13 dots, each on the wire for under a second: sample the path only then */
        if (d > 0 && d < 1) { const pt = d < .58 ? K.at(E.w1, d / .56) : K.at(E.w2, (d - .62) / .38); setA(A.fd[n], 'cx', pt.x.toFixed(1)); setA(A.fd[n], 'cy', pt.y.toFixed(1)); }
        setS(A.fd[n], 'opacity', d > 0 && d < 1 && (d < .56 || d > .62) ? 1 : 0);
        const ld = landT(n); rise(A.row[n], seg(t, ld, ld + .4), -14); setS(A.rfl[n], 'opacity', (.4 * (1 - seg(t, ld, ld + .7))).toFixed(2));
        if (t >= ld) rows++;
      }
      const flushed = t >= leaveT(N - 1) + .3;
      pop(E.obn, seg(t, 21.3, 21.75)); K.text(E.obt, flushed ? '' : String(inBox)); pop(E.obk, seg(t, leaveT(N - 1) + .3, leaveT(N - 1) + .75));
      cls(E.obc, flushed ? 'f-done' : 'f-agent'); K.text(E.rc, String(rows));
      /* the next empty row waits, outlined */
      setA(E.cellc, 'y', 270 + Math.min(rows, N - 1) * 29);
      setS(E.cellc, 'opacity', t > 22 && rows < N ? (.45 + .4 * Math.sin(now * 5)).toFixed(2) : 0);

      /* daily mail leaves the sheet */
      const mk = seg(t, 31.0, 32.0), mp = K.hop([2590, 420], [2660, 84], mk, 70);
      put(E.env, mp[0], mp[1] + (mk >= 1 ? Math.sin(now * 1.8) * 3 : 0), 1, Math.sin(PI * mk) * -14);
      pop(E.envi, seg(t, 30.4, 30.85)); pop(E.envk, seg(t, 32.1, 32.55)); rise(E.envl, Math.min(seg(t, 22.9, 23.4), 1 - win(t, 30.7, 32.5, .3, .5)), 10); cls(E.envt, 'mid b' + (t >= 31.5 ? '' : ' t3')); show(E.envg, seg(t, 22.6, 23.0) * (1 - seg(t, 31.8, 32.0)));
      A.trail.forEach((tr, j) => { const u = (now * 1.6 + j / 3) % 1; put(tr, 2590 - u * 34, 72 + j * 13);
        setS(tr, 'opacity', (seg(t, 32.0, 32.4) * Math.sin(PI * u) * .9).toFixed(2)); });

      /* after the flush a quiet green heartbeat keeps running outbox -> cloud -> sheet */
      const su = (now * .22) % 1;
      if (t > 30.4) { const sp = su < .58 ? K.at(E.w1, su / .56) : K.at(E.w2, (su - .62) / .38); setA(E.sync, 'cx', sp.x.toFixed(1)); setA(E.sync, 'cy', sp.y.toFixed(1)); }
      setS(E.sync, 'opacity', su < .56 || su > .62 ? (seg(t, 30.4, 30.9) * Math.min(1, Math.sin(PI * su) * 5)).toFixed(2) : 0);

      /* ---------- HUD ---------- */
      const ch2 = t >= 10.55;
      rise(E.hud, win(t, 5.7, 20.2, .5, .4), 10); K.text(E.hn, (ch2 ? nChk : nIn) + ' / 13'); K.text(E.hl, ch2 ? 'checked' : 'cards in');
      A.cap.forEach((c, i) => rise(c, win(t, CAPS[i][0], CAPS[i][1], .5, .35), 12));
      rise(E.fin, seg(t, 33.6, 34.2), 12); rise(E.tp, seg(t, 33.0, 33.6), 20);
      const tc = seg(t, 33.5, 34.9); K.count(E.tn, 0, 447, tc);
      A.td.forEach((d, j) => { const on = io(tc) * 40 > j; cls(d, on ? 'f-done' : 'f-line');
        setS(d, 'opacity', on ? (.78 + .22 * Math.sin(now * 2.4 + j * .9)).toFixed(2) : 1); });
      pop(E.tk, seg(t, 34.9, 35.35)); K.burst(E.tkb, seg(t, 34.9, 35.5), 26, 52);
    }
  });
})();
