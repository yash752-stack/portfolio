/* VOICE KB: a Hindi helpline answer agent that never composes facts.
   Hero: the caller's state card, then the one knowledge row both judges agree on.
   Room 1 (x 60..1100)    phone, question bubble, understand node, state card
   Room 2 (x 1220..2700)  search dock, shelf of 1,941 rows, top 5, judges A and B, two-light gate
   Room 3 (x 2700..3660)  approved row, phone speaking, verifier, 53 v 20 dot grids */
PF.scene({
  id: 'voicekb', label: 'A caller asks a question; search pulls five knowledge rows; two judges must pick the same row before the gate opens and the row is spoken and verified', dur: 36,
  svg: (() => {
    const K = PF.K;
    const O = 'style="transform-box:view-box;transform-origin:0 0"';           /* for groups driven by K.put / K.cam */
    const SY = [228, 314, 400, 486, 572];                                      /* the five candidate slots */
    const P1 = [[2, 2], [1, 7], [2, 12], [0, 17], [2, 22]], P2 = [[2, 4], [2, 9], [1, 13], [2, 18], [1, 23]];
    const rc = (c, r) => [1456 + c * 94, 227 + r * 16.5];
    const quote = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="-7" cy="4" r="5" class="f-agent"/><path d="M-12 4c0-8 3-12 8-14" class="ln" stroke-width="3"/><circle cx="8" cy="4" r="5" class="f-agent"/><path d="M3 4c0-8 3-12 8-14" class="ln" stroke-width="3"/></g>`;
    const rowCard = (rank, bw, name) => `
      <rect x="-121" y="-27" width="250" height="64" rx="16" class="sh"/>
      <rect ${name ? `data-e="${name}"` : ''} x="-125" y="-32" width="250" height="64" rx="16" class="cd"/>
      <rect x="-115" y="-22" width="44" height="44" rx="12" class="f-tint"/>${quote(-93, 1)}
      ${K.bars(-60, -16, bw, 14, 6, 'bar2')}<path d="M-60 19h${bw[0] - 30}" class="l2 dash"/>
      <circle cx="100" cy="0" r="14" class="f-ground"/><text x="100" y="6" class="mid b t2">${rank}</text>`;
    const wbars = (n, x0, pitch, w, cls, name) => Array.from({ length: n }, (_, i) => `<rect data-a="${name}" x="${x0 + i * pitch}" y="-3" width="${w}" height="6" rx="${w / 2}" class="${cls}"/>`).join('');
    const phone = (screen) => `
      <rect x="-70" y="-139" width="150" height="290" rx="28" class="sh"/>
      <rect x="-75" y="-145" width="150" height="290" rx="28" class="f-night" stroke="${K.C.grey}" stroke-width="1.500"/>
      <rect x="-66" y="-136" width="132" height="272" rx="20" class="f-tint"/>
      <rect x="-20" y="-129" width="40" height="8" rx="4" class="f-night"/>${screen}`;
    const BW = [[120, 90], [100, 132], [136, 70], [92, 116], [128, 100]], BW2 = [[110, 130], [134, 84], [126, 104], [96, 124], [118, 76]];
    let shelf = '';
    for (let r = 0; r < 26; r++) for (let c = 0; c < 3; c++) { const [x, y] = rc(c, r); shelf += `<rect data-a="sr" x="${x - 42}" y="${y - 5}" width="84" height="10" rx="5" class="f-line"/>`; }
    const link = (name, P) => P.map(([c, r], i) => { const [x, y] = rc(c, r); return `<path data-a="${name}" class="l2" d="M${x + 44} ${y} C ${x + 130} ${y}, 1750 ${SY[i]}, 1824 ${SY[i]}"/>`; }).join('');
    const grid = (name, x, y) => Array.from({ length: 60 }, (_, i) => `<circle data-a="${name}" cx="${x + (i % 10) * 18}" cy="${y + Math.floor(i / 10) * 18}" r="5.5" class="f-line"/>`).join('');
    const steps = [['Understand', 60], ['Search', 228], ['Judges', 350], ['Gate', 475], ['Speak', 575], ['Verify', 691]];
    const titles = ['A caller asks the helpline', 'Search the approved rows', 'Two judges each pick a row', 'No match, so it stays quiet', 'Same row twice opens the gate', 'It speaks the row as written', 'An approved row, or silence'];
    return `
  <rect width="1200" height="760" class="f-card"/>
  <g data-e="world" ${O}>
    <!-- ================= ROOM 1: the call ================= -->
    <g transform="translate(150 470)"><g data-e="caller">
      <path d="M-62 96c0-46 26-66 62-66s62 20 62 66z" class="f-agent2"/>
      <circle r="34" cy="-8" fill="${K.C.skin}"/><path d="M-36 -10c-2-30 16-44 38-44 24 0 38 16 34 42-10-14-24-22-44-22-12 0-22 8-28 24z" class="f-hair"/>
      <path d="M-10 4q10 8 20 0" class="lw"/>
    </g></g>
    <g data-e="ph1" ${O}><g data-e="ph1i">${phone(`
      <circle data-e="avR" cy="-62" r="40" class="la"/>
      <circle cy="-62" r="30" class="f-tint"/>${K.icon('user', 0, -62, 34)}
      ${K.bars(-34, -14, [68], 12, 6, 'f-line')}<rect x="-18" y="0" width="36" height="5" rx="2.5" class="f-line"/>
      <g transform="translate(0 46)">${wbars(9, -42, 10, 5, 'f-live', 'w1b')}</g>
      <circle cy="100" r="20" class="f-agent"/>${K.icon('mic', 0, 100, 22, 'icw')}`)}
    </g></g>
    <g transform="translate(330 420)">
      <path data-a="ring" d="M-96 -150a38 38 0 0 1 30-30" class="la"/><path data-a="ring" d="M-116 -158a60 60 0 0 1 46-46" class="la"/>
      <path data-a="ring" d="M96 -150a38 38 0 0 0-30-30" class="la"/><path data-a="ring" d="M116 -158a60 60 0 0 0-46-46" class="la"/>
    </g>
    <g transform="translate(620 255)"><g data-e="bub">
      <path d="M-146 -59h300a26 26 0 0 1 26 26v78a26 26 0 0 1-26 26h-240l-64 40 14-40h-10a26 26 0 0 1-26-26v-78a26 26 0 0 1 26-26z" class="sh" transform="translate(4 6)"/>
      <path d="M-150 -65h300a26 26 0 0 1 26 26v78a26 26 0 0 1-26 26h-240l-64 40 14-40h-10a26 26 0 0 1-26-26v-78a26 26 0 0 1 26-26z" class="cd"/>
      <g transform="translate(0 0)">${wbars(16, -140, 15, 7, 'f-live', 'w1')}</g>
      <circle data-a="td" cx="118" cy="0" r="4.5" class="f-grey"/><circle data-a="td" cx="134" cy="0" r="4.5" class="f-grey"/><circle data-a="td" cx="150" cy="0" r="4.5" class="f-grey"/>
    </g></g>
    <text data-e="bubL" x="640" y="368" class="l t2 mid">Question, in Hindi</text>
    <path data-e="w1" class="l2" d="M796 255 C 840 255, 850 300, 890 300"/>
    <circle data-a="chip" r="6"/><circle data-a="chip" r="6"/><circle data-a="chip" r="6"/><circle data-a="chip" r="6"/><circle data-a="chip" r="6"/><circle data-a="chip" r="6"/><circle data-a="chip" r="6"/>
    <g transform="translate(960 300)">
      <g data-e="node"><circle r="66" cx="4" cy="6" class="sh"/><circle r="66" class="cd"/>${K.icon('brain', 0, 0, 62)}</g>
      <circle data-e="nring" r="80" class="l2 dash"/>
      <circle data-e="nburst" r="6" class="ln"/>
    </g>
    <text data-e="nodeL" x="960" y="200" class="l mid">Understand</text>
    <path data-e="w2" class="l2" d="M960 368 V 456"/>
    <text data-e="cardL" x="838" y="520" class="l end">State card</text>
    <text data-e="cardL2" x="838" y="550" class="l t2 end">what the caller needs</text>

    <!-- ================= ROOM 2: search, judges, gate ================= -->
    <path data-e="loop" class="la" d="M2580 552 C 2580 700, 2440 694, 2260 694 L 1400 694 C 1300 694, 1300 640, 1300 520"/>
    <g transform="translate(1300 400)"><g data-e="dock"><rect x="-72" y="-52" width="144" height="104" rx="20" class="lg dash"/></g></g>
    <path data-e="dw1" class="l2" d="M1300 346 V 324"/><path data-e="dw2" class="l2" d="M1334 290 H 1396"/>
    <g data-e="stile">${K.tile('search', 1300, 290, 62)}</g>
    <g transform="translate(1300 290)"><circle data-e="sring" r="44" class="la dash"/></g>
    <g transform="translate(1300 490)"><g data-e="tryG"><text data-e="tryT" y="8" class="l mid">Try 1</text></g></g>
    <g data-e="shelf">
      <rect x="1392" y="213" width="316" height="467" rx="20" class="sh"/>
      <rect x="1386" y="205" width="316" height="467" rx="20" class="cd"/>
      ${[5, 11, 17, 23].map(r => `<path d="M1398 ${rc(0, r)[1] + 8.2}h292" class="lg" opacity=".5"/>`).join('')}
      <circle data-a="led" cx="1410" cy="658" r="3.5" class="f-agent2"/><circle data-a="led" cx="1424" cy="658" r="3.5" class="f-agent2"/><circle data-a="led" cx="1438" cy="658" r="3.5" class="f-agent2"/>
    </g>
    ${shelf}
    <g data-e="scan"><rect x="1390" y="-26" width="308" height="28" rx="6" class="f-live" opacity=".14"/><rect x="1382" y="0" width="324" height="4" rx="2" class="f-live"/></g>
    <text data-e="cnt" x="1388" y="160" class="num tg">0</text>
    <text data-e="cntL" x="1388" y="192" class="l t2">rows, each with its source</text>
    ${SY.map(y => `<g transform="translate(1950 ${y})"><rect data-a="slot" x="-122" y="-29" width="244" height="58" rx="14" class="lg dash"/></g>`).join('')}
    ${link('k1', P1)}${link('k2', P2)}
    <text data-e="topL" x="1950" y="176" class="l mid">Top 5 rows</text>
    <path data-e="lane" class="lg dash" d="M2082 400 H 3012"/>
    ${BW.map((b, i) => `<g data-a="c1" ${O}>${rowCard(i + 1, b)}</g>`).join('')}
    ${BW2.map((b, i) => i === 2 ? '' : `<g data-a="c2" ${O}>${rowCard(i + 1, b)}</g>`).join('')}
    <g transform="translate(1950 228)"><rect data-e="pkA" x="-131" y="-38" width="262" height="76" rx="20" class="la" stroke-width="3"/></g>
    <g transform="translate(1950 486)"><rect data-e="pkB" x="-131" y="-38" width="262" height="76" rx="20" class="la" stroke-width="3"/></g>
    <!-- judges: A round and pearl-steel, B square and graphite -->
    <path data-e="wA" class="l2" d="M2322 215 C 2430 215, 2450 282, 2552 282"/>
    <path data-e="wB" class="l2" d="M2322 572 C 2430 572, 2450 518, 2552 518"/>
    <path data-e="pA1" class="ln" stroke-width="3" d="M2218 215 C 2160 215, 2150 228, 2096 228"/>
    <path data-e="pB1" class="li" stroke-width="3" d="M2218 572 C 2160 572, 2150 486, 2096 486"/>
    <path data-e="pA2" class="ln" stroke-width="3" d="M2218 215 C 2140 215, 2170 388, 2096 388"/>
    <path data-e="pB2" class="li" stroke-width="3" d="M2218 572 C 2140 572, 2170 412, 2096 412"/>
    <circle data-e="rdA" cx="2094" r="7" class="f-agent"/><rect data-e="rdB" x="2108" width="14" height="14" rx="4" class="f-ink"/>
    <circle data-e="hA" r="8" class="f-agent"/><circle data-e="hB" r="8" class="f-ink"/>
    <g data-e="jA" ${O}><g data-e="jAi">
      <path d="M-42 68c0-40 18-54 46-54s46 14 46 54z" class="sh"/>
      <path d="M-46 62c0-40 18-54 46-54s46 14 46 54z" class="f-tint" stroke="${K.C.agent}" stroke-width="2"/>
      <circle cy="-22" r="34" class="f-agent"/><text y="-9" class="mid tw" style="font-size:36px;font-weight:600">A</text>
      <circle data-e="haloA" cy="-22" r="44" class="l2 dash"/>
    </g></g>
    <g data-e="jB" ${O}><g data-e="jBi">
      <path d="M-44 68l12-50h72l12 50z" class="sh"/>
      <path d="M-48 62l12-50h72l12 50z" class="f-tint" stroke="${K.C.ink}" stroke-width="2"/>
      <rect x="-32" y="-56" width="64" height="64" rx="14" class="f-graph" stroke="${K.C.ink}" stroke-width="2"/><text y="-11" class="mid tp" style="font-size:36px;font-weight:600">B</text>
      <rect data-e="haloB" x="-42" y="-66" width="84" height="84" rx="22" class="li dash" stroke-width="1.6"/>
    </g></g>
    <circle data-a="thA" cx="2252" cy="140" r="4.5" class="f-agent"/><circle data-a="thA" cx="2270" cy="140" r="4.5" class="f-agent"/><circle data-a="thA" cx="2288" cy="140" r="4.5" class="f-agent"/>
    <circle data-a="thB" cx="2252" cy="483" r="4.5" class="f-ink"/><circle data-a="thB" cx="2270" cy="483" r="4.5" class="f-ink"/><circle data-a="thB" cx="2288" cy="483" r="4.5" class="f-ink"/>
    <text data-e="jAL" x="2270" y="318" class="l t2 mid">Model family 1</text>
    <text data-e="jBL" x="2270" y="664" class="l t2 mid">Model family 2</text>
    <circle data-e="sA" r="7"/><circle data-e="sB" r="7"/>
    <!-- the gate: two housings with a light each, two leaves that swing open -->
    <g data-e="leafT" ${O}><rect x="-8" y="-8" width="16" height="78" rx="8" class="f-agent2"/><rect x="-8" y="20" width="16" height="11" class="f-card" opacity=".85"/><rect x="-8" y="44" width="16" height="11" class="f-card" opacity=".85"/><circle r="4" class="f-card"/></g>
    <g data-e="leafB" ${O}><rect x="-8" y="-70" width="16" height="78" rx="8" class="f-agent2"/><rect x="-8" y="-31" width="16" height="11" class="f-card" opacity=".85"/><rect x="-8" y="-55" width="16" height="11" class="f-card" opacity=".85"/><circle r="4" class="f-card"/></g>
    <g transform="translate(2580 400)"><g data-e="gate">
      <rect x="-28" y="-146" width="64" height="72" rx="18" class="sh"/><rect x="-32" y="-152" width="64" height="72" rx="18" class="cd"/>
      <rect x="-28" y="88" width="64" height="72" rx="18" class="sh"/><rect x="-32" y="80" width="64" height="72" rx="18" class="cd"/>
      <circle data-e="lampA" cy="-116" r="23" class="f-line"/><circle data-e="lampB" cy="116" r="23" class="f-line"/>
      <text data-e="digA" y="-107" class="mid tw" style="font-size:26px;font-weight:600"></text><text data-e="digB" y="125" class="mid tw" style="font-size:26px;font-weight:600"></text>
      <circle data-e="glA" cy="-116" r="29" class="lg"/><circle data-e="glB" cy="116" r="29" class="lg"/>
    </g>
      <circle data-e="buA" cy="-116" r="6" class="ld"/><circle data-e="buB" cy="116" r="6" class="ld"/>
    </g>
    <g transform="translate(2560 205)"><g data-e="dig"><rect x="-84" y="-25" width="168" height="50" rx="25" class="pl a"/><text y="10" class="mid tw b" style="font-size:28px">Dig again</text></g></g>
    <g transform="translate(2612 205)"><g data-e="open"><rect x="-86" y="-25" width="172" height="50" rx="25" class="pl d"/><text y="10" class="mid tw b" style="font-size:28px">Gate open</text></g></g>
    <circle data-a="run" r="7" class="f-live"/><circle data-a="run" r="5.5" class="f-live"/><circle data-a="run" r="4" class="f-live"/>

    <!-- ================= ROOM 3: speak, verify, compare ================= -->
    <path data-e="w3" class="l2" d="M2952 400 H 3014"/>
    <path data-e="vline" class="ld" d="M2825 532 V 438"/>
    <g data-e="vtile">${K.tile('shield', 2825, 572, 66, 'icd')}</g>
    <g transform="translate(2825 572)"><circle data-e="vring" r="46" class="ld dash"/></g>
    <text data-e="vL" x="2886" y="581" style="font-size:24px" class="b">Verifier</text>
    <text data-e="rowL" x="2694" y="342" style="font-size:24px" class="b">Approved row</text>
    <g transform="translate(3090 430)"><g data-e="ph2">${phone(`
      <circle cy="-70" r="26" class="f-tint"/>${K.icon('user', 0, -70, 30)}
      ${K.bars(-30, -30, [60], 12, 6, 'f-line')}
      <g transform="translate(0 30)">${wbars(9, -42, 10, 5, 'f-agent', 'w2b')}</g>
      <circle cy="100" r="20" class="f-tint"/>${K.icon('phone', 0, 100, 22)}`)}
    </g></g>
    <g transform="translate(3090 196)"><g data-e="bub2">
      <path d="M-106 -44h220a24 24 0 0 1 24 24v52a24 24 0 0 1-24 24h-150l-30 34 2-34h-42a24 24 0 0 1-24-24v-52a24 24 0 0 1 24-24z" class="sh" transform="translate(4 6)"/>
      <path d="M-110 -50h220a24 24 0 0 1 24 24v52a24 24 0 0 1-24 24h-150l-30 34 2-34h-42a24 24 0 0 1-24-24v-52a24 24 0 0 1 24-24z" class="cd"/>
      ${quote(-98, 2, 1.1)}<g transform="translate(0 2)">${wbars(13, -70, 14, 7, 'f-agent', 'w2')}</g>
    </g></g>
    <circle data-a="sp" r="5.5" class="f-agent"/><circle data-a="sp" r="5.5" class="f-agent"/><circle data-a="sp" r="5.5" class="f-agent"/>
    <g transform="translate(3260 170)"><g data-e="panel">
      <rect x="5" y="7" width="380" height="430" rx="26" class="sh"/><rect width="380" height="430" rx="26" class="cd"/>
      <text x="28" y="50" style="font-size:25px" class="b">Right row in the top 5</text><path d="M28 70h324" class="lg"/>
      <text x="28" y="112" style="font-size:24px" class="tg b">Vector search</text>${grid('gv', 36, 138)}
      <g transform="translate(232 150)"><g data-e="nVg"><text data-e="nV" y="36" class="num tg" style="font-size:60px">0</text><text x="3" y="80" style="font-size:24px" class="t2">of 60</text></g></g>
      <text x="28" y="282" style="font-size:24px" class="t2 b">Keyword search</text>${grid('gk', 36, 308)}
      <g transform="translate(232 320)"><g data-e="nKg"><text data-e="nK" y="36" class="num t2" style="font-size:60px">0</text><text x="3" y="80" style="font-size:24px" class="t2">of 60</text></g></g>
    </g></g>

    <!-- the heroes -->
    <g data-e="hrow" ${O}>${rowCard(3, BW2[2], 'hrowB')}
      <g transform="translate(128 -48)"><g data-e="stamp"><circle r="23" class="f-done"/><circle r="29" class="ld dash" stroke-width="1.6"/><path d="M-10 0l7 7 13-14" class="lw" stroke-width="3"/></g></g>
    </g>
    <circle data-e="vburst" cx="2961" cy="349" r="6" class="ld"/>
    <g data-e="hero" ${O}><g data-e="heroI">
      <rect x="-96" y="-59" width="200" height="130" rx="18" class="sh"/>
      <rect x="-100" y="-65" width="200" height="130" rx="18" class="f-tint" stroke="${K.C.live}" stroke-width="2.2"/>
      <path d="M-100 -37v-10a18 18 0 0 1 18-18h164a18 18 0 0 1 18 18v10z" class="f-live"/>
      <circle cx="-80" cy="-51" r="4" class="f-card"/><rect x="-68" y="-54" width="60" height="6" rx="3" class="barw"/>
      ${[0, 1, 2].map(i => `<g transform="translate(0 ${-14 + i * 28})"><circle cx="-78" r="9" class="f-tint"/>${K.icon(['chat', 'book', 'pin'][i], -78, 0, 12)}
        <rect data-a="fb" x="-60" y="-4" width="0" height="8" rx="4" class="bar2"/><g transform="translate(78 0)"><g data-a="ft"><circle r="9" class="f-done"/><path d="M-4 0l3 3 5-6" class="lw" stroke-width="1.8"/></g></g></g>`).join('')}
    </g></g>
  </g>

  <!-- fixed captions -->
  ${titles.map((s, i) => `<text data-a="ttl" x="60" y="78" class="xl">${s}</text>`).join('')}
  ${steps.map(([s, x]) => `<circle data-a="stD" cx="${x + 2}" cy="714" r="6" class="f-line"/><text data-a="stT" x="${x + 16}" y="722" class="l t3">${s}</text>`).join('')}`;
  })(),

  init(E, K) {
    E.SY = [228, 314, 400, 486, 572];
    /* thousands formatting is slow: redo it only when the rounded value changes */
    E.fmtN = v => { const r = Math.round(v); if (r !== E._fv) { E._fv = r; E._fs = r.toLocaleString('en-US'); } return E._fs; };
    const rc = (c, r) => [1456 + c * 94, 227 + r * 16.5];
    E.P1 = [[2, 2], [1, 7], [2, 12], [0, 17], [2, 22]].map(([c, r]) => ({ i: r * 3 + c, r, p: rc(c, r) }));
    E.P2 = [[2, 4], [2, 9], [1, 13], [2, 18], [1, 23]].map(([c, r]) => ({ i: r * 3 + c, r, p: rc(c, r) }));
    E.S2 = [0, 1, 3, 4];                                   /* slots of the four non-hero cards in round 2 */
  },

  frame(t, now, E, K) {
    const { seg, win, ease, io, lerp, setA, setS } = K, A = E.A, sin = Math.sin, PI = Math.PI;
    const cls = (e, c) => setA(e, 'class', c);
    const wave = (els, amp, sp = 6) => els.forEach((e, i) => { const h = 6 + amp * (.5 + .5 * sin(now * (sp + (i % 3)) + i * 1.9)); setA(e, 'height', h.toFixed(1)); setA(e, 'y', (-h / 2).toFixed(1)); });
    const dotAt = (e, path, k, on = k > 0 && k < 1) => { setS(e, 'display', on ? '' : 'none'); if (on) { const p = K.at(path, k); setA(e, 'cx', p.x.toFixed(1)); setA(e, 'cy', p.y.toFixed(1)); } };

    /* ---------- camera ---------- */
    const [cx, cy, cz] = K.camK(t, [400, 400, 1.15], [[2.0, 3.8, 640, 400, 1], [7.0, 9.4, 1700, 400, 1, .06], [12.5, 14.1, 2345, 400, 1, .03],
      [16.9, 18.5, 1612, 400, 1.04, .04], [20.0, 21.2, 2345, 400, 1, .03], [23.6, 26.1, 2890, 400, 1.12, .08], [29.6, 31.2, 3080, 370, .95]]);
    K.cam(E.world, cx, cy, cz);

    /* ---------- fixed captions ---------- */
    [[.1, 7.3], [7.45, 12.75], [12.9, 16.3], [16.45, 20.5], [20.65, 23.6], [23.75, 29.55], [29.7, 99]].forEach(([a, b], i) => K.rise(A.ttl[i], win(t, a, b, .4, .2), 12));
    let act = -1; [[2.8, 0], [7, 1], [13, 2], [15.6, 3], [16.6, 1], [20.6, 2], [22, 3], [23.6, 4], [28, 5], [29.3, 6]].forEach(([a, s]) => { if (t >= a) act = s; });
    A.stD.forEach((d, i) => { cls(d, i < act ? 'f-done' : i === act ? 'f-live' : 'f-line'); setA(d, 'r', i === act ? (6.5 + sin(now * 5) * 1.5).toFixed(1) : 6); cls(A.stT[i], i <= act ? 'l' : 'l t3'); });

    /* ================= CHAPTER 1: the call ================= */
    const ringing = win(t, .3, 1.9, .15, .25), talk = win(t, 2.0, 6.6, .4, .8);
    K.pop(E.caller, seg(t, .15, .6));
    K.put(E.ph1, 330 + sin(t * 46) * 3.5 * ringing, 420, 1, sin(t * 46) * 1.6 * ringing); K.pop(E.ph1i, seg(t, .05, .5));
    A.ring.forEach((e, i) => { const ph = (t * 2.4 + (i % 2) * .3) % 1; setS(e, 'opacity', (ringing * (1 - ph)).toFixed(2)); });
    setS(E.avR, 'opacity', (ringing * (.5 + .5 * sin(t * 14))).toFixed(2)); setA(E.avR, 'r', (38 + 4 * sin(t * 14)).toFixed(1));
    wave(A.w1b, 26 * talk);
    K.pop(E.bub, seg(t, 2.0, 2.5));
    A.w1.forEach((e, i) => setS(e, 'opacity', seg(t, 2.3 + i * .05, 2.5 + i * .05))); wave(A.w1, 8 + 50 * talk, 7);
    A.td.forEach((e, i) => { setS(e, 'opacity', seg(t, 3.1, 3.3)); setA(e, 'cy', (-K.tri(now * 1.6 + i * .18) * 6 * talk).toFixed(1)); });
    K.rise(E.bubL, seg(t, 2.5, 3.1), 12);
    K.pop(E.node, seg(t, 2.8, 3.3)); K.rise(E.nodeL, seg(t, 3.1, 3.7), 12);
    K.draw(E.w1, seg(t, 3.2, 3.7));
    setS(E.nring, 'opacity', win(t, 3.3, 6.6, .3, .5)); setS(E.nring, 'transform', `rotate(${(now * 50 % 360).toFixed(1)}deg)`);
    A.chip.forEach((e, i) => { const k = seg(t, 3.7 + i * .26, 4.4 + i * .26); dotAt(e, E.w1, k); cls(e, k > .75 ? 'f-agent' : 'f-live'); });
    K.burst(E.nburst, seg(t, 4.3, 5.1), 66, 100);
    K.draw(E.w2, seg(t, 4.4, 4.8) * (1 - seg(t, 7.0, 7.4)));
    const lab = win(t, 5.0, 7.3, .5, .4); K.rise(E.cardL, lab, 12); K.rise(E.cardL2, win(t, 5.3, 7.3, .5, .4), 12);

    /* hero state card: born under the node, fields fill, hops to the search dock */
    const hk = seg(t, 7.0, 9.3), hp = K.hop([960, 525], [1300, 400], hk, 120);
    K.put(E.hero, hp[0], hp[1] - sin(PI * seg(t, 6.5, 7.0)) * 0 - 8 * seg(t, 6.5, 7.0) * (1 - hk), lerp(1, .6, io(hk)), sin(PI * hk) * -7);
    K.pop(E.heroI, seg(t, 4.7, 5.2));
    A.fb.forEach((e, i) => setA(e, 'width', Math.round([112, 84, 100][i] * ease(seg(t, 5.2 + i * .4, 5.6 + i * .4)))));
    A.ft.forEach((e, i) => K.pop(e, seg(t, 5.5 + i * .4, 5.9 + i * .4)));

    /* ================= CHAPTER 2: search, two judges, gate ================= */
    K.pop(E.dock, seg(t, 7.6, 8.1)); K.pop(E.stile, seg(t, 7.9, 8.4));
    K.show(E.shelf, seg(t, 8.0, 8.5));
    A.sr.forEach((e, i) => { const r = Math.floor(i / 3), c = i % 3; K.show(e, seg(t, 8.5 + r * .06 + c * .1, 8.8 + r * .06 + c * .1)); });
    A.led.forEach((e, i) => setS(e, 'opacity', (.35 + .65 * (sin(now * 3 + i * 2.1) > 0 ? 1 : 0)).toFixed(2)));
    K.show(E.cnt, seg(t, 8.4, 8.7)); K.count(E.cnt, 0, 1941, seg(t, 8.6, 10.6), E.fmtN); K.rise(E.cntL, seg(t, 9.0, 9.6), 10);
    K.draw(E.dw1, seg(t, 9.4, 9.7)); K.draw(E.dw2, seg(t, 9.7, 10.1));
    const s1 = seg(t, 10.4, 11.4), s2 = seg(t, 18.7, 19.6), searching = Math.max(win(t, 9.6, 11.6, .3, .3), win(t, 18.4, 19.8, .3, .3));
    setS(E.sring, 'opacity', searching.toFixed(2)); setS(E.sring, 'transform', `rotate(${(now * 120 % 360).toFixed(1)}deg)`);
    const sk = t < 15 ? s1 : s2; K.put(E.scan, 0, 214 + io(sk) * 440); K.show(E.scan, Math.max(win(t, 10.4, 11.5, .15, .2), win(t, 18.7, 19.7, .15, .2)));
    E.P1.forEach(o => cls(A.sr[o.i], t > 10.4 + o.r / 25 && t < 17.9 ? 'f-live' : 'f-line'));
    E.P2.forEach(o => cls(A.sr[o.i], t > 18.7 + o.r / 25 * .9 ? 'f-live' : 'f-line'));
    K.pop(E.tryG, seg(t, 10.1, 10.5) * (1 - win(t, 18.3, 18.6, .15, .15) * .6)); K.text(E.tryT, t < 18.45 ? 'Try 1' : 'Try 2');
    /* five candidate rows slide out of the shelf; round 1 slides back in */
    A.c1.forEach((e, i) => { const k = ease(seg(t, 11.5 + i * .14, 12.3 + i * .14)) * (1 - io(seg(t, 17.3 + i * .07, 18.0 + i * .07))), o = E.P1[i].p;
      K.put(e, lerp(o[0], 1950, k), lerp(o[1], E.SY[i], k), lerp(.3, 1, k)); K.show(e, k * 4);
      K.draw(A.k1[i], seg(t, 11.2 + i * .14, 11.8 + i * .14)); setS(A.k1[i], 'opacity', 1 - seg(t, 17.2, 17.7)); });
    const k2 = i => ease(seg(t, 19.4 + i * .14, 20.2 + i * .14));
    A.c2.forEach((e, n) => { const i = E.S2[n], k = k2(i), o = E.P2[i].p; K.put(e, lerp(o[0], 1950, k), lerp(o[1], E.SY[i], k), lerp(.3, 1, k)); K.show(e, k * 4); });
    A.k2.forEach((e, i) => K.draw(e, seg(t, 19.1 + i * .14, 19.7 + i * .14)));
    K.rise(E.topL, seg(t, 9.9, 10.5), 12);
    A.slot.forEach((e, i) => K.show(e, seg(t, 9.7 + i * .12, 10.1 + i * .12)));

    /* judges */
    K.put(E.jA, 2270, 215 + sin(now * 1.7) * 2.5); K.pop(E.jAi, seg(t, 13.0, 13.5)); K.put(E.jB, 2270, 572 + sin(now * 1.7 + 2) * 2.5); K.pop(E.jBi, seg(t, 13.3, 13.8));
    K.rise(E.jAL, seg(t, 13.4, 14.0), 10); K.rise(E.jBL, seg(t, 13.7, 14.3), 10);
    const thA = Math.max(win(t, 13.9, 14.6, .2, .2), win(t, 20.5, 21.1, .2, .2)), thB = Math.max(win(t, 14.2, 15.0, .2, .2), win(t, 20.9, 21.5, .2, .2));
    A.thA.forEach((e, i) => { setS(e, 'opacity', thA.toFixed(2)); setA(e, 'cy', (140 - K.tri(now * 2 + i * .2) * 7).toFixed(1)); });
    A.thB.forEach((e, i) => { setS(e, 'opacity', thB.toFixed(2)); setA(e, 'cy', (483 - K.tri(now * 2 + i * .2) * 7).toFixed(1)); });
    setS(E.haloA, 'transform', `rotate(${(now * 40 % 360).toFixed(1)}deg)`); setS(E.haloA, 'opacity', (.25 + .75 * thA).toFixed(2));
    setS(E.haloB, 'strokeDashoffset', (-now * 18).toFixed(1)); setS(E.haloB, 'opacity', (.25 + .75 * thB).toFixed(2));
    const rA = t < 19 ? seg(t, 13.9, 14.6) : seg(t, 20.5, 21.1), rB = t < 19 ? seg(t, 14.2, 15.0) : seg(t, 20.9, 21.5);
    setS(E.rdA, 'opacity', thA.toFixed(2)); setA(E.rdA, 'cy', E.SY[Math.min(4, Math.floor(rA * 5))]); setS(E.rdB, 'opacity', thB.toFixed(2)); setA(E.rdB, 'y', E.SY[4 - Math.min(4, Math.floor(rB * 5))] - 7);
    const back1 = 1 - seg(t, 16.9, 17.3);
    const a1 = io(seg(t, 14.6, 15.2)) * back1, b1 = io(seg(t, 15.0, 15.6)) * back1, gone = 1 - seg(t, 23.5, 23.9), a2 = io(seg(t, 21.1, 21.7)) * gone, b2 = io(seg(t, 21.5, 22.1)) * gone;
    K.draw(E.pA1, a1); K.draw(E.pB1, b1); K.draw(E.pA2, a2); K.draw(E.pB2, b2);
    dotAt(E.hA, a2 > 0 ? E.pA2 : E.pA1, a2 > 0 ? a2 : a1, a1 > 0 || a2 > 0); dotAt(E.hB, b2 > 0 ? E.pB2 : E.pB1, b2 > 0 ? b2 : b1, b1 > 0 || b2 > 0);
    K.pop(E.pkA, seg(t, 15.1, 15.5) * back1); K.pop(E.pkB, seg(t, 15.5, 15.9) * back1);

    /* wires to the two lights, a signal dot on each, then the verdict */
    K.pop(E.gate, seg(t, 13.5, 14.0)); K.draw(E.wA, seg(t, 13.9, 14.5)); K.draw(E.wB, seg(t, 14.1, 14.7));
    const sa = t < 19 ? seg(t, 15.3, 15.8) : t < 23.6 ? seg(t, 21.8, 22.2) : (now * .45) % 1, sb = t < 19 ? seg(t, 15.7, 16.2) : t < 23.6 ? seg(t, 22.2, 22.6) : (now * .45 + .5) % 1;
    dotAt(E.sA, E.wA, sa); dotAt(E.sB, E.wB, sb); cls(E.sA, 'f-agent'); cls(E.sB, 'f-ink');
    const okT = 22.7, noT = 16.35;
    cls(E.lampA, t < 15.8 ? 'f-line' : t < noT ? 'f-agent' : t < 18.4 ? 'f-live' : t < 22.2 ? 'f-line' : t < okT ? 'f-agent' : 'f-done');
    cls(E.lampB, t < 16.2 ? 'f-line' : t < noT ? 'f-ink' : t < 18.4 ? 'f-live' : t < 22.6 ? 'f-line' : t < okT ? 'f-ink' : 'f-done');
    K.text(E.digA, t >= 15.8 && t < 18.4 ? '1' : t >= 22.2 ? '3' : ''); K.text(E.digB, t >= 16.2 && t < 18.4 ? '4' : t >= 22.6 ? '3' : '');
    const lit = t >= okT ? 'ld' : t >= noT && t < 18.4 ? 'la' : 'lg', pulse = (.35 + .35 * sin(now * 3.2)).toFixed(2);
    [E.glA, E.glB].forEach(g => { cls(g, lit); setS(g, 'opacity', lit === 'lg' ? .5 : pulse); setA(g, 'r', (29 + (lit === 'lg' ? 0 : 2 + 2 * sin(now * 3.2))).toFixed(1)); });
    const shake = K.vib(seg(t, noT, 17.1), 7) * (t >= noT ? 1 : 0), op = K.back(seg(t, 22.9, 23.6)), gk = seg(t, 13.6, 14.0);
    K.put(E.leafT, 2580 + shake, 332, 1, -90 * op); K.put(E.leafB, 2580 - shake, 468, 1, 90 * op); K.show(E.leafT, gk); K.show(E.leafB, gk);
    K.pop(E.dig, seg(t, 16.5, 16.95) * (1 - seg(t, 19.7, 20.0))); K.pop(E.open, seg(t, 23.1, 23.55));
    K.burst(E.buA, seg(t, okT, okT + .8), 23, 60); K.burst(E.buB, seg(t, okT + .1, okT + .9), 23, 60);
    /* dig again: a loop back to the search dock */
    K.draw(E.loop, seg(t, 16.9, 17.9)); setS(E.loop, 'opacity', (1 - seg(t, 22.7, 23.3)).toFixed(2));
    A.run.forEach((e, i) => dotAt(e, E.loop, seg(t, 17.5 + i * .07, 18.7 + i * .07)));
    K.draw(E.lane, seg(t, 22.9, 23.6));

    /* ================= CHAPTER 3: speak, verify, compare ================= */
    const rk = seg(t, 23.7, 26.0), k3 = k2(2), o3 = E.P2[2].p;
    const rp = rk > 0 ? K.hop([1950, 400], [2825, 400], rk, 22) : [lerp(o3[0], 1950, k3), lerp(o3[1], 400, k3)];
    K.put(E.hrow, rp[0], rp[1] + (rk >= 1 ? sin(now * 1.8) * 2 : 0), rk > 0 ? 1 + .06 * io(rk) : lerp(.3, 1, k3), sin(PI * rk) * -3); K.show(E.hrow, k3 * 4);
    const ver = seg(t, 29.0, 29.45);
    setS(E.hrowB, 'stroke', ver > 0 ? K.C.done : t >= 21.6 ? K.C.live : K.C.line); setS(E.hrowB, 'strokeWidth', t >= 21.6 ? 3 : 1.5);
    K.pop(E.ph2, seg(t, 24.5, 25.0)); K.pop(E.vtile, seg(t, 25.2, 25.7)); K.rise(E.vL, seg(t, 25.5, 26.1), 10); K.rise(E.rowL, seg(t, 26.0, 26.6), 10);
    K.draw(E.w3, seg(t, 26.1, 26.5));
    A.sp.forEach((e, i) => { const live = t < 27.9 ? seg(t, 26.5 + i * .3, 27.1 + i * .3) : (now * .8 + i / 3) % 1; dotAt(e, E.w3, live); });
    const say = seg(t, 26.9, 27.4); wave(A.w2b, 30 * say); K.pop(E.bub2, seg(t, 27.0, 27.5));
    A.w2.forEach((e, i) => setS(e, 'opacity', seg(t, 27.3 + i * .05, 27.5 + i * .05))); wave(A.w2, 6 + 34 * say, 6.5);
    K.draw(E.vline, seg(t, 28.0, 28.6)); setS(E.vring, 'opacity', (win(t, 27.9, 29.3, .3, .3) + .3 * seg(t, 29.3, 29.6)).toFixed(2)); setS(E.vring, 'transform', `rotate(${(now * (t < 29.3 ? 150 : 14) % 360).toFixed(1)}deg)`);
    K.pop(E.stamp, ver); setS(E.stamp, 'transform', `scale(${(.72 + .28 * K.back(ver) + .9 * (1 - ease(ver))).toFixed(3)}) rotate(-12deg)`); K.burst(E.vburst, seg(t, 29.1, 29.9), 23, 70);
    /* side comparison: 53 of 60 against 20 of 60 */
    K.rise(E.panel, seg(t, 29.8, 30.5), 22);
    K.pop(E.nVg, seg(t, 30.5, 30.9)); K.count(E.nV, 0, 53, seg(t, 30.6, 32.3)); K.pop(E.nKg, seg(t, 32.4, 32.8)); K.count(E.nK, 0, 20, seg(t, 32.5, 33.5));
    const tw = Math.floor(now * 9);
    A.gv.forEach((e, i) => { const k = i < 53 ? seg(t, 30.6 + i * .03, 30.85 + i * .03) : 0; cls(e, k > 0 ? 'f-agent' : 'f-line'); setA(e, 'r', (5.5 + 3 * sin(PI * k) + (k >= 1 && tw % 53 === i ? 1.6 : 0)).toFixed(1)); });
    A.gk.forEach((e, i) => { const k = i < 20 ? seg(t, 32.5 + i * .045, 32.75 + i * .045) : 0; cls(e, k > 0 ? 'f-agent2' : 'f-line'); setA(e, 'r', (5.5 + 3 * sin(PI * k) + (k >= 1 && tw % 20 === i ? 1.6 : 0)).toFixed(1)); });
  }
});
