/* JOB HUNTER. Job cards pour from feeds and portals onto a conveyor, pass three rule stations
   (duplicates, never-apply list, the bar), the one good card gets the right résumé clipped on,
   and goes out through a daily-cap meter into the tracker.
   World: room 1 sources x 70..700 | room 2 rules x 840..1500 + résumé picker x 1500..1720 |
   room 3 cap gate x 1720..2170 + tracker x 2230..2570. Belt cards ride at V px/s as a pure function of t. */
(function () {
  const K = PF.K, V = 100, BY = 508;
  const SX = [140, 300, 460, 620];                     /* source tile centres */
  const X_DUP = 940, X_NEV = 1110, X_BAR = 1310, X_END = 1480, X_BENCH = 1610;
  const SLOT = [2110, 2020, 1930, 1840, 1760];          /* queue slots on belt 2; slot 0 is inside the cap gate */
  const STEP = [20.3, 21.2, 22.1, 23.0, 23.9, 24.6];    /* the queue shuffles forward at these times */
  const ROWY = j => 284 + 46 * j;
  /* p = belt phase (x = p + V*t), s = source index, g = company glyph, n = pile index in the bin,
     b = [hop to bench, hop off bench], q = [start slot, joins queue at, front-most slot], j = tracker row */
  const CARDS = [
    { k: 'low', p: 480, s: 3, g: 'c', n: 0 },
    { k: 'block', p: 340, s: 3, g: 't' },
    { k: 'low', p: 110, s: 1, g: 'd', n: 1 },
    { k: 'hero', p: 10, s: 2, g: 'r', b: [14.7, 18.7], q: [4, 19.5, 0], j: 3 },
    { k: 'dup', p: -120, s: 0, g: 'r' },
    { k: 'low', p: -240, s: 1, g: 'h', n: 2 },
    { k: 'good', p: -360, s: 0, g: 'p', b: [18.9, 20.6], q: [4, 21.4, 1], dash: 25.0 },
    { k: 'good', p: -480, s: 0, g: 'c', b: [20.9, 22.4], q: [4, 23.2, 2], dash: 25.6 },
    { k: 'q', g: 'd', q: [1, 0, 0], j: 0 }, { k: 'q', g: 'h', q: [2, 0, 0], j: 1 }, { k: 'q', g: 'p', q: [3, 0, 0], j: 2 }
  ];
  const HERO = 3;
  const tAt = (c, X) => (X - c.p) / V;
  const ORG = 'style="transform-box:view-box;transform-origin:0 0"';   /* for groups driven by K.put / K.cam */

  /* company mark, centred on 0,0 */
  const glyph = (g, f = 'f-agent2', hole = 'f-card') => ({
    c: `<circle r="8.500" class="${f}"/>`,
    d: `<rect x="-7" y="-7" width="14" height="14" rx="2.500" transform="rotate(45)" class="${f}"/>`,
    t: `<path d="M0-9.500L10 7.500H-10z" class="${f}" stroke-linejoin="round"/>`,
    r: `<rect x="-8.500" y="-8.500" width="17" height="17" rx="5" class="${f}"/><rect x="-3.500" y="-3.500" width="7" height="7" rx="2" class="${hole}"/>`,
    h: `<path d="M-5-8.500h10l5 8.500-5 8.500h-10l-5-8.500z" class="${f}"/>`,
    p: `<rect x="-9" y="-3.500" width="18" height="7" rx="2.500" class="${f}"/><rect x="-3.500" y="-9" width="7" height="18" rx="2.500" class="${f}"/>`
  })[g];

  const card = c => { const hero = c.k === 'hero', bw = hero ? 'barw' : 'bar2';
    return `<g data-a="card" ${ORG}>
      <g data-a="crs"><g transform="rotate(8 23 -33)"><rect x="8" y="-52" width="30" height="40" rx="5" class="cd"/>${K.bars(13, -45, [20, 14, 20], 7, 3.5, 'f-line')}</g></g>
      <rect data-a="csh" x="-32" y="-23" width="70" height="54" rx="11" class="sh"/>
      <rect data-a="cbody" x="-35" y="-27" width="70" height="54" rx="11" class="${hero ? 'f-live' : 'cd'}"/>
      <g data-a="cin"><g transform="translate(-17 -9)">${hero ? glyph(c.g, 'f-card', 'f-live') : glyph(c.g)}</g>
        <rect x="-2" y="-16" width="28" height="5" rx="2.500" class="${bw}"/><rect x="-2" y="-6" width="19" height="5" rx="2.500" class="${bw}"/><rect x="-26" y="9" width="52" height="5" rx="2.500" class="${bw}"/></g>
      <g data-a="cpc"><path d="M27-18v-13a4 4 0 0 1 8 0v17a2.500 2.500 0 0 1-5 0v-12" class="li" style="stroke-width:1.8"/></g>
      <g data-a="cx"><path d="M-17-13L17 13M17-13L-17 13" class="li" style="stroke-width:3.2"/></g>
      <g data-a="ctk"><circle cx="-33" cy="-25" r="12" class="f-done"/><path d="M-38.500-25l4 4 7-8" class="lw"/></g>
    </g>`; };

  const tile = (x, i) => { const portal = i === 3;
    return `<g transform="translate(${x} 250)"><g data-a="src">
      <rect x="-58" y="-55" width="124" height="112" rx="14" class="sh"/><rect x="-62" y="-60" width="124" height="112" rx="14" class="cd"/>
      <path d="M-62-27h124" class="lg"/><text data-a="lbl" x="-50" y="-35" class="l">${portal ? 'Portal' : 'Feed'}</text>
      ${portal ? '<circle cx="44" cy="-43" r="7" class="ln"/><path d="M37-43h14M44-50c-4 4-4 10 0 14M44-50c4 4 4 10 0 14" class="l2"/>'
        : '<g data-a="sig"><path d="M34-38a8 8 0 0 1 8 8M34-45a15 15 0 0 1 15 15" class="ln"/></g><circle cx="35" cy="-31" r="2.500" class="f-agent"/>'}
      ${[0, 1, 2].map(r => `<rect x="-48" y="${-16 + r * 22}" width="12" height="12" rx="4" class="f-tint"/><rect x="-28" y="${-13 + r * 22}" width="${[62, 76, 50][(r + i) % 3]}" height="6" rx="3" class="f-line"/>`).join('')}
      <rect data-a="srow" x="-28" y="${-13 + (i % 3) * 22}" width="${[62, 76, 50][(i % 3 + i) % 3]}" height="6" rx="3" class="f-live"/>
      ${portal ? `<g data-e="cur" ${ORG}><circle data-e="curc" r="9" class="la"/><path d="M0 0v17l4.500-4 3.200 7 3-1.400-3.200-6.800h6z" class="f-ink"/></g>` : ''}
    </g></g>
    <g data-a="hop"><path d="M${x - 30} 308l14 22M${x + 30} 308l-14 22" class="ln"/></g><path data-a="chute" d="M${x} 336V470" class="l2"/>
    <circle data-a="cdot" cx="${x}" r="3.500" class="f-agent2"/><circle data-a="cdot" cx="${x}" r="3.500" class="f-agent2"/>`; };

  const belt = (name, x0, x1, rollers, legs) => `<g data-e="${name}">
    ${legs.map(x => `<path d="M${x} 561V706M${x - 16} 706h32" class="lg"/>`).join('')}
    <rect x="${x0 + 4}" y="540" width="${x1 - x0}" height="26" rx="13" class="sh"/>
    <rect x="${x0}" y="535" width="${x1 - x0}" height="26" rx="13" class="f-tint" style="stroke:var(--agent2);stroke-width:1.6"/>
    <path data-e="${name}t" d="M${x0 + 16} 541H${x1 - 16}" class="l2" style="stroke-dasharray:3 17"/>
    ${rollers.map(x => `<g transform="translate(${x} 548)"><g data-a="rol"><circle r="8" class="cd"/><path d="M-5 0h10M0-5v10" class="l2"/></g></g>`).join('')}</g>`;

  const bin = x => `<path d="M${x - 52} 630l8 76h88l8-76" class="f-tint"/><path d="M${x - 52} 630l8 76h88l8-76" class="ln"/>`;
  const binFront = x => `<path d="M${x - 49} 662l5 44h88l5-44z" class="f-tint" opacity=".8"/><path d="M${x - 49} 662h98" class="l2"/>`;
  const lamp = (name, x, y) => `<circle cx="${x}" cy="${y}" r="7.500" class="f-card"/><circle data-e="${name}" cx="${x}" cy="${y}" r="5" class="f-grey"/>`;
  const sheet = (x, letter, g) => `<path d="M${x - 20} 215v37M${x + 20} 215v37" class="lg"/><g transform="translate(${x} 300)"><g data-a="rsm">
      <rect x="-35" y="-45" width="78" height="100" rx="10" class="sh"/><rect x="-39" y="-50" width="78" height="100" rx="10" class="cd"/>
      <text x="-27" y="-19" class="xl">${letter}</text><g transform="translate(20 -29)">${glyph(g, g === 'r' ? 'f-live' : 'f-agent2')}</g>
      ${K.bars(-27, -4, [54, 40, 54, 30], 12, 5, 'f-line')}</g></g>`;
  const row = j => { const c = CARDS.find(c => c.j === j), hero = j === 3, wait = j > 3, y = ROWY(j);
    return `<g transform="translate(0 ${y})"><g data-a="row">
      <rect x="2246" y="-18" width="308" height="36" rx="11" class="${wait ? 'lg dash' : 'cd'}" ${hero ? 'data-e="hrow" style="stroke:var(--live);stroke-width:2"' : ''}/>
      <g transform="translate(2270 0) scale(.8)">${wait ? '<circle r="8" class="lg dash"/>' : glyph(c.g, hero ? 'f-live' : 'f-agent2')}</g>
      <rect x="2292" y="-3" width="${[150, 120, 170, 140, 130, 110][j]}" height="6" rx="3" class="${wait ? 'f-line' : 'bar2'}"/>
      ${wait ? '<circle cx="2532" r="6.500" class="lg dash"/>' : '<circle data-a="rdot" cx="2532" r="7" class="f-live"/>'}</g></g>`; };

  PF.scene({
    id: 'jobhunter', label: 'Job cards from feeds and portals ride a conveyor through rule checks; one good job gets the right résumé and is sent within a daily cap, then logged in a tracker', dur: 32,
    svg: `
  <defs><clipPath id="jobhunter-clip1"><rect x="2066" y="430" width="88" height="106"/></clipPath></defs>
  <rect width="1200" height="760" class="f-card"/>
  <g data-e="world" ${ORG}>
    <path d="M40 706H2610" class="lg"/>

    <!-- room 1: four job boards over the belt -->
    ${SX.map(tile).join('')}
    ${belt('b1', 66, 1502, [110, 230, 380, 540, 700, 800, 1040, 1190, 1250, 1450], [110, 380, 700, 1190, 1450])}
    <!-- belt drive under room 1 -->
    <path data-e="drv" d="M224 622V558M236 558V622" class="l2"/>
    <g transform="translate(250 652)"><g data-e="mot">
      <path d="M-40 30v24M40 30v24" class="lg"/>
      <rect x="-52" y="-27" width="112" height="62" rx="12" class="sh"/><rect x="-56" y="-32" width="112" height="62" rx="12" class="cd"/>
      <g transform="translate(-24 -1)"><circle r="21" class="f-tint"/><g data-e="gear">${K.icon('gear', 0, 0, 34)}</g></g>
      ${K.bars(10, -14, [34, 24], 11, 5, 'f-line')}<circle data-e="motl" cx="15" cy="15" r="4.500" class="f-agent"/><circle cx="31" cy="15" r="4.500" class="f-line"/>
    </g></g>

    <!-- room 2a: duplicate scanner -->
    <g transform="translate(40 0)">
    <text data-a="lbl" x="900" y="322" class="l mid">Duplicates</text>
    <rect x="844" y="341" width="120" height="68" rx="14" class="sh"/><rect x="840" y="336" width="120" height="68" rx="14" class="cd"/>
    <rect data-e="dfl" x="840" y="336" width="120" height="68" rx="14" class="f-live"/>
    <rect x="859" y="359" width="22" height="22" rx="6" class="lg dash"/><rect x="919" y="359" width="22" height="22" rx="6" class="lg dash"/>
    <g transform="translate(870 370)"><g data-e="dm1">${glyph('r')}</g></g>
    <g transform="translate(900 370)"><g data-e="dm3"><path d="M-6-4h12M-6 4h12" class="li"/></g></g>
    <g transform="translate(930 370)"><g data-e="dm2">${glyph('r')}</g></g>
    <path d="M900 404v12M856 430V535M944 430V535" class="ln"/><rect x="846" y="416" width="108" height="15" rx="7.500" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/>
    ${lamp('lp1', 900, 423.500)}
    <rect data-e="beamf" x="858" y="432" width="84" height="102" class="f-live"/><g data-e="beam"><path d="M0 433V533" class="la"/></g>
    ${bin(958)}<path d="M912 566q6 40 0 60" class="l2 dash"/>
    </g>

    <!-- room 2b: never-apply list -->
    <path d="M1110 372V535" class="lg"/>
    <rect x="1034" y="206" width="160" height="172" rx="14" class="sh"/><rect x="1030" y="200" width="160" height="172" rx="14" class="cd"/>
    <rect x="1084" y="190" width="52" height="20" rx="8" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/>${lamp('lp2', 1110, 200)}
    <text data-a="lbl" x="1110" y="244" class="l mid">Never apply</text>
    ${[['h', 268, 74], ['t', 302, 92], ['c', 336, 62]].map(([g, y, w]) => `<g transform="translate(1056 ${y}) scale(.72)">${glyph(g, 'f-grey')}</g><rect x="1074" y="${y - 3}" width="${w}" height="6" rx="3" class="bar2"/><path d="M1070 ${y}h${w + 8}" class="lg"/>`).join('')}
    <rect data-e="nrow" x="1040" y="287" width="140" height="30" rx="10" class="la f-none"/>
    <path data-e="nlink" d="M1110 372V478" class="li"/>
    <g data-e="pad"><rect x="1150" y="398" width="7" height="62" rx="3.500" class="f-ink"/></g>
    <path d="M1198 452h76M1204 452v16M1268 452v16" class="ln"/>

    <!-- room 2c: the bar -->
    <path d="M1310 462V535" class="lg"/>
    <rect x="1302" y="330" width="16" height="132" rx="8" class="cd"/><rect data-e="gfill" x="1304" y="460" width="12" height="0" rx="6" class="f-agent2"/>
    <path d="M1292 383h36" class="li"/><path d="M1284 377l8 6-8 6z" class="f-ink"/><text data-a="lbl" x="1336" y="391" class="l">The bar</text>
    ${lamp('lp3', 1310, 316)}
    ${bin(1378)}<path d="M1330 566q10 36 6 60" class="l2 dash"/>

    <!-- room 2d: résumé picker over a bench -->
    <path d="M1505 215V706M1712 215V706" class="lg"/><path d="M1497 215H1720" class="ln"/>
    <path d="M1610 553V706M1590 706h40" class="lg"/><rect x="1566" y="540" width="96" height="18" rx="9" class="sh"/><rect x="1562" y="535" width="96" height="18" rx="9" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/>
    <path data-e="wa" d="M1600 476C1590 420 1560 400 1555 356" class="lg"/><path data-e="wb" d="M1620 476C1630 420 1660 400 1665 356" class="lg"/>
    <circle data-e="wdot" r="4.500" class="f-live"/>
    ${sheet(1555, 'A', 'c')}${sheet(1665, 'B', 'r')}
    <g data-e="car"><rect x="-17" y="206" width="34" height="18" rx="6" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/><circle cx="-9" cy="206" r="4" class="cd"/><circle cx="9" cy="206" r="4" class="cd"/><path d="M0 224v18" class="ln"/></g>
    <g data-e="selg"><rect data-e="sel" x="-46" y="243" width="92" height="114" rx="14" class="la dash"/></g>
    <g transform="translate(1704 252)"><g data-e="mtk"><circle r="13" class="f-done"/><path d="M-6 0l4 4 8-8" class="lw"/></g></g>

    <!-- room 3: daily-cap gate, clock, email cap, tracker -->
    ${belt('b2', 1715, 2166, [1760, 1880, 2000, 2130], [1745, 2140])}
    <!-- daily caps per portal: one small meter per board, fed from the gate -->
    <path data-e="pwire" d="M2110 566V645H2054" class="l2"/><circle data-e="pdot" r="5" class="f-live"/>
    <g transform="translate(1910 645)"><g data-e="ppn">
      <rect x="-136" y="-43" width="280" height="96" rx="14" class="sh"/><rect x="-140" y="-48" width="280" height="96" rx="14" class="cd"/>
      <text data-a="lbl" x="-122" y="8" class="l">Per portal</text>
      ${[[0, 2], [1, 1], [2, 1]].map(([r, n]) => `<rect x="2" y="${-33 + r * 26}" width="14" height="14" rx="4.500" class="f-tint"/><rect x="5" y="${-29 + r * 26}" width="8" height="2.500" rx="1.200" class="f-agent2"/>` +
        Array.from({ length: n }, (_, k) => `<rect x="${27 + k * 34}" y="${-33 + r * 26}" width="28" height="14" rx="5" class="lg dash"/><rect data-a="pseg" x="${26 + k * 34}" y="${-34 + r * 26}" width="30" height="16" rx="5.500" class="f-live"/>`).join('')).join('')}
    </g></g>
    <text data-a="lbl" x="2110" y="212" class="l mid">Daily cap</text>
    <rect x="2088" y="238" width="52" height="178" rx="13" class="sh"/><rect data-e="mfr" x="2084" y="232" width="52" height="178" rx="13" class="cd"/>
    ${[0, 1, 2, 3].map(i => `<rect x="2091" y="${366 - i * 42}" width="38" height="36" rx="8" class="lg dash"/><rect data-a="notch" x="2090" y="${365 - i * 42}" width="40" height="38" rx="9" class="f-live"/>`).join('')}
    <path d="M2110 410v6M2066 430V535M2154 430V535" class="ln"/><rect x="2056" y="415" width="108" height="16" rx="8" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/>
    <g transform="translate(1990 300)"><circle cx="3" cy="4" r="28" class="sh"/><circle r="28" class="cd"/><path d="M0-22v4M0 18v4M-22 0h4M18 0h4" class="lg"/>
      <g data-e="hh"><path d="M0 0V-12" class="li" style="stroke-width:2.6"/></g><g data-e="mh"><path d="M0 0V-19" class="ln"/></g><circle r="2.800" class="f-ink"/></g>
    ${K.icon('mail', 2190, 300, 28)}<rect x="2178" y="322" width="24" height="88" rx="8" class="cd"/>
    ${[0, 1, 2, 3].map(i => `<rect data-a="mnotch" x="2182" y="${388 - i * 20.500}" width="16" height="17" rx="4.500" class="f-agent2"/>`).join('')}
    <rect x="2235" y="197" width="340" height="376" rx="18" class="sh"/><rect x="2230" y="190" width="340" height="376" rx="18" class="cd"/>
    ${K.icon('sheet', 2264, 224, 28)}<text data-a="lbl" x="2288" y="232" class="l">Tracker</text><circle data-e="live" cx="2540" cy="224" r="5" class="f-done"/>
    <path d="M2230 252H2570" class="lg"/>
    ${[0, 1, 2, 3, 4, 5].map(row).join('')}

    <!-- everything that travels -->
    <circle data-e="halo" r="48" class="la"/>
    ${CARDS.map(card).join('')}
    <g data-e="fly" ${ORG}><rect x="-15" y="-20" width="30" height="40" rx="5" class="cd"/>${K.bars(-10, -13, [20, 14, 20], 7, 3.5, 'f-line')}</g>

    <!-- front layer -->
    ${binFront(998)}${binFront(1378)}
    <g clip-path="url(#jobhunter-clip1)"><g data-e="shut"><rect x="2071" y="432" width="78" height="102" rx="7" class="f-ink"/><path d="M2081 452h58M2081 514h58" class="l2"/><text data-a="lbl" x="2110" y="491" class="l tw mid">Full</text></g></g>
    <g data-a="lbl" transform="translate(1975 438)"><g data-e="tmr"><text class="l t2 mid">Tomorrow</text></g></g>
    <circle data-e="bst1" r="6" class="ld"/><circle data-e="bst2" cx="1633" cy="${BY - 33}" r="6" class="la"/>
    <circle data-e="bst3" cx="2110" cy="321" r="6" class="ln"/><circle data-e="bst4" cx="2532" cy="${ROWY(3)}" r="6" class="ld"/>
    <!-- end frame only: a flow line with four room badges over the whole line -->
    <path data-e="flow" d="M380 -18H2250" class="l2" style="stroke-width:3.500"/>
    ${[0, 1, 2].map(() => '<circle data-a="fdot" cy="-18" r="10" class="f-live"/>').join('')}
    ${[['cloud', 380], ['shield', 1110], ['doc', 1610], ['clock', 2250]].map(([ic, x]) => `<g transform="translate(${x} -18)"><g data-a="bdg">
      <rect x="-60" y="-54" width="130" height="130" rx="38" class="sh"/><rect x="-65" y="-65" width="130" height="130" rx="38" class="tl" style="stroke-width:3"/>
      ${K.icon(ic, 0, 0, 66)}</g>
      <g transform="translate(58 -54)"><g data-a="btk"><circle r="24" class="f-done"/><path d="M-11 0l7 8 15-16" class="lw" style="stroke-width:5"/></g></g></g>`).join('')}
    ${[['Collect', 380], ['Filter', 1110], ['Résumé', 1610], ['Cap and track', 2250]].map(([s, x]) => `<g transform="translate(${x} 138)"><g data-a="big"><text class="mid b" style="font-size:60px">${s}</text></g></g>`).join('')}
    ${[['Feeds and portals', 380], ['Never-apply list', 1110], ['Picked per role', 1610], ['Daily cap full', 2250]].map(([s, x]) => `<g transform="translate(${x} 800)"><g data-a="big"><text class="mid t2" style="font-size:48px;font-weight:600">${s}</text></g></g>`).join('')}
  </g>
  ${['Jobs pour in from feeds and portals', 'The rules decide what gets through', 'One résumé, picked for the role', 'Sent only while the daily cap allows', 'Collected, filtered, sent within the cap']
    .map(s => `<text data-a="cap" x="60" y="78" class="xl">${s}</text>`).join('')}`,

    init(E, K) { },

    frame(t, now, E, K) {
      const { seg, win, lerp, io } = K, A = E.A;
      const [cx, cy, cz] = K.camK(t, [362, 430, 1.18], [[6.2, 7.7, 1225, 428, 1.12, .05], [13.4, 15.2, 1630, 400, 1.4, .03],
        [18.6, 20.2, 2205, 412, 1.25, .05], [27.2, 29.6, 1325, 275, .46]]);
      K.cam(E.world, cx, cy, cz);
      [[.3, 6.4], [7.3, 13.6], [15.2, 18.7], [19.7, 27.3], [29.5, 99]].forEach(([a, b], i) => K.show(A.cap[i], win(t, a, b, .4, .3)));

      /* room 1: boards pop, chutes draw, rows refresh, the portal is driven by a cursor */
      K.stag(A.src, t, .12, .16, .5, K.pop);
      A.chute.forEach((e, i) => K.draw(e, seg(t, .6 + i * .12, 1.1 + i * .12)));
      A.hop.forEach((e, i) => K.show(e, seg(t, .4 + i * .16, .7 + i * .16)));
      A.cdot.forEach((e, n) => { const i = n >> 1, f = (now * .55 + i * .23 + (n & 1) * .5) % 1;   /* listings trickle down every chute */
        K.setA(e, 'cy', Math.round((338 + f * 130) * 10) / 10); K.setS(e, 'opacity', Math.round(seg(t, 1.2 + i * .12, 1.6 + i * .12) * Math.min(1, f * 6, (1 - f) * 6) * 100) / 100); });
      K.pop(E.mot, seg(t, .5, .95)); K.show(E.drv, seg(t, .9, 1.3));
      K.setA(E.gear, 'transform', `rotate(${Math.round((now * 120) % 360)})`); K.setS(E.motl, 'opacity', K.tri(now * 1.4) > .5 ? 1 : .25);
      K.setS(E.drv, 'strokeDasharray', '5 7'); K.setS(E.drv, 'strokeDashoffset', -Math.round((now * 40) % 12 * 10) / 10);
      A.srow.forEach((e, i) => K.setS(e, 'opacity', .25 + .75 * K.tri(now * .6 + i * .27)));
      A.sig.forEach((e, i) => K.setS(e, 'opacity', .3 + .7 * K.tri(now * .9 + i * .4)));
      const cu = now * .8; K.put(E.cur, 4 + Math.sin(cu) * 30, 10 + Math.sin(cu * 2.1) * 20);
      K.setS(E.curc, 'opacity', K.tri(cu * 2) > .8 ? .8 : 0);
      K.slide(E.b1, seg(t, .1, .9), -90, 0); K.show(E.b2, seg(t, .1, .6));
      K.setS(E.b1t, 'strokeDashoffset', -((now * V) % 20)); K.setS(E.b2t, 'strokeDashoffset', -((now * 24) % 20));
      A.rol.forEach((e, i) => K.setA(e, 'transform', `rotate(${Math.round((now * (i < 10 ? 240 : 60) + i * 31) % 360)})`));

      /* cards */
      const P = CARDS.map(c => place(c, t)), H = P[HERO];
      P.forEach((o, i) => { const c = CARDS[i], hero = c.k === 'hero';
        K.put(A.card[i], o.x, o.y, o.s, o.r); K.setS(A.card[i], 'opacity', Math.round(o.o * lerp(1, .8, o.dash) * 100) / 100); K.setS(A.card[i], 'display', o.o <= 0 ? 'none' : '');
        K.setA(A.cbody[i], 'class', hero ? 'f-live' : o.dash > .5 ? 'lg dash f-card' : o.grey > .5 ? 'f-tint' : 'cd');
        K.setS(A.csh[i], 'display', o.dash > .5 ? 'none' : '');
        K.setS(A.cin[i], 'opacity', o.dash > .5 ? .45 : Math.round(lerp(1, .35, o.grey) * 100) / 100);
        K.pop(A.cx[i], o.cross); K.pop(A.crs[i], o.clip); K.pop(A.cpc[i], o.clip); K.pop(A.ctk[i], hero ? seg(t, 13.05, 13.5) : 0);
      });
      K.put(E.halo, H.x, H.y); K.setA(E.halo, 'r', Math.round((46 + Math.sin(now * 4) * 4) * 10) / 10);
      K.setS(E.halo, 'opacity', Math.round(.45 * win(t, 4.5, 24.3, .3, .4) * 100) / 100);
      K.setA(E.bst1, 'cx', Math.round(H.x)); K.setA(E.bst1, 'cy', Math.round(H.y)); K.burst(E.bst1, seg(t, 13.05, 13.9), 30, 90);

      /* room 2a: duplicate scanner. It remembers the hero, so the copy behind it is dropped */
      let scan = 0; for (let i = 0; i < CARDS.length; i++) { const c = CARDS[i]; if (c.k === 'q') continue; const T = tAt(c, X_DUP); scan = Math.max(scan, win(t, T - .35, T + .35, .15, .15)); }
      K.put(E.beam, 900 + Math.sin(now * 3) * 36, 0); K.setS(E.beam, 'opacity', Math.round((.3 + .7 * scan) * 100) / 100);
      K.setS(E.beamf, 'opacity', Math.round(scan * .1 * 100) / 100);
      K.pop(E.dm1, seg(t, 9.3, 9.7)); K.pop(E.dm2, win(t, 10.55, 12.3, .35, .3)); K.pop(E.dm3, win(t, 10.7, 12.3, .35, .3));
      K.setS(E.dfl, 'opacity', Math.round(win(t, 10.6, 11.5, .1, .6) * .3 * 100) / 100);
      lampSet(E.lp1, t, now, [10.6], [9.3]);

      /* room 2b: never-apply list stops the blocked company */
      K.show(E.nrow, win(t, 7.6, 9.6, .2, .4)); K.draw(E.nlink, seg(t, 7.7, 8.0)); K.setS(E.nlink, 'opacity', 1 - seg(t, 8.4, 8.7));
      K.put(E.pad, 0, 68 * (K.back(seg(t, 7.4, 7.7)) - io(seg(t, 9.3, 9.7))));
      lampSet(E.lp2, t, now, [7.7], [11.0]);

      /* room 2c: the bar. A level rises for each card; under the line it goes to the bin */
      let lv = 0, heroLv = 0;
      CARDS.forEach(c => { if (c.k !== 'low' && c.k !== 'hero') return; const T = tAt(c, X_BAR), k = (c.k === 'hero' ? .86 : .3 + c.n * .08) * win(t, T - .8, T + .7, .7, .35);
        if (k > lv) { lv = k; heroLv = c.k === 'hero'; } });
      const gh = Math.round(128 * lv); K.setA(E.gfill, 'height', gh); K.setA(E.gfill, 'y', 460 - gh);
      K.setA(E.gfill, 'class', heroLv ? (t > 13.05 ? 'f-done' : 'f-live') : 'f-agent2');
      lampSet(E.lp3, t, now, [8.3, 12.0, 15.5], [13.0]);

      /* room 2d: the picker tries résumé A, then B, and clips B on */
      let px = lerp(1610, 1555, io(seg(t, 15.6, 16.1))); px = lerp(px, 1665, io(seg(t, 16.5, 17.0))); px = lerp(px, 1610, io(seg(t, 18.6, 19.2)));
      K.put(E.car, px, 0); K.put(E.selg, px, 0); K.show(E.sel, win(t, 15.7, 18.5, .3, .3)); K.setA(E.sel, 'class', t < 17.1 ? 'la dash' : 'ld');
      K.draw(E.wa, seg(t, 15.5, 15.9)); K.draw(E.wb, seg(t, 15.6, 16.0));
      K.setS(E.wa, 'opacity', Math.round((1 - seg(t, 16.4, 16.8)) * 100) / 100); K.setS(E.wb, 'opacity', Math.round((1 - seg(t, 18.2, 18.6)) * 100) / 100);
      K.setA(E.wb, 'class', t > 17.1 ? 'la' : 'lg');
      const wOn = t > 17.1 && t < 18.2; if (wOn) { const wp = K.at(E.wb, 1 - (now * .9) % 1); K.setA(E.wdot, 'cx', Math.round(wp.x)); K.setA(E.wdot, 'cy', Math.round(wp.y)); } K.setS(E.wdot, 'opacity', wOn ? 1 : 0);
      K.setS(A.rsm[0], 'transform', `translateY(${Math.round(-7 * win(t, 15.9, 16.5, .2, .2) * 10) / 10}px)`);
      K.setS(A.rsm[0], 'opacity', Math.round(lerp(1, .45, win(t, 16.4, 19.2, .4, .5)) * 100) / 100);
      K.setS(A.rsm[1], 'transform', `translateY(${Math.round(-7 * win(t, 16.9, 18.4, .2, .3) * 10) / 10}px)`);
      K.pop(E.mtk, Math.max(win(t, 17.1, 19.3, .45, .3), seg(t, 28.6, 29.1)));
      const fk = seg(t, 17.3, 18.1), fp = K.hop([1665, 300], [X_BENCH + 23, BY - 33], fk, 36);
      K.put(E.fly, fp[0], fp[1], lerp(2.3, 1, io(fk)), 8 * fk); K.setS(E.fly, 'display', fk > 0 && fk < 1 ? '' : 'none');
      K.burst(E.bst2, seg(t, 18.1, 18.8), 14, 60);

      /* room 3: one notch per application, the shutter drops when the cap is full */
      A.notch.forEach((e, j) => { K.pop(e, seg(t, STEP[j] + .5, STEP[j] + .95)); K.setA(e, 'class', t < STEP[j] + 1.3 ? 'f-live' : 'f-agent'); });
      A.mnotch.forEach((e, j) => K.pop(e, seg(t, STEP[j] + 1.1, STEP[j] + 1.5)));
      K.burst(E.bst3, seg(t, 23.5, 24.4), 40, 130);
      K.setS(E.mfr, 'stroke', t > 23.5 ? K.C.agent : ''); K.setS(E.mfr, 'strokeWidth', t > 23.5 ? '2.4px' : '');
      K.put(E.shut, 0, lerp(-108, 0, K.back(seg(t, 24.3, 24.9))));
      K.rise(E.tmr, seg(t, 25.9, 26.5), 14);
      K.setA(E.hh, 'transform', `rotate(${Math.round(lerp(-60, 240, K.q2(seg(t, 19.8, 24.6))) + Math.sin(now * .5) * 4)})`);
      K.setA(E.mh, 'transform', `rotate(${Math.round((now * 70) % 360)})`);
      A.row.forEach((e, j) => K.slide(e, j < 4 ? seg(t, STEP[j] + 1.35, STEP[j] + 1.9) : seg(t, 25.3 + (j - 4) * .5, 25.9 + (j - 4) * .5), -26, 0));
      A.rdot.forEach((e, j) => { const done = t > (j === 3 ? 26.6 : STEP[j] + 2.7); K.setA(e, 'class', done ? 'f-done' : 'f-live');
        K.setA(e, 'r', done ? 7 : Math.round((6.5 + Math.sin(now * 6 + j) * 1.5) * 10) / 10); });
      K.burst(E.bst4, seg(t, 26.6, 27.5), 8, 46);
      K.setS(E.hrow, 'stroke', t > 26.6 ? K.C.done : K.C.live);
      /* per-portal caps: each application also uses one slot of its own portal */
      K.pop(E.ppn, seg(t, .4, .8)); K.setS(E.pwire, 'strokeDasharray', '2 8');
      let pk = 0; for (let j = 0; j < 4; j++) { const r = seg(t, STEP[j] + .5, STEP[j] + 1.0); if (r > 0 && r < 1) pk = r; }
      if (pk > 0) { const pp = K.at(E.pwire, pk); K.setA(E.pdot, 'cx', Math.round(pp.x)); K.setA(E.pdot, 'cy', Math.round(pp.y)); } K.setS(E.pdot, 'opacity', pk > 0 ? 1 : 0);
      [0, 2, 1, 3].forEach((j, n) => { const e = A.pseg[n]; K.pop(e, seg(t, STEP[j] + .95, STEP[j] + 1.4)); K.setA(e, 'class', t < STEP[j] + 1.9 ? 'f-live' : 'f-agent'); });
      K.setS(E.live, 'opacity', Math.round((.35 + .65 * K.tri(now * .8)) * 100) / 100);

      /* end frame: room names over the whole line */
      A.lbl.forEach(e => K.setS(e, 'opacity', Math.round((1 - seg(t, 27.3, 28.1)) * 100) / 100));   /* small labels would be unreadable in the wide shot */
      K.draw(E.flow, seg(t, 28.5, 29.6));
      K.stag(A.bdg, t, 28.7, .22, .5, K.pop);
      K.stag(A.big, t, 29.3, .1, .7, (e, k) => K.rise(e, k, 30));
      K.stag(A.btk, t, 29.9, .16, .45, K.pop);
      A.fdot.forEach((e, i) => { const f = (now * .11 + i / 3) % 1, x = 380 + f * 1870;
        K.setA(e, 'cx', Math.round(x)); K.setA(e, 'class', x > 1610 ? 'f-done' : 'f-live'); K.setS(e, 'opacity', Math.round(seg(t, 29.7, 30.2) * Math.min(1, f * 12, (1 - f) * 12) * 100) / 100); });
    }
  });

  /* where a card is at time t (pure) */
  function place(c, t) {
    const { seg, lerp, io } = K, o = { x: 0, y: BY, s: 1, r: 0, o: 1, grey: 0, cross: 0, clip: 0, dash: 0 };
    if (c.k === 'q') { o.o = seg(t, .4, .8); o.clip = 1; return queue(c, t, o); }
    const sx = SX[c.s], land = (sx - c.p) / V, d = land - .5;
    if (t < d) { o.o = 0; return o; }
    if (t < land) { const k = (t - d) / .5; o.x = sx; o.y = lerp(326, BY, k * k); o.s = lerp(.5, 1, K.ease(k)); o.o = seg(t, d, d + .12); return o; }
    o.x = c.p + V * t; o.y = BY - Math.sin(Math.PI * seg(t, land, land + .3)) * 7;
    if (c.k === 'low' || c.k === 'dup') {
      const low = c.k === 'low', X = low ? X_BAR : X_DUP, T = tAt(c, X), k = seg(t, T, T + .8);
      if (k > 0) { const p = K.hop([X, BY], low ? [1368 + c.n * 10, 664 - c.n * 12] : [998, 664], k, 24);
        o.x = p[0]; o.y = p[1]; o.r = io(k) * (low ? [16, -13, 21][c.n] : -15); o.grey = seg(t, T, T + .3); }
    } else if (c.k === 'block') {
      const T = tAt(c, X_NEV);
      if (t > T) { const p = K.hop([X_NEV, BY], [1236, 424], seg(t, 8.5, 9.3), 46);
        o.x = p[0] + K.vib(seg(t, T, T + .45), 5); o.y = p[1]; o.grey = seg(t, T + .2, T + .5); o.cross = seg(t, T + .1, T + .55); }
    } else {
      o.x = Math.min(o.x, X_END);
      const k1 = seg(t, c.b[0], c.b[0] + .8), k2 = seg(t, c.b[1], c.b[1] + .8);
      if (k1 > 0) { const p = K.hop([X_END, BY], [X_BENCH, BY], k1, 46); o.x = p[0]; o.y = p[1]; o.r = Math.sin(Math.PI * k1) * 6; }
      if (k2 > 0) { const p = K.hop([X_BENCH, BY], [SLOT[4], BY], k2, 56); o.x = p[0]; o.y = p[1]; o.r = Math.sin(Math.PI * k2) * 6; }
      o.clip = c.k === 'hero' ? seg(t, 18.1, 18.5) : seg(t, c.b[0] + 1.0, c.b[0] + 1.4);
      if (t >= c.q[1]) queue(c, t, o);
    }
    return o;
  }
  /* the queue in front of the cap gate: everybody moves up one slot at each STEP */
  function queue(c, t, o) {
    const { seg, lerp, io } = K, [n0, tj, mn] = c.q; let f = n0;
    STEP.forEach(T => { if (T < tj || f <= mn) return; const r = seg(t, T, T + .5); f = Math.max(mn, f - io(r)); o.y -= Math.sin(Math.PI * r) * 6; });
    const i = Math.min(Math.floor(f), SLOT.length - 2); o.x = lerp(SLOT[i], SLOT[i + 1], f - i);
    if (c.j != null) { const T = STEP[c.j] + .75, k = seg(t, T, T + .8);
      if (k > 0) { const p = K.hop([SLOT[0], BY], [2290, ROWY(c.j)], k, 60); o.x = p[0]; o.y = p[1]; o.s = lerp(1, .5, io(k)); o.o = 1 - seg(k, .7, 1); } }
    if (c.dash) o.dash = seg(t, c.dash, c.dash + .3);
    return o;
  }
  /* station lamp: gold while rejecting, mint when the hero clears it, idle grey otherwise */
  function lampSet(e, t, now, rej, ok) {
    const on = (arr, len) => arr.some(T => t >= T && t < T + len);
    K.setA(e, 'class', on(rej, 1.0) ? 'f-live' : on(ok, 1.2) ? 'f-done' : 'f-grey');
    K.setA(e, 'r', Math.round((4.6 + Math.sin(now * 5) * .6) * 10) / 10);
  }
})();
