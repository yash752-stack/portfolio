/* EYESIDE: left eye or right eye, from an iris-scanner photo, on CPU.
   Room 1 (x 0..1200)     a scanner photographs a drawn eye, the photo card pops out
   Room 2 (x 1200..2400)  the card and its mirror image, edge-direction ticks, the difference
   Room 3 (x 2400..3600)  two models vote, trays, the review desk, the stream and the figures
   Hero object: the photo card (data-e="h"). */
(() => {
  const K = PF.K, C = K.C, X3 = 2400, M = 96, LIFE = 16, POOL = 18, QK = .4, GK = .46;
  const SCL = 'M-44 3 Q-22 -22 4 -21 Q30 -19 44 -1 Q26 19 0 19 Q-24 19 -44 3Z';
  const LASH = [[-4, -21, -5, -27], [8, -21, 10, -28.5], [18, -19.5, 22, -27], [27, -16, 33, -22.5], [35, -10, 42, -15]];
  const A = [1560, 360], B = [2040, 360], SLOT = [X3 + 330, 240], TL = [X3 + 320, 586], TR = [X3 + 720, 586], DESK = [X3 + 935, 458];
  const BARH = [50, 34, 9, 5, 4, 5, 9, 34, 50];
  const RC = [X3 + 470, 500];
  const toDesk = u => { const v = 1 - u; return [v * v * SLOT[0] + 2 * u * v * RC[0] + u * u * DESK[0], v * v * SLOT[1] + 2 * u * v * RC[1] + u * u * DESK[1]]; };

  /* small card eye; tear duct on the left when dir = 1, on the right when dir = -1 */
  const eyeArt = dir => `<g transform="scale(${dir * .9} .9)">
    <path d="${SCL}" fill="${C.agent}" stroke="${C.grey}" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="2" cy="-1" r="14" class="f-graph"/><circle cx="2" cy="-1" r="9" fill="none" stroke="${C.agent2}" stroke-width=".8" opacity=".7"/>
    <circle cx="2" cy="-1" r="5.5" class="f-night"/><circle cx="-.5" cy="-5" r="2" fill="${C.ink}"/>
    <circle cx="-37" cy="3.5" r="3.6" fill="${C.skin2}"/>
    ${LASH.map(l => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke="${C.agent2}" stroke-width="1.1" stroke-linecap="round"/>`).join('')}
  </g>`;
  /* edge-direction grid: 9 x 5 strokes following the eye contour; the duct cells break the symmetry */
  const TK = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) {
    const x = -44 + c * 11, y = -33 + r * 11, dx = x, dy = y + 11;
    let a = Math.atan2(dx / 1600, -dy / 324) * 180 / Math.PI;
    const duct = c <= 1 && (r === 2 || r === 3), mir = c >= 7 && (r === 2 || r === 3);
    if (duct) a += 62;
    TK.push({ x, y, a: Math.round(a), c, r, d: duct || mir });
  }
  const ticks = n => TK.map(k => `<line data-a="tk${n}" x1="-3.6" x2="3.6" transform="translate(${k.x} ${k.y}) rotate(${k.a})" stroke="${C.agent}" stroke-width=".95" stroke-linecap="round"/>`).join('');
  /* the photo card, 120 x 96, centred on 0,0 */
  const card = (n, dir, tk) => `<g data-e="${n}" style="transform-box:view-box;transform-origin:0 0">
    <rect x="-56" y="-43" width="120" height="96" rx="12" class="sh"/>
    <rect data-e="${n}B" x="-60" y="-48" width="120" height="96" rx="12" class="cd"/>
    <rect x="-52" y="-40" width="104" height="58" rx="7" class="f-tint"/>
    <g transform="translate(0 -11)">${eyeArt(dir)}</g>
    ${tk ? `<rect data-e="${n}Dim" x="-52" y="-40" width="104" height="58" rx="7" fill="${C.card}"/><g>${ticks(n)}</g>` : ''}
    ${K.bars(-52, 26, [58, 36], 10, 5, 'f-line')}
    <circle data-e="${n}Dot" cx="44" cy="33" r="5.5" class="f-live"/>
    <g transform="translate(56 -44)"><g data-e="${n}Ok"><circle r="13" class="f-done"/><path d="M-6 0l4 4 8-8" class="lw"/></g></g>
  </g>`;
  const mini = () => `<g data-a="sc" style="transform-box:view-box;transform-origin:0 0"><rect x="-45" y="-34" width="96" height="76" rx="10" class="sh"/><rect data-a="scb" x="-48" y="-38" width="96" height="76" rx="10" class="cd"/>
    <rect x="-41" y="-31" width="82" height="44" rx="6" class="f-tint"/><ellipse cx="0" cy="-9" rx="27" ry="12" fill="${C.agent}" stroke="${C.grey}" stroke-width="1.2"/>
    <circle cx="0" cy="-9" r="8.500" class="f-graph"/><circle cx="0" cy="-9" r="3.500" class="f-night"/><rect x="-41" y="21" width="46" height="5" rx="2.500" class="f-line"/></g>`;
  const tile = (i, x) => `<g transform="translate(${x} 240)"><g data-a="tile">
    <rect x="-54" y="-59" width="116" height="130" rx="18" class="sh"/><rect data-e="t${i}b" x="-58" y="-65" width="116" height="130" rx="18" class="tl"/>
    <text class="l mid" y="-36">Model ${i}</text>
    <g transform="translate(0 8)"><circle data-e="sp${i}" r="17" class="lg dash"/><g data-a="think"><circle cx="-7" r="2.500" class="f-grey"/><circle r="2.500" class="f-grey"/><circle cx="7" r="2.500" class="f-grey"/></g></g>
    <g transform="translate(0 5)"><g data-e="v${i}g"><text data-e="v${i}" class="num mid" y="19" style="font-size:54px">L</text></g></g>
    <rect x="-38" y="45" width="76" height="7" rx="3.5" class="f-line"/><rect data-e="cf${i}" x="-38" y="45" width="0" height="7" rx="3.5" class="f-agent2"/>
  </g></g>`;
  const tray = (x, back) => back ? `<g transform="translate(${x} 600)"><g data-a="trayB"><rect x="-78" y="-48" width="156" height="90" rx="10" class="f-tint" stroke="${C.grey}" stroke-width="1.5"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<g transform="translate(0 ${-20 - i * 9})"><rect data-a="st${x}" x="-62" y="0" width="124" height="7" rx="3.500" class="cd"/></g>`).join('')}</g></g>`
    : `<g transform="translate(${x} 600)"><g data-a="trayF"><path d="M-84 -4H92L80 56Q79 62 72 62H-64Q-71 62 -72 56Z" class="sh"/><path d="M-88 -10H88L76 50Q75 56 68 56H-68Q-75 56 -76 50Z" class="f-graph" stroke="${C.agent2}" stroke-width="1.500"/>
      <text class="mid tp" y="33" style="font-size:26px;font-weight:600">${x < 500 ? 'Left' : 'Right'}</text></g></g>`;
  const bigPill = (e, txt, cls) => `<g transform="translate(610 345)"><g data-e="${e}"><rect x="-82" y="-21" width="164" height="42" rx="21" class="${cls}"/><text class="mid tw" y="8" style="font-size:22px;font-weight:600">${txt}</text></g></g>`;

  PF.scene({
    id: 'eyeside', label: 'A scanner photo of an eye is compared with its mirror image, two models vote left or right, unsure photos go to a person, and 68,235 photos are sorted at 97.6% accuracy', dur: 34,
    svg: `
  <rect width="1200" height="760" class="f-card"/>
  <g data-e="world" style="transform-box:view-box;transform-origin:0 0">
    <!-- ROOM 1 back: the drawn eye -->
    <g transform="translate(300 400)">
      <g data-e="plate"><circle r="172" cx="4" cy="7" class="sh"/><circle r="172" class="f-ground"/><circle data-e="plateR" r="154" class="lg dash"/></g>
      <g transform="scale(3.2)">
        <clipPath id="eyeside-clip"><path d="${SCL}"/></clipPath>
        <g data-e="ball"><path d="${SCL}" fill="${C.agent}"/>
          <g clip-path="url(#eyeside-clip)">
            <g data-e="iris" style="transform-box:view-box;transform-origin:0 0"><circle r="14" class="f-graph"/>
              <g data-e="spokes" style="transform-box:view-box;transform-origin:0 0">${Array.from({ length: 14 }, (_, i) => `<line x1="0" y1="-7.500" x2="0" y2="-12.500" transform="rotate(${i * 360 / 14})" stroke="${C.agent2}" stroke-width=".7" stroke-linecap="round" opacity=".75"/>`).join('')}</g>
              <circle r="14" fill="none" stroke="${C.agent2}" stroke-width=".7"/><circle data-e="pupil" r="5.500" class="f-night"/><circle cx="-2.500" cy="-4" r="2" fill="${C.ink}"/></g>
            <g data-e="lid" style="transform-box:view-box;transform-origin:0 0"><rect x="-50" y="-74" width="100" height="50" class="f-tint"/><line x1="-50" y1="-24" x2="50" y2="-24" stroke="${C.grey}" stroke-width=".7"/></g>
          </g>
        </g>
        <path data-e="eyeO" d="${SCL}" class="ln" style="stroke-width:.75px"/>
        ${LASH.concat([[-14, -19, -17, -25], [40, -5, 47, -8]]).map(l => `<line data-a="lash" x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" class="ln" style="stroke-width:.75px"/>`).join('')}
        <g transform="translate(-37 3.500)"><g data-e="duct"><circle r="3.800" fill="${C.skin2}"/></g></g>
        <path data-e="brow" d="M-34 -31 Q2 -45 41 -28" class="li" style="stroke-width:1.300px"/>
        <path data-e="lowl" d="M-27 23 Q2 29 30 19" class="l2" style="stroke-width:.6px"/>
      </g>
    </g>
    <polygon data-e="beam" points="590,388 590,412 452,482 452,318" class="f-agent2" opacity=".2"/>
    ${[[150, 318, 1, 1], [450, 318, -1, 1], [150, 482, 1, -1], [450, 482, -1, -1]].map(b => `<path data-a="brk" class="ln" d="M${b[0]} ${b[1] + 26 * b[3]}V${b[1] + 8 * b[3]}Q${b[0]} ${b[1]} ${b[0] + 8 * b[2]} ${b[1]}H${b[0] + 26 * b[2]}"/>`).join('')}
    <g data-e="sline" style="transform-box:view-box;transform-origin:0 0"><rect x="-26" y="-78" width="26" height="156" class="f-live" opacity=".13"/><line y1="-80" y2="80" class="la"/></g>
    <circle data-e="fl1" cx="300" cy="400" r="40" class="l2"/><circle data-e="fl2" cx="590" cy="400" r="6" class="la"/>
    <g transform="translate(700 590)"><g data-e="cpu">${K.icon('cpu', -52, -7, 30)}<text class="l" x="-30" y="0">CPU only</text></g></g>

    <!-- ROOM 2 back: the light table -->
    <g data-e="panel"><rect x="1386" y="180" width="840" height="338" rx="30" class="sh"/><rect x="1380" y="172" width="840" height="338" rx="30" class="f-ground"/></g>
    <rect data-a="slot2" x="1404" y="235" width="312" height="250" rx="30" class="lg dash"/><rect data-a="slot2" x="1884" y="235" width="312" height="250" rx="30" class="lg dash"/>
    <line data-e="axis" x1="1800" y1="232" x2="1800" y2="490" class="l2 dash"/>
    <g transform="translate(1800 208)"><g data-e="flip"><path d="M-7 -9L-19 0L-7 9ZM7 -9L19 0L7 9Z" class="f-agent"/></g></g>
    <text data-e="labA" x="1560" y="216" class="l mid">Photo</text><text data-e="labB" x="2040" y="216" class="l mid">Mirror image</text>
    <path data-a="w2" class="l2" d="M1560 492 C1560 572 1620 606 1694 606"/><path data-a="w2" class="l2" d="M2040 492 C2040 572 1980 606 1906 606"/>
    <g data-e="meter"><line x1="1704" y1="614" x2="1896" y2="614" class="lg"/><text x="1800" y="656" class="l mid">Edge directions (HOG)</text></g>
    ${BARH.map((h, i) => `<rect data-a="mb" x="${1800 + (i - 4) * 20 - 7}" y="608" width="14" height="4" rx="4" class="${h > 20 ? 'f-live' : 'f-grey'}"/>`).join('')}
    <circle data-a="wd2" r="4.500" class="f-live"/><circle data-a="wd2" r="4.500" class="f-live"/><circle data-a="wd2" r="4.500" class="f-live"/><circle data-a="wd2" r="4.500" class="f-live"/>

    <!-- ROOM 3 back: gate, model tiles, tray backs, desk -->
    <g transform="translate(${X3} 0)">
      <rect data-e="slot3" x="262" y="186" width="136" height="108" rx="16" class="lg dash"/>
      <path data-e="rail" class="l2 dot" d="M-150 240H262"/><path data-a="rch" class="l2" d="M196 232l8 8-8 8"/><path data-a="rch" class="l2" d="M216 232l8 8-8 8"/><path data-a="rch" class="l2" d="M236 232l8 8-8 8"/>
      <path data-a="lk" class="l2" d="M398 240H482"/><path data-a="lk" class="l2" d="M598 240H622"/>
      <path data-e="wL" class="l2" d="M330 294 C330 400 320 440 320 548"/><path data-e="wR" class="l2" d="M330 294 C330 440 720 400 720 548"/>
      <path data-e="wD" class="la" d="M692 345 C800 345 830 440 874 492"/>
      ${tile(1, 540)}${tile(2, 680)}
      ${bigPill('pillA', 'Both agree', 'f-done')}${bigPill('pillD', 'Disagree', 'f-live')}
      <circle data-a="wd3" r="4.500"/><circle data-a="wd3" r="4.500"/><circle data-a="wd3" r="4.500"/><circle data-a="wd3" r="4.500"/>
      <circle data-a="rd" cy="240" r="4" class="f-live"/><circle data-a="rd" cy="240" r="4" class="f-live"/><circle data-a="rd" cy="240" r="4" class="f-live"/>
      ${tray(320, 1)}${tray(720, 1)}
      <g data-e="desk">
        <path d="M1000 502 Q1000 452 1045 450 Q1090 452 1090 502Z" class="f-agent2"/>
        <g data-e="head" style="transform-box:view-box;transform-origin:0 0"><circle r="24" fill="${C.skin}"/><path d="M-25 -2 Q-27 -28 0 -28 Q27 -28 25 -2 Q14 -14 0 -14 Q-14 -14 -25 -2Z" class="f-hair"/></g>
        <rect x="874" y="506" width="264" height="13" rx="6.500" class="sh"/><rect x="870" y="500" width="264" height="13" rx="6.500" class="f-agent2"/>
        <rect x="892" y="513" width="9" height="50" rx="3" class="f-grey"/><rect x="1103" y="513" width="9" height="50" rx="3" class="f-grey"/>
        
        </g>
      <text data-e="deskL" x="1002" y="600" class="l mid">Person decides</text>
      <g transform="translate(520 620)"><g data-e="cntG"><text data-e="cnt" class="num mid">0</text><text data-e="cntL" class="l t2 mid" y="32">photos sorted</text></g></g>
      <g transform="translate(1000 152)"><g data-e="acc"><text data-e="accN" class="num mid" style="font-size:68px">97.6%</text></g></g>
      <text data-e="acc1" x="1000" y="192" class="l mid">cross-validated accuracy</text>
      <text data-e="acc2" x="1000" y="222" class="l t2 mid" style="font-weight:500">207 hand-labelled images</text>
    </g>

    <!-- the cards -->
    ${card('d', 1, true)}${card('h', 1, true)}${card('c2', -1, false)}
    ${Array.from({ length: POOL }, mini).join('')}

    <!-- fronts: things the cards pass behind, and things that sit over them -->
    <g transform="translate(700 400)"><g data-e="scan">
      <rect x="-9" y="60" width="18" height="70" class="f-line"/><rect x="-62" y="126" width="124" height="15" rx="7.500" class="f-grey"/>
      <rect x="-76" y="-55" width="160" height="124" rx="22" class="sh"/>
      <rect x="-114" y="-30" width="40" height="60" rx="9" class="f-agent"/><ellipse cx="-112" cy="0" rx="6" ry="24" class="f-night"/><path d="M-113 -14v9" class="lw" style="stroke-width:1.5px"/>
      <rect x="-80" y="-62" width="160" height="124" rx="22" class="cd"/>
      <rect x="-64" y="-67" width="128" height="7" rx="3.500" class="f-agent2"/>
      <rect x="-56" y="-42" width="100" height="62" rx="11" class="f-night" stroke="${C.line}" stroke-width="1.500"/>
      <g transform="translate(-6 -11) scale(.72)"><path data-e="sEye" d="${SCL}" class="li" style="stroke-width:2px"/><circle data-e="sIris" cx="2" cy="-1" r="9" class="li" style="stroke-width:2px"/></g>
      <line data-e="sScan" y1="-36" y2="14" class="la"/>
      <rect x="-56" y="32" width="100" height="8" rx="4" class="f-line"/><rect data-e="sProg" x="-56" y="32" width="0" height="8" rx="4" class="f-agent"/>
      <circle data-e="led" cx="61" cy="-42" r="5.500" class="f-grey"/><circle cx="61" cy="-22" r="3" class="f-line"/><circle cx="61" cy="-10" r="3" class="f-line"/>
    </g></g>
    <circle data-a="ring2" cx="1473.400" cy="339.600" r="34" class="la"/><circle data-a="ring2" cx="2126.600" cy="339.600" r="34" class="la"/>
    <circle data-a="rb2" cx="1473.400" cy="339.600" r="30" class="la"/><circle data-a="rb2" cx="2126.600" cy="339.600" r="30" class="la"/>
    <g transform="translate(${X3} 0)">
      ${tray(320, 0)}${tray(720, 0)}
      <circle data-a="tb" cx="320" cy="585" r="20" class="ld"/><circle data-a="tb" cx="720" cy="585" r="20" class="ld"/>
    </g>
    <g data-e="loupe" style="transform-box:view-box;transform-origin:0 0"><circle r="16" fill="${C.ink}" opacity=".22"/><circle r="16" class="li" style="stroke-width:2.600px"/><path d="M12 12l11 11" class="li" style="stroke-width:4px"/></g>
    <path data-e="arm" d="M0 0" fill="none" stroke="${C.agent2}" stroke-width="14" stroke-linecap="round"/><circle data-e="hand" r="10" fill="${C.skin}"/>
  </g>
  <text data-a="cap" x="60" y="80" class="xl">Left eye or right eye?</text>
  <text data-a="cap" x="60" y="80" class="xl">Compare the photo with its mirror</text>
  <text data-a="cap" x="60" y="80" class="xl">Two models must agree</text>
  <text data-a="cap" x="60" y="80" class="xl">Unsure goes to a person</text>
  <text data-a="cap" x="60" y="80" class="xl">Left or right eye, sorted on CPU</text>`,

    init(E, K) {
      /* measure every drawn-on or followed path while it is still rendered */
      [E.eyeO, E.brow, E.lowl, E.wL, E.wR, E.wD, E.sEye, E.rail, ...E.A.rch, ...E.A.lash, ...E.A.brk, ...E.A.w2, ...E.A.lk, ...E.A.ring2].forEach(p => { K.draw(p, 1); K.at(p, 0); });
    },

    frame(t, now, E, K) {
      const { seg, lerp, io, ease } = K, C = K.C, G = E.A;
      /* place a card: translate, rotate, then scale (sx lets the copy flip into its mirror image) */
      const P = (e, x, y, s = 1, r = 0, sx = 1) => K.setA(e, 'transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${(s * sx).toFixed(3)} ${s.toFixed(3)})`);
      const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

      /* ---------- camera ---------- */
      const [cx, cy, cz] = K.camK(t, [500, 400, 1.12], [[4.0, 5.2, 570, 385, 1.2], [5.6, 7.5, 1800, 390, 1.08, .1], [9.6, 11.2, 1800, 404, 1.13],
        [13.0, 15.0, X3 + 612, 396, 1.04, .1], [20.7, 22.3, X3 + 676, 400, 1.09, .03], [25.0, 26.8, X3 + 600, 388, 1, .03]]);
      K.cam(E.world, cx, cy, cz);
      [[.2, 5.7], [7.2, 13.1], [14.7, 20.7], [20.8, 25.5], [25.8, 99]].forEach((w, i) => K.rise(G.cap[i], K.win(t, w[0], w[1], .5, .35), 12));

      /* ---------- chapter 1: the scanner photographs a drawn eye ---------- */
      K.pop(E.plate, seg(t, .1, .55)); K.setA(E.plateR, 'transform', `rotate(${(now * 5) % 360})`);
      K.pop(E.scan, seg(t, .25, .7));
      K.draw(E.eyeO, seg(t, .5, 1.3)); K.show(E.ball, seg(t, .9, 1.3));
      K.stag(G.lash, t, 1.1, .08, .3, (e, k) => K.draw(e, k));
      K.pop(E.duct, seg(t, 1.5, 1.95)); K.draw(E.brow, seg(t, 1.3, 1.8)); K.draw(E.lowl, seg(t, 1.4, 1.9));
      K.rise(E.cpu, seg(t, 1.0, 1.6), 14);
      const scanning = t > 2.1 && t < 3.95, sk = seg(t, 2.2, 3.8);
      const blink = scanning ? 0 : Math.max(0, 1 - Math.abs(((now + 1.2) % 4.2) - .16) / .16);
      K.put(E.lid, 0, 46 * blink);
      K.put(E.iris, 2 + (scanning ? 0 : Math.sin(now * .7) * 1.6), -1);
      K.setA(E.spokes, 'transform', `rotate(${(now * 9) % 360})`);
      K.setA(E.pupil, 'r', (5.5 - 1.6 * K.win(t, 2.2, 4.1, .5, .5) + Math.sin(now * 1.7) * .25).toFixed(2));
      K.stag(G.brk, t, 1.7, .1, .45, (e, k) => K.draw(e, k));
      K.show(E.beam, K.win(t, 2.0, 4.0, .3, .15));
      const sx = 162 + 276 * K.tri(sk);
      K.put(E.sline, sx, 400); K.show(E.sline, K.win(t, 2.15, 3.85, .12, .12));
      K.setA(E.sProg, 'width', (100 * sk).toFixed(1));
      K.setA(E.sScan, 'transform', `translate(${(-50 + 88 * K.tri(scanning ? sk : now * .25)).toFixed(1)} 0)`);
      K.draw(E.sEye, seg(t, 2.2, 3.0)); K.show(E.sIris, seg(t, 2.9, 3.2));
      K.setA(E.led, 'class', scanning ? (Math.sin(t * 16) > 0 ? 'f-live' : 'f-line') : (t > 3.95 && Math.sin(now * 2.4) > .2 ? 'f-agent2' : 'f-grey'));
      K.burst(E.fl1, seg(t, 3.85, 4.5), 60, 200); K.burst(E.fl2, seg(t, 3.85, 4.4), 8, 60);

      /* ---------- chapter 2: photo against its own mirror image ---------- */
      K.rise(E.panel, seg(t, 6.2, 6.9), 30);
      G.slot2.forEach((e, i) => K.show(e, seg(t, 6.6 + i * .2, 7.1 + i * .2)));
      K.rise(E.labA, seg(t, 7.4, 8.0), 12); K.rise(E.labB, seg(t, 9.3, 9.9), 12);
      K.show(E.axis, seg(t, 7.7, 8.2)); K.pop(E.flip, seg(t, 7.9, 8.35));
      K.setS(E.flip, 'transform', `scale(${((.72 + .28 * K.back(seg(t, 7.9, 8.35))) * (1 + .35 * Math.sin(Math.PI * seg(t, 8.2, 9.6)))).toFixed(3)})`);
      /* the copy leaves A, flips about its vertical axis and lands at B */
      const dk = seg(t, 8.2, 9.6), dp = K.hop(A, B, dk, 6);
      P(E.d, dp[0], dp[1], 2.6, 0, Math.cos(Math.PI * io(dk)) || .001);
      K.show(E.d, seg(t, 8.15, 8.3)); K.show(E.dOk, 0); K.show(E.dDot, 0);
      /* edge-direction strokes wash over both cards, column by column */
      const tkOff = 1 - seg(t, 12.75, 13.0), dim = seg(t, 9.6, 10.0) * .62, diff = seg(t, 11.5, 12.0);
      K.setS(E.hDim, 'opacity', (dim * tkOff).toFixed(2)); K.setS(E.dDim, 'opacity', dim.toFixed(2));
      const pulse = .5 + .5 * Math.sin(now * 5);
      TK.forEach((m, i) => {
        const k = seg(t, 9.8 + m.c * .13 + m.r * .04, 10.2 + m.c * .13 + m.r * .04), hot = m.d && diff > 0;
        /* written out for both cards: no array and closure per mark per frame */
        const sc = hot ? C.live : C.agent, sw = hot ? (1.5 + .4 * pulse * diff).toFixed(2) : '.95', eh = G.tkh[i], ed = G.tkd[i];
        K.show(eh, k * tkOff); K.setS(eh, 'stroke', sc); K.setS(eh, 'strokeWidth', sw);
        K.show(ed, k); K.setS(ed, 'stroke', sc); K.setS(ed, 'strokeWidth', sw);
      });
      G.ring2.forEach((e, i) => { K.draw(e, seg(t, 11.6 + i * .15, 12.15 + i * .15)); K.setS(e, 'opacity', i === 0 ? tkOff : 1); });
      G.rb2.forEach((e, i) => K.burst(e, t > 11.9 && (i || t < 12.8) ? ((now * .7 + i * .5) % 1) : 0, 34, 62));
      K.rise(E.meter, seg(t, 7.6, 8.2), 12);
      G.w2.forEach((e, i) => K.draw(e, seg(t, 10.9 + i * .15, 11.5 + i * .15)));
      G.mb.forEach((e, i) => { const h = 4 + (BARH[i] - 4) * K.back(seg(t, 11.9 + Math.abs(i - 4) * .09, 12.4 + Math.abs(i - 4) * .09)) + (BARH[i] > 20 && t > 12.4 ? pulse * 3 : 0);
        K.setA(e, 'class', BARH[i] > 20 && t > 11.9 ? 'f-live' : 'f-grey'); K.setA(e, 'height', h.toFixed(1)); K.setA(e, 'y', (612 - h).toFixed(1)); K.show(e, seg(t, 7.9 + i * .05, 8.2 + i * .05)); });
      G.wd2.forEach((e, i) => { if (t > 11.6) { const p = K.at(G.w2[i % 2], (now * .55 + (i > 1 ? .5 : 0)) % 1); K.setA(e, 'cx', p.x.toFixed(1)); K.setA(e, 'cy', p.y.toFixed(1)); } K.show(e, t > 11.6 ? 1 : 0); });

      /* ---------- chapter 3: two models vote; trays; the review desk ---------- */
      K.show(E.slot3, seg(t, 13.6, 14.1));
      G.tile.forEach((e, i) => K.pop(e, seg(t, 13.8 + i * .25, 14.3 + i * .25)));
      G.trayB.forEach((e, i) => K.rise(e, seg(t, 14.0 + i * .25, 14.7 + i * .25), 26));
      G.trayF.forEach((e, i) => K.rise(e, seg(t, 14.0 + i * .25, 14.7 + i * .25), 26));
      K.rise(E.desk, seg(t, 14.4, 15.1), 26); K.rise(E.deskL, seg(t, 21.6, 22.2), 12);
      G.lk.forEach((e, i) => K.draw(e, seg(t, 14.9 + i * .2, 15.3 + i * .2)));
      K.draw(E.rail, seg(t, 14.2, 15.0)); G.rch.forEach((e, i) => { K.draw(e, seg(t, 14.9 + i * .1, 15.2 + i * .1)); K.setS(e, 'opacity', (.35 + .65 * K.tri(now * 1.2 - i * .22)).toFixed(2)); });
      G.rd.forEach((e, i) => { const k = (now * .5 + i / 3) % 1; K.setA(e, 'cx', (-150 + 412 * k).toFixed(1)); K.show(e, t > 25.7 ? Math.min(1, k * 6, (1 - k) * 6) : 0); });
      K.draw(E.wL, seg(t, 14.8, 15.6)); K.draw(E.wR, seg(t, 15.0, 15.9)); K.draw(E.wD, seg(t, 20.9, 21.5)); K.setS(E.wD, 'stroke', t < 25.6 ? C.live : C.agent2);

      /* the stream: POOL elements recycled over M cards, each a pure function of U */
      const UU = tt => (M + LIFE) * K.q2(seg(tt, 25.7, 31.5)), U = UU(t), side = j => j % 11 === 5 && j < M - 8 ? 'rev' : ((j * 7 + 3) % 5 < 3 ? 'L' : 'R');
      const streaming = t >= 25.7;
      G.sc.forEach((e, n) => {
        const j = Math.floor((U - n) / POOL) * POOL + n, p = (U - j) / LIFE;
        if (streaming && n === (M - 1) % POOL && U - (M - 1) >= QK * LIFE) { /* the last card stays in the gate, verified */
          P(e, SLOT[0], SLOT[1], lerp(.74, 1.12, K.back(seg(t, 31.0, 31.5)))); K.show(e, 1); K.setS(G.scb[n], 'stroke', C.done); K.setS(G.scb[n], 'strokeWidth', '2.2'); return; }
        K.setS(G.scb[n], 'strokeWidth', '1.5');
        if (!streaming || j < 0 || j >= M || p >= 1 || U <= 0) { K.show(e, 0); return; }
        const sd = side(j); let x, y, s = .74, o = Math.min(1, p * 8), col = C.line;
        if (p < QK) { const k = p / QK; x = lerp(SLOT[0] - 560, SLOT[0], k); y = SLOT[1] + Math.sin(k * Math.PI * 3 + j) * 7; }
        else if (p < GK) { x = SLOT[0]; y = SLOT[1]; col = sd === 'rev' ? C.live : C.done; }
        else { const k = (p - GK) / (1 - GK), w = sd === 'R' ? K.at(E.wR, io(k)) : 0, q = sd === 'rev' ? toDesk(io(k)) : sd === 'R' ? [w.x + X3, w.y - 54 + 132 * io(k)] : K.hop(SLOT, [TL[0], 626], k, 10);
          x = q[0]; y = q[1]; s = lerp(.74, .68, k); col = sd === 'rev' ? C.live : C.done; if (sd === 'rev') o = Math.min(1, (1 - k) * 4); }
        P(e, x, y, s, sd === 'R' && p > GK ? 8 * Math.sin((p - GK) / (1 - GK) * Math.PI) : 0); K.show(e, o); K.setS(G.scb[n], 'stroke', col);
      });

      /* verdict state for the two model tiles */
      let va = 'L', vb = 'L', ka = 0, kb = 0, st = 'A', ks = 0;
      if (t < 18.25) { const off = 1 - seg(t, 17.9, 18.2); ka = seg(t, 16.0, 16.45) * off; kb = seg(t, 16.45, 16.9) * off; ks = seg(t, 17.0, 17.45) * off; }
      else if (t < 25.7) { const off = 1 - seg(t, 25.3, 25.6); vb = 'R'; st = 'D'; ka = seg(t, 19.7, 20.15) * off; kb = seg(t, 20.15, 20.6) * off; ks = seg(t, 20.6, 21.05) * off; }
      else { const jg = K.clamp(Math.floor(UU(Math.floor(t * 7) / 7) - QK * LIFE), 0, M - 1), sd = side(jg), on = seg(t, 26.9, 27.2);
        va = sd === 'R' ? 'R' : 'L'; vb = sd === 'L' ? 'L' : 'R'; st = sd === 'rev' ? 'D' : 'A'; ka = kb = ks = on; }
      const resolved = ks > 0, vc = resolved ? (st === 'A' ? 'num mid td' : 'num mid') : 'num mid';
      K.text(E.v1, va); K.text(E.v2, vb); K.setA(E.v1, 'class', vc); K.setA(E.v2, 'class', st === 'D' && resolved ? 'num mid ta' : vc);
      K.pop(E.v1g, ka); K.pop(E.v2g, kb);
      [[E.sp1, E.t1b, ka], [E.sp2, E.t2b, kb]].forEach(([sp, b, k], i) => {
        K.setA(sp, 'transform', `rotate(${((now * 90) * (i ? -1 : 1)) % 360})`); K.show(sp, k > 0 ? 0 : seg(t, 14.6, 15.0));
        K.show(G.think[i], k > 0 ? 0 : seg(t, 14.6, 15.0) * (.45 + .55 * K.tri(now * 1.6 + i * .3)));
        K.setS(b, 'stroke', resolved ? (st === 'A' ? C.done : C.live) : k > 0 ? C.agent2 : C.line);
      });
      K.setA(E.cf1, 'width', (76 * .9 * ease(ka)).toFixed(1)); K.setA(E.cf2, 'width', (76 * (st === 'D' ? .46 : .86) * ease(kb)).toFixed(1));
      K.setA(E.cf1, 'class', resolved && st === 'A' ? 'f-done' : 'f-agent2'); K.setA(E.cf2, 'class', resolved ? (st === 'A' ? 'f-done' : 'f-live') : 'f-agent2');
      K.pop(E.pillA, st === 'A' ? ks : 0); K.pop(E.pillD, st === 'D' ? ks : 0);
      G.lk.forEach(e => K.setS(e, 'stroke', resolved ? (st === 'A' ? C.done : C.live) : C.agent2));

      /* ---------- the hero card: scanner -> light table -> gate -> Left tray ---------- */
      let hp, hs = 1, hr = 0;
      if (t < 5.6) { hp = [700, lerp(395, 252, K.spr(seg(t, 4.0, 5.0)))]; hr = K.vib(seg(t, 4.0, 4.9), 3); }
      else if (t < 13.0) { const k = seg(t, 5.6, 7.4); hp = K.hop([700, 252], A, k, 90); hs = lerp(1, 2.6, io(k)); hr = Math.sin(Math.PI * k) * -7; }
      else if (t < 17.5) { const k = seg(t, 13.0, 14.9); hp = K.hop(A, SLOT, k, 70); hs = lerp(2.6, 1, io(k)); hr = Math.sin(Math.PI * k) * 6; }
      else { const k = seg(t, 17.5, 18.4); hp = [lerp(SLOT[0], TL[0], io(k)), lerp(SLOT[1], TL[1], k * k) - Math.sin(Math.PI * seg(t, 18.4, 18.75)) * 7]; hs = lerp(1, .8, k); hr = -4 * k; }
      P(E.h, hp[0], hp[1], hs, hr); K.show(E.h, seg(t, 3.95, 4.05));
      const hOk = seg(t, 17.0, 17.45);
      K.setS(E.hB, 'stroke', hOk > 0 ? C.done : t > 9.6 ? C.live : C.line); K.setS(E.hB, 'strokeWidth', hOk > 0 || t > 9.6 ? '2.2' : '1.5');
      K.setA(E.hDot, 'class', hOk > 0 ? 'f-done' : 'f-live'); K.setA(E.hDot, 'r', (5.5 + (hOk > 0 ? 0 : Math.sin(now * 6) * 1.2)).toFixed(1)); K.pop(E.hOk, hOk);

      /* ---------- the second card: disagreement -> desk -> placed by hand ---------- */
      const rest = [X3 + 1000, 493], sh = [X3 + 1014, 474];
      let c2p, c2s = 1, c2r = 0;
      if (t < 21.2) { const k = seg(t, 18.4, 19.5); c2p = K.hop([SLOT[0] - 480, 262], SLOT, k, -22); c2p[0] += K.vib(seg(t, 20.6, 21.1), 6); c2r = Math.sin(Math.PI * k) * 5; }
      else if (t < 24.0) { const k = seg(t, 21.2, 22.4); c2p = toDesk(io(k)); c2s = lerp(1, .9, k); c2r = Math.sin(Math.PI * k) * 8; }
      else { const k = seg(t, 24.0, 25.0); c2p = K.hop(DESK, TR, k, 90); c2s = lerp(.9, .8, k); c2r = lerp(0, 4, k) - Math.sin(Math.PI * k) * 8; }
      P(E.c2, c2p[0], c2p[1], c2s, c2r); K.show(E.c2, seg(t, 18.4, 18.6));
      const c2ok = seg(t, 25.0, 25.45);
      K.setS(E.c2B, 'stroke', c2ok > 0 ? C.done : t > 20.6 ? C.live : C.line); K.setS(E.c2B, 'strokeWidth', c2ok > 0 || t > 20.6 ? '2.2' : '1.5');
      K.setA(E.c2Dot, 'class', c2ok > 0 ? 'f-done' : 'f-live'); K.pop(E.c2Ok, c2ok);
      /* the person: loupe over the card, then the arm carries it to the tray */
      const lk = io(seg(t, 22.4, 22.8)) * (1 - io(seg(t, 23.5, 23.9))), la = (t - 22.4) * 4.2;
      const lp = mix([X3 + 1094, 480], [DESK[0] + Math.cos(la) * 24, DESK[1] - 12 + Math.sin(la * 1.3) * 12], lk);
      K.put(E.loupe, lp[0], lp[1], 1, lerp(30, 0, lk)); K.show(E.loupe, seg(t, 14.6, 15.0));
      const reach = io(seg(t, 23.6, 24.0)), back = io(seg(t, 25.05, 25.7)), sway = streaming && t < 31.3 ? Math.sin(t * 5) * 16 : Math.sin(now * 1.3) * 3;
      let hd = mix([rest[0] + sway, rest[1] - Math.abs(sway) * .3], [DESK[0] + 40, DESK[1] + 8], reach);
      if (t >= 24.0) { hd = mix([c2p[0] + 38, c2p[1] + 6], [rest[0] + sway, rest[1]], back); hd[1] -= Math.sin(Math.PI * back) * 86; }
      K.put(E.hand, hd[0], hd[1]); K.show(E.hand, seg(t, 14.6, 15.0)); K.show(E.arm, seg(t, 14.6, 15.0));
      K.setA(E.arm, 'd', `M${sh[0]} ${sh[1]} Q${((sh[0] + hd[0]) / 2).toFixed(1)} ${lerp(Math.max(sh[1], hd[1]) + 18, (sh[1] + hd[1]) / 2 - 46, K.clamp((Math.abs(sh[0] - hd[0]) - 30) / 150, 0, 1)).toFixed(1)} ${hd[0].toFixed(1)} ${hd[1].toFixed(1)}`);
      const look = lk > 0 ? -9 : t > 24 && t < 25.6 ? -14 * Math.sin(Math.PI * seg(t, 24.0, 25.6)) : 0;
      K.put(E.head, 1045, 418 + Math.sin(now * 1.5) * 1.2, 1, look + Math.sin(now * .9) * 2);

      /* ---------- trays, counter, wires, final figures ---------- */
      G.tb.forEach((e, i) => K.burst(e, i ? seg(t, 25.0, 25.7) : seg(t, 18.4, 19.1), 20, 90));
      const prog = seg(t, 26.8, 31.2);
      [G.st320, G.st720].forEach((rows, s) => rows.forEach((e, i) => K.pop(e, seg(prog, (i + s * .5) / 6.6, (i + s * .5) / 6.6 + .08))));
      const n = t < 18.4 ? 0 : t < 25.0 ? 1 : Math.round(lerp(2, 68235, K.q2(seg(t, 25.9, 31.4))));
      if (E._n !== n) { E._n = n; E._ns = n.toLocaleString('en-US'); } K.text(E.cnt, E._ns);   /* format only when the number changes */ K.text(E.cntL, n === 1 ? 'photo sorted' : 'photos sorted'); K.pop(E.cntG, seg(t, 18.3, 18.75));
      K.setS(E.cnt, 'fill', t >= 31.4 ? C.done : C.ink);
      G.wd3.forEach((e, i) => { const k = (now * .45 + i * .5) % 1, on = i % 2 ? t > 25.2 : t > 18.4;
        if (on) { const p = K.at(i % 2 ? E.wR : E.wL, k); K.setA(e, 'cx', p.x.toFixed(1)); K.setA(e, 'cy', p.y.toFixed(1)); }
        K.setA(e, 'class', k > .75 ? 'f-done' : 'f-live');
        K.show(e, on ? Math.min(1, k * 6, (1 - k) * 6) : 0); });
      K.pop(E.acc, seg(t, 31.5, 32.0)); K.count(E.accN, 0, 97.6, seg(t, 31.5, 32.5), v => v.toFixed(1) + '%');
      K.rise(E.acc1, seg(t, 32.0, 32.6), 12); K.rise(E.acc2, seg(t, 32.3, 32.9), 12);
    }
  });
})();
