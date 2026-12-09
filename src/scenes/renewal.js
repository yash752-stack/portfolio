/* RENEWAL: a sheet checks itself every morning and sends renewal alerts.
   Rooms (world coords): sheet + clock + day calendar (x 0..800), four channel
   phones over a bell hub (x 870..1555, y 40..460), log tab (x 870..1555, y 480..770).
   Hero object: the gold bell card that hops out of the due row. */
(() => {
  const K = PF.K;
  /* ---- layout ---- */
  const RC = i => 421 + 86 * i, RY = i => 378 + 86 * i;          // sheet row centre / top
  const PX = [956, 1127, 1298, 1469];                             // phone centres
  const HUB = [1212, 410], P0 = [840, 548];
  const LCX = [984, 1212, 1440], LCY = i => 598 + i * 42;         // log cells
  const DX = d => 592 - d * 20.6;                                 // calendar track x for "d days left"
  const CH = ['Telegram', 'WhatsApp', 'SMS', 'Email'], CHI = ['chat', 'user', 'phone', 'mail'];
  /* ---- timing ---- */
  const SC = [[2.9, 4.5], [5.4, 6.3], [21.4, 22.7]];              // scan passes
  const TP = (s, i) => SC[s][0] + (SC[s][1] - SC[s][0]) * (RC(i) - 378) / 344;
  const CD = [[9.5, 10.4], [12.3, 13.0]];                         // countdown 15>10, 10>5
  const HIT = [TP(1, 2), 10.4, 13.0];                             // the due row lights
  const CY = [{ pop: 6.2, h0: 6.6, h1: 8.1, fan: 8.35, st: .12, tr: .6 },
              { pop: 10.45, h0: 10.7, h1: 11.4, fan: 11.45, st: .1, tr: .45 },
              { pop: 13.05, h0: 13.25, h1: 13.9, fan: 13.95, st: .08, tr: .4 }];
  const AR = CY.map(c => PX.map((_, i) => c.fan + i * c.st + c.tr));  // arrival time [cycle][phone]
  const DROP = (c, i) => 15.9 + c * .85 + i * .11;
  const RENEW = 20.05;
  const CAM = [[2.4, 3.4, 430, 402, .89], [6.5, 8.1, 1060, 362, .96, .05], [14.9, 16.2, 1245, 575, 1.3, .03],
               [18.7, 20.0, 370, 548, 1.15, .06], [23.0, 25.4, 777, 405, .72]];

  /* the card's hop: lift peaks early so the path clears the log card and meets the hub from the left */
  const HOP = k => { const p = K.hop(P0, HUB, k, 0); p[1] -= Math.sin(Math.PI * Math.pow(K.clamp(k, 0, 1), .7)) * 72; return p; };

  /* ---- small local drawing helpers ---- */
  const pill = (txt, x, y, w, h, cls, fs, tcls = '') => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" class="${cls}"/><text y="${fs * .35}" class="mid b ${tcls}" style="font-size:${fs}px">${txt}</text></g>`;
  const cal = (x, y, s, cls = 'icg') => `<g class="${cls}" fill="none" transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></g>`;
  const tick = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" class="f-done"/><path d="M${x - r * .45} ${y}l${r * .3} ${r * .32} ${r * .55}-${r * .6}" class="lw" style="stroke-width:${r > 12 ? 2.6 : 1.8}"/>`;

  const rows = [0, 1, 2, 3].map(i => {
    const y = RC(i), grey = i === 1 || i === 3, hero = i === 2;
    return `<g data-a="row"${grey ? ' opacity=".62"' : ''}>
      <circle cx="78" cy="${y}" r="16" class="${grey ? 'f-line' : 'f-tint'}"/>${K.icon('user', 78, y, 18, grey ? 'icg' : 'ic')}
      ${K.bars(106, y - 10, [118, 76], 14, 6, grey ? 'f-line' : 'bar2')}
      ${cal(292, y, 26, grey ? 'icg' : 'ic')}${K.bars(316, y - 3, [104], 12, 6, grey ? 'f-line' : 'bar2')}
      ${hero ? `<rect data-e="hdash" x="503" y="${y - 3}" width="40" height="6" rx="3" class="f-line"/>` : grey ? '' : `<rect x="503" y="${y - 3}" width="40" height="6" rx="3" class="f-line"/>`}
      ${hero ? '' : pill(['Active', 'Renewed', '', 'Cancelled'][i], 695, y, 190, 48, grey ? 'f-tint' : 'pl', 28, grey ? 't2' : '')}
    </g>`;
  }).join('');

  const phone = i => {
    const slots = [0, 1, 2].map(c => {
      const y = 140 + c * 54, x = i === 1 ? -36 : -46, w = [80, 82, 92, 92][i], rx = [14, 14, 6, 8][i];
      return `<rect x="${x}" y="${y}" width="${w}" height="44" rx="${rx}" class="lg dash"/>
        <g data-a="msg"><rect data-a="mrc" x="${x}" y="${y}" width="${w}" height="44" rx="${rx}" class="f-live"/>
          ${i === 1 ? `<path data-a="mtl" d="M${x + w - 4} ${y + 30}l12 14h-20z" class="f-live"/>` : ''}
          ${i === 3 ? `<path d="M${x + 4} ${y + 6}l${w / 2 - 4} 18 ${w / 2 - 4}-18" class="lw"/>` : `<rect x="${x + 11}" y="${y + 12}" width="38" height="6" rx="3" class="barw"/><rect x="${x + 11}" y="${y + 25}" width="54" height="6" rx="3" class="barw"/>`}
          <g data-a="mtk">${tick(x + w - 2, y + 4, 10)}</g></g>`;
    }).join('');
    return `<g data-a="phb"><path data-a="bz" class="la" d="M-76 150q-12 46 0 92M-92 136q-18 60 0 120M76 150q12 46 0 92M92 136q18 60 0 120"/>
      <circle data-a="pbu" cx="0" cy="197" r="30" class="la"/>
      <g data-a="ph">
        <text y="68" class="mid b" style="font-size:30px">${CH[i]}</text>
        <rect x="-57" y="91" width="124" height="226" rx="24" class="sh"/>
        <rect x="-62" y="84" width="124" height="226" rx="24" class="f-night" style="stroke:var(--grey);stroke-width:1.5"/>
        <rect x="-54" y="92" width="108" height="210" rx="17" class="f-card"/>
        ${K.icon(CHI[i], -37, 113, 22)}<rect x="-20" y="110" width="46" height="6" rx="3" class="bar2"/>
        <path d="M-54 131h108" class="lg" style="stroke:var(--line)"/>
        ${slots}
        <g transform="translate(50 92)"><g data-a="bdg"><circle r="19" data-a="bdc" class="f-live" style="stroke:var(--night);stroke-width:3"/><text data-a="bdt" y="8.5" class="mid b tw" style="font-size:24px">1</text></g></g>
      </g></g>`;
  };

  const logCells = LCX.map((x, c) => [0, 1, 2, 3].map(i => {
    const y = LCY(i);
    return `<rect x="${x - 100}" y="${y - 17}" width="200" height="34" rx="10" class="lg dash"/>
      <g data-a="lc"><rect x="${x - 100}" y="${y - 17}" width="200" height="34" rx="10" class="f-tint"/>
        ${K.icon(CHI[i], x - 80, y, 18)}<rect x="${x - 62}" y="${y - 3}" width="${[96, 80, 104, 88][i]}" height="6" rx="3" class="bar2"/>${tick(x + 80, y, 10)}</g>`;
  }).join('')).join('');
  const drops = LCX.map(() => [0, 1, 2, 3].map(() => `<g data-a="drop"><rect x="-24" y="-8" width="48" height="16" rx="8" class="f-live"/><rect x="-14" y="-2.5" width="22" height="5" rx="2.500" class="barw"/></g>`).join('')).join('');
  const hopD = Array.from({ length: 33 }, (_, n) => { const p = HOP(n / 32); return (n ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
  const ticks = Array.from({ length: 17 }, (_, d) => `<path d="M${DX(d)} 143v14" class="lg"/>`).join('');
  const face = Array.from({ length: 12 }, (_, n) => `<path d="M0 -66v${n % 3 ? 7 : 13}" class="${n % 3 ? 'lg' : 'li'}" transform="rotate(${n * 30})"/>`).join('');

  PF.scene({
    id: 'renewal', label: 'A spreadsheet checks renewal dates every morning and sends alerts at 15, 10 and 5 days to four channels, logging each one', dur: 26.6,
    svg: `
  <rect width="1200" height="760" class="f-ground"/>
  <g data-e="world">
    <!-- ===== room 1: the sheet ===== -->
    <g data-e="shell">
      <rect x="7" y="279" width="800" height="500" rx="22" class="sh"/><rect x="0" y="270" width="800" height="500" rx="22" class="cd"/>
      ${K.tile('sheet', 40, 298, 38)}<text x="70" y="308" class="b" style="font-size:28px">Renewals</text>
      <circle cx="700" cy="298" r="6" class="f-line"/><circle cx="724" cy="298" r="6" class="f-line"/><circle cx="748" cy="298" r="6" class="f-line"/><rect x="560" y="294" width="110" height="8" rx="4" class="f-line"/>
      <rect x="1" y="326" width="798" height="52" class="f-tint"/>
      <text x="62" y="363" class="b t2" style="font-size:30px">Name</text><text x="280" y="363" class="b t2" style="font-size:30px">Renews on</text>
      <text x="523" y="363" class="b t2 mid" style="font-size:30px">Days</text><text x="695" y="363" class="b t2 mid" style="font-size:30px">Status</text>
      ${[0, 1, 2, 3, 4].map(i => `<path d="M1 ${RY(i)}h798" style="stroke:var(--line)" class="lg"/>`).join('')}
      ${[46, 266, 456, 590].map(x => `<path data-a="vl" d="M${x} 326v396" style="stroke:var(--line)" class="lg"/>`).join('')}
      <g data-e="tabs"><rect x="20" y="722" width="150" height="40" rx="10" class="f-tint"/><path d="M20 723h150" class="ln" style="stroke-width:3"/>
        <text x="95" y="751" class="mid b tg" style="font-size:26px">Renewals</text><text x="222" y="751" class="mid b t3" style="font-size:26px">Log</text>
        <g transform="translate(264 743)"><circle data-e="tabdot" r="7" class="f-live"/></g></g>
    </g>
    ${[0, 1, 2, 3].map(i => `<rect data-a="rfl" x="1" y="${RY(i) + 1}" width="798" height="84" class="f-agent" opacity="0"/>`).join('')}
    <rect data-e="hfill" x="1" y="${RY(2) + 1}" width="798" height="84" class="f-live" opacity="0"/>
    ${[0, 2].map(i => `<g transform="translate(23 ${RC(i)})"><circle data-a="gm" r="6" class="f-grey"/></g>`).join('')}
    ${rows}
    ${[1, 3].map(i => `<g transform="translate(523 ${RC(i)})"><g data-a="skip">${pill('Skip', 0, 0, 114, 46, 'cd', 28, 't2')}</g></g>`).join('')}
    <g transform="translate(523 ${RC(2)})"><text data-e="hnum" y="15" class="num mid ta">15</text><g data-e="hskip">${pill('Skip', 0, 0, 114, 46, 'cd', 28, 't2')}</g></g>
    <g transform="translate(695 ${RC(2)})"><circle data-e="hbu" r="20" class="ld"/>
      <g data-e="hstA">${pill('Active', 0, 0, 190, 48, 'pl', 28)}</g><g data-e="hstR">${pill('Renewed', 0, 0, 190, 48, 'pl d', 28, 'tw')}</g></g>
    <rect data-e="hol" x="3" y="${RY(2) + 3}" width="794" height="80" rx="10" class="la" style="stroke-width:2.5"/>
    <g data-e="scan"><rect x="0" y="-17" width="800" height="34" class="f-agent" opacity=".06"/><path d="M0 0h800" class="ln" style="stroke-width:2.6"/>
      <rect x="-50" y="-19" width="54" height="38" rx="12" class="f-agent"/>${K.icon('search', -23, 0, 22, 'icw')}</g>

    <!-- day calendar -->
    <g data-e="calc">
      <rect x="236" y="48" width="570" height="190" rx="22" class="sh"/><rect x="230" y="40" width="570" height="190" rx="22" class="cd"/>
      <text x="258" y="92" class="b t2" style="font-size:28px">Days to renewal</text>
      <path d="M${DX(16)} 150H${DX(0)}" class="lg"/>${ticks}<path data-e="prog" d="M${DX(16)} 150h1" class="ln" style="stroke-width:3"/>
      ${[15, 10, 5].map(d => `<circle data-a="stop" cx="${DX(d)}" cy="150" r="11" class="cd"/><text x="${DX(d)}" y="202" class="mid b t2" style="font-size:30px">${d}</text>`).join('')}
      ${K.icon('flag', DX(0) + 9, 140, 30, 'ici')}
      <circle data-e="mark" cx="${DX(16)}" cy="150" r="7" class="f-live" style="stroke:var(--tint);stroke-width:2.5"/>
      <rect x="628" y="58" width="156" height="156" rx="16" class="f-tint"/><rect x="628" y="58" width="156" height="34" rx="16" class="f-graph"/><rect x="628" y="76" width="156" height="16" class="f-graph"/>
      <rect x="664" y="47" width="9" height="24" rx="4.500" class="f-ink"/><rect x="739" y="47" width="9" height="24" rx="4.500" class="f-ink"/>
      <g data-e="dn"><text data-e="dnum" x="706" y="162" class="num mid" style="font-size:66px">16</text></g>
      <text x="706" y="199" class="mid b t2" style="font-size:26px">days left</text>
      <g transform="translate(782 62)"><g data-e="cstamp">${tick(0, 0, 21)}</g></g>
    </g>
    <!-- alarm clock -->
    <g data-e="clk"><g data-e="clkin">
      <path data-e="carc" class="la" d="M-92 -74q-22 22 -24 52M92 -74q22 22 24 52M-106 -92q-32 32 -34 76M106 -92q32 32 34 76"/>
      <circle cx="-50" cy="-64" r="19" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/><circle cx="50" cy="-64" r="19" class="f-graph" style="stroke:var(--agent2);stroke-width:1.5"/><path d="M0 -92v14" class="li" style="stroke-width:4"/>
      <circle cx="5" cy="7" r="76" class="sh"/><circle r="76" class="cd" style="stroke:var(--ink);stroke-width:2.2"/>${face}
      <path d="M0 -76A76 76 0 0 0 -76 0" data-e="cnine" class="la" style="stroke-width:5" opacity="0"/>
      <path data-e="hh" d="M0 6V-38" class="li" style="stroke-width:5"/><path data-e="mh" d="M0 8V-58" class="ln" style="stroke-width:3.2"/>
      <path data-e="sh" d="M0 14V-62" class="l2" style="stroke-width:1.5"/><circle r="5.500" class="f-ink"/>
      <circle data-e="cbu" r="76" class="la"/>
    </g><g transform="translate(0 96)"><g data-e="nine">${pill('9 AM', 0, 0, 116, 44, 'pl n', 28, 'tw')}</g></g></g>

    <!-- ===== room 2: bell hub and four channels ===== -->
    <path data-e="hopp" d="${hopD}" class="l2 dot"/>
    ${PX.map(px => `<path data-a="wire" class="l2 dot" d="M1212 366C1212 336 ${px} 356 ${px} 320"/>`).join('')}
    <path data-e="lwire" class="l2 dot" d="M1212 456V480"/>
    <!-- ===== room 3: the log tab ===== -->
    <g data-e="log">
      <rect x="877" y="489" width="685" height="290" rx="22" class="sh"/><rect x="870" y="480" width="685" height="290" rx="22" class="cd"/>
      ${K.tile('sheet', 908, 513, 38)}<text x="940" y="525" class="b" style="font-size:34px">Log</text>
      <rect x="1310" y="506" width="180" height="14" rx="7" class="f-tint"/><rect data-e="lbar" x="1310" y="506" width="0" height="14" rx="7" class="f-live"/>
      <circle cx="1522" cy="513" r="14" class="lg dash"/><g transform="translate(1522 513)"><g data-e="ltick">${tick(0, 0, 14)}</g></g>
      <path d="M871 542h683" style="stroke:var(--line)" class="lg"/>
      ${LCX.map((x, c) => `<text x="${x}" y="570" class="mid b t2" style="font-size:26px">${[15, 10, 5][c]} days</text>`).join('')}
      ${logCells}
    </g>
    ${PX.map((px, i) => `<g transform="translate(0 0)">${phone(i)}</g>`).join('')}
    <g transform="translate(${HUB[0]} ${HUB[1]})"><circle data-e="hubbu" r="44" class="la"/><g data-e="hub">
      <circle cx="4" cy="6" r="44" class="sh"/><circle r="44" class="cd"/><circle data-e="hring" r="54" class="l2 dash"/>
      <g data-e="hbell">${K.icon('bell', 0, 0, 40, 'ic')}</g></g></g>
    ${PX.map(() => `<circle data-a="wd" r="3.500" class="f-agent2" opacity="0"/>`).join('')}<circle data-e="ld" r="3.500" class="f-agent2" opacity="0"/>
    ${drops}
    ${PX.map(() => `<g data-a="chip"><rect x="-17" y="-13" width="34" height="26" rx="8" class="f-live"/>${K.icon('bell', 0, 0, 17, 'icw')}</g>`).join('')}
    <!-- the hero: the alert card -->
    <g data-e="card"><rect x="-38" y="-26" width="84" height="64" rx="16" class="sh"/><rect x="-42" y="-32" width="84" height="64" rx="16" class="f-live"/>
      <g data-e="cbell">${K.icon('bell', -15, 0, 34, 'icw')}</g>
      <text data-e="cnum" x="22" y="9" class="mid b tw" style="font-size:26px">15</text></g>
  </g>
  <!-- fixed caption band -->
  <rect width="1200" height="126" class="f-card"/><path d="M0 126h1200" style="stroke:var(--line)" class="lg"/>
  <text x="60" y="62" class="xl">Renewal reminders from a Google Sheet</text>
  ${['Runs every day at 9 AM', 'Alerts at 15, 10 and 5 days', 'Every alert is written to a log tab', 'Renewed or cancelled rows are skipped'].map(s => `<text data-a="cap" x="60" y="100" class="l tg">${s}</text>`).join('')}
  <g transform="translate(1030 62)"><g data-e="hudg"><rect data-e="hudr" x="-110" y="-25" width="220" height="50" rx="25" class="pl"/>
    <g data-e="hudi">${cal(-80, 0, 26, 'ic')}</g><text data-e="hud" x="14" y="8" class="mid b" style="font-size:22px">16 days left</text></g></g>`,

    init(E, K) {
      /* nodes driven by K.put / K.cam / rotate(): transform about the local origin, not the bbox centre */
      const raw = e => { e.style.transformBox = 'view-box'; e.style.transformOrigin = '0 0'; };
      ['world', 'scan', 'clk', 'hh', 'mh', 'sh', 'card', 'dn', 'hring', 'cbell'].forEach(n => raw(E[n]));
      ['phb', 'chip', 'drop'].forEach(n => E.A[n].forEach(raw));
    },

    frame(t, now, E, K) {
      const { seg, win, ease, io, back, lerp } = K, A = E.A, max = Math.max, sin = Math.sin;
      const cls = (e, c) => K.setA(e, 'class', c), op = (e, v) => K.setS(e, 'opacity', Math.round(v * 200) / 200);
      const cam = K.camK(t, [430, 400, .82], CAM); K.cam(E.world, cam[0], cam[1], cam[2], 600, 443);

      /* ---- the day count: 16, then 15, 10, 5 ---- */
      const dc = 16 - seg(t, 4.55, 4.95) - 5 * seg(t, CD[0][0], CD[0][1]) - 5 * seg(t, CD[1][0], CD[1][1]);
      const d = Math.round(dc), R = seg(t, RENEW, RENEW + .5), renewed = R >= .5;

      /* ---- chapter 1: sheet, clock, calendar build ---- */
      K.rise(E.shell, seg(t, .05, .6), 30); K.pop(E.clkin, seg(t, .2, .65)); K.rise(E.calc, seg(t, .35, .95), 24);
      K.stag(A.vl, t, .5, .08, .6, (e, k) => K.draw(e, k));
      K.stag(A.row, t, .6, .14, .6, (e, k) => K.rise(e, k, 20)); K.rise(E.tabs, seg(t, 1.1, 1.6), 10);
      K.pop(E.hstA, seg(t, 1.0, 1.4)); K.pop(E.hudg, seg(t, .5, .95));
      /* clock: sweeps to 9 AM, then spins one day (or five) each time the calendar moves */
      const spin = io(seg(t, 4.4, 4.95)) + 5 * io(seg(t, CD[0][0], CD[0][1])) + 5 * io(seg(t, CD[1][0], CD[1][1])) + io(seg(t, 20.9, 21.4));
      const sweep = io(seg(t, .9, 2.6));
      K.setA(E.hh, 'transform', `rotate(${(180 + 90 * sweep + 360 * spin).toFixed(1)})`);
      K.setA(E.mh, 'transform', `rotate(${(1080 * sweep + 1440 * spin).toFixed(1)})`);
      K.setA(E.sh, 'transform', `rotate(${((Math.floor(now) + ease(Math.min(1, (now % 1) * 5))) * 6).toFixed(1)})`);
      let ring = 0, shake = 0, rk = -1;
      [2.6, 4.95, 21.4].forEach(r => { ring = max(ring, win(t, r, r + .9, .08, .4)); shake += K.vib(seg(t, r, r + .8), 5); if (t >= r) rk = seg(t, r, r + .8); });
      K.put(E.clk, 105 + shake, 145, 1, shake * .8); op(E.carc, ring); K.burst(E.cbu, rk, 76, 120);
      op(E.cnine, seg(t, 2.5, 2.8) * .9); cls(E.cnine, ring > 0 ? 'la' : 'ln'); K.pop(E.nine, seg(t, 2.6, 3.05));
      /* calendar: marker, page number, the three alert stops */
      K.setA(E.mark, 'cx', DX(dc).toFixed(1)); K.setA(E.prog, 'd', `M${DX(16)} 150H${DX(dc).toFixed(1)}`);
      cls(E.mark, renewed ? 'f-done' : 'f-live'); K.setA(E.mark, 'r', (7 + 1.5 * sin(now * 4)).toFixed(1));
      K.text(E.dnum, String(d)); K.put(E.dn, 0, -Math.abs(dc - d) * 22); cls(E.dnum, 'num mid' + (renewed ? ' t3' : d === 15 || d === 10 || d === 5 ? ' ta' : ''));
      A.stop.forEach((e, c) => { const hit = t >= HIT[c], sent = t >= AR[c][3] + .3;
        cls(e, sent ? 'f-done' : hit ? 'f-live' : 'cd'); K.setA(e, 'r', (11 + 5 * win(t, HIT[c], HIT[c] + .5, .15, .35)).toFixed(1)); });
      K.pop(E.cstamp, seg(t, RENEW + .5, RENEW + .95));
      K.text(E.hud, renewed ? 'Renewed' : d + ' days left'); cls(E.hudr, renewed ? 'pl d' : t >= HIT[0] ? 'pl a' : 'pl');
      cls(E.hud, 'mid b' + (t >= HIT[0] ? ' tw' : '')); cls(E.hudi.firstElementChild, t >= HIT[0] ? 'icw' : 'ic');

      /* ---- the 9 AM scan: runs down the rows, passes over greyed rows ---- */
      let sy = 378, so = 0;
      SC.forEach(([a, b]) => { const o = win(t, a - .15, b + .25, .15, .25); if (o > 0) { so = o; sy = lerp(378, 722, seg(t, a, b)); } });
      const ri = Math.floor((sy - 378) / 86), overGrey = ri === 1 || ri === 3 || (ri === 2 && renewed);
      K.put(E.scan, 0, sy); op(E.scan, so * (overGrey ? .32 : 1));
      A.rfl.forEach((e, i) => { let f = 0; SC.forEach((_, s) => { if (i === 0 || (i === 2 && s < 2)) f = max(f, win(t, TP(s, i) - .12, TP(s, i) + .5, .12, .38)); }); op(e, f * .08); });
      A.gm.forEach((e, n) => K.pop(e, seg(t, TP(0, n * 2), TP(0, n * 2) + .4) * (n ? 1 - seg(t, HIT[0], HIT[0] + .2) : 1)));
      const pulse = i => { let p = 0; [1, 2].forEach(s => { p = max(p, sin(Math.PI * seg(t, TP(s, i) - .05, TP(s, i) + .4))); }); return p; };
      A.skip.forEach((e, n) => { const i = n * 2 + 1, k = seg(t, TP(0, i), TP(0, i) + .45); K.pop(e, k); if (k >= 1) K.setS(e, 'transform', `scale(${(1 + .16 * pulse(i)).toFixed(3)})`); });

      /* ---- the due row ---- */
      let glow = 0; HIT.forEach(h => { glow = max(glow, win(t, h, h + 1.3, .12, 1)); });
      const lit = seg(t, HIT[0], HIT[0] + .3);
      cls(E.hfill, renewed ? 'f-done' : 'f-live'); op(E.hfill, lerp(.06 * lit + .15 * glow, .1, R) * (renewed ? 1 : 1 - R * 1.6 > 0 ? 1 : 0));
      K.draw(E.hol, seg(t, HIT[0], HIT[0] + .55)); cls(E.hol, renewed ? 'ld' : 'la');
      K.text(E.hnum, String(Math.min(15, d))); K.pop(E.hnum, Math.min(seg(t, HIT[0], HIT[0] + .4), 1 - seg(t, RENEW, RENEW + .25)));
      K.show(E.hdash, max(1 - seg(t, HIT[0] - .1, HIT[0]), seg(t, RENEW + .25, RENEW + .5) * (1 - seg(t, TP(2, 2) - .1, TP(2, 2)))));
      K.pop(E.hskip, seg(t, TP(2, 2), TP(2, 2) + .45));
      if (t >= 1.4) { /* status pill flips Active -> Renewed */
        K.setS(E.hstA, 'transform', `scaleY(${Math.max(0, 1 - R * 2).toFixed(3)})`); K.setS(E.hstA, 'display', R >= .5 ? 'none' : '');
        K.setS(E.hstR, 'transform', `scaleY(${(R < .5 ? 0 : back((R - .5) * 2)).toFixed(3)})`); K.setS(E.hstR, 'display', R < .5 ? 'none' : '');
      } else K.setS(E.hstR, 'display', 'none');
      K.burst(E.hbu, seg(t, RENEW + .25, RENEW + 1.05), 24, 120);

      /* ---- chapter 2: the alert card hops to the hub, fans out to four channels ---- */
      K.draw(E.hopp, seg(t, 6.1, 6.75)); op(E.hopp, 1 - seg(t, 14.1, 14.8)); K.pop(E.hub, seg(t, 6.5, 6.95));
      K.setA(E.hring, 'transform', `rotate(${((now * 28) % 360).toFixed(1)})`);
      let cs = 0, cp = P0, cr = 0, ci = 0, act = 0, hb = -1;
      CY.forEach((c, i) => {
        act = max(act, win(t, c.h1 - .1, c.fan + 3 * c.st + c.tr + .5, .12, .4)); if (t >= c.h1) hb = seg(t, c.h1, c.h1 + .7);
        if (t >= c.pop && t < c.fan + .5) { const k = seg(t, c.h0, c.h1), a = seg(t, c.pop, c.h0); ci = i;
          cp = HOP(k); cp[0] -= (1 - ease(a)) * 56; cr = sin(Math.PI * k) * -10;
          cs = (.3 + .7 * back(a)) * (a > 0 ? 1 : 0) * (1 - .12 * io(k)) * (1 - ease(seg(t, c.fan + .05, c.fan + .45))); }
      });
      K.put(E.card, cp[0], cp[1], max(cs, .01), cr); op(E.card, cs > .03 ? 1 : 0); K.text(E.cnum, String([15, 10, 5][ci]));
      K.setA(E.cbell, 'transform', `rotate(${(sin(now * 9) * 9).toFixed(1)} -15 -8)`);
      cls(E.hbell.firstElementChild, act > .3 ? 'ica' : 'ic'); K.burst(E.hubbu, hb, 44, 96);
      A.wire.forEach((w, i) => {
        K.draw(w, seg(t, 7.6 + i * .1, 8.2 + i * .1));
        /* alert chip rides the wire */
        let ck = -1; CY.forEach(c => { const k = seg(t, c.fan + i * c.st, c.fan + i * c.st + c.tr); if (k > 0 && k < 1) ck = k; });
        const chip = A.chip[i]; if (ck >= 0) { const p = K.at(w, io(ck)); K.put(chip, p.x, p.y, .7 + .5 * sin(Math.PI * ck)); } op(chip, ck >= 0 ? 1 : 0);
        /* phone: enters, buzzes on each arrival, shows one more message */
        K.pop(A.ph[i], seg(t, 7.05 + i * .16, 7.5 + i * .16));
        let vx = 0, bz = 0, bk = -1, n = 0;
        AR.forEach((ar, c) => { const a = ar[i]; vx += K.vib(seg(t, a, a + .65), 6); bz = max(bz, win(t, a, a + .65, .05, .3)); if (t >= a) { bk = seg(t, a, a + .75); n = c + 1; }
          const m = c + i * 3; K.pop(A.msg[m], seg(t, a, a + .4)); const fresh = t < a + .8; cls(A.mrc[m], fresh ? 'f-live' : 'f-agent');
          K.pop(A.mtk[m], seg(t, a + .8, a + 1.15)); if (i === 1) cls(A.mtl[c], fresh ? 'f-live' : 'f-agent'); });
        K.put(A.phb[i], PX[i] + vx, 0, 1, vx * .22); op(A.bz[i], bz); K.burst(A.pbu[i], bk, 40, 128);
        K.pop(A.bdg[i], seg(t, AR[0][i], AR[0][i] + .4)); K.text(A.bdt[i], String(max(1, n))); cls(A.bdc[i], n && t < AR[n - 1][i] + .8 ? 'f-live' : 'f-agent');
        /* ambient: a dot keeps circling each wire */
        if (t > 8.5) { const wp = K.at(w, (now * .32 + i * .23) % 1); K.setA(A.wd[i], 'cx', wp.x.toFixed(1)); K.setA(A.wd[i], 'cy', wp.y.toFixed(1)); } op(A.wd[i], seg(t, 8.5, 8.9) * .9);
      });

      /* ---- chapter 3: every alert drops a line into the log ---- */
      K.rise(E.log, seg(t, 7.7, 8.4), 26); K.draw(E.lwire, seg(t, 15.3, 15.8));
      let logged = 0; const LEND = DROP(2, 3) + .6;
      A.drop.forEach((e, n) => { const c = Math.floor(n / 4), i = n % 4, t0 = DROP(c, i), k = seg(t, t0, t0 + .5);
        const p = K.hop([HUB[0], 462], [LCX[c] - 20, LCY(i)], k, 26); K.put(e, p[0], p[1], .6 + .4 * k); op(e, k > 0 && k < 1 ? 1 : 0);
        K.pop(A.lc[n], seg(t, t0 + .45, t0 + .85)); logged += seg(t, t0 + .4, t0 + .6); });
      K.setA(E.lbar, 'width', (15 * logged).toFixed(1)); cls(E.lbar, t >= LEND ? 'f-done' : 'f-live'); K.pop(E.ltick, seg(t, LEND, LEND + .45));
      K.setA(E.ld, 'cx', HUB[0]); K.setA(E.ld, 'cy', (456 + ((now * .9) % 1) * 24).toFixed(1)); op(E.ld, seg(t, 18.6, 19) * .9);
      K.pop(E.tabdot, seg(t, 16.4, 16.8)); cls(E.tabdot, t < LEND ? 'f-live' : 'f-done');

      /* ---- captions ---- */
      [[.7, 6.3], [6.6, 14.9], [15.2, 18.9], [19.1, 99]].forEach(([a, b], n) => K.show(A.cap[n], win(t, a, b, .35, .3)));
    }
  });
})();
