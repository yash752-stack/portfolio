/* FOCUSGUARD. A launcher that guards attention, and a coach that answers with actions.
   World (wider than the stage): day board x 195..785 | phone at 1000,420 | coach + plate x 1285..1880.
   Ch1  0.0- 9.6  phone close: feed opens, shield drops, feed blocked, PIN pad locks another app
   Ch2  9.6-21.2  pan right: plate photographed, photo hops to coach, three action chips fly into the phone
   Ch3 21.3-32.0  pan left: step ring, sleep ring, gym grid assemble; pull back to the whole picture */
PF.scene({
  id: 'focusguard', dur: 32,
  label: 'A phone launcher blocks a short-video feed and locks an app behind a PIN. A food photo goes to its coach, which returns three actions that the app carries out, and the day dashboard assembles.',
  svg: (() => {
    const K = PF.K, C = K.C;
    const O = 'style="transform-box:view-box;transform-origin:0 0"';          /* for groups placed with K.put */
    const G = (x, y, s) => `<g transform="translate(${x} ${y})">${s}</g>`;
    const T = (x, y, z, s, c = 'b', a = '') => `<text x="${x}" y="${y}" class="${c}" style="font-size:${z}px" ${a}>${s}</text>`;
    const I = (d, x, y, s, c = 'ic') => `<g class="${c}" transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="none">${d}</g>`;
    const DB = '<rect x="1.500" y="9" width="3" height="6" rx="1.200"/><rect x="4.500" y="5.500" width="4" height="13" rx="1.500"/><rect x="15.500" y="5.500" width="4" height="13" rx="1.500"/><rect x="19.500" y="9" width="3" height="6" rx="1.200"/><path d="M8.500 12h7"/>';
    const LOCK = '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>';
    const HEART = 'M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.600-7 10-7 10z';
    const DROP = 'M12 3s6 6.500 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11z';
    const SHIELD = 'M0 -72 L58 -50 V-4 C58 38 30 64 0 76 C-30 64 -58 38 -58 -4 V-50 Z';
    const SPARK = 'M0 -34 C4 -10 10 -4 34 0 C10 4 4 10 0 34 C-4 10 -10 4 -34 0 C-10 -4 -4 -10 0 -34Z';
    const TICK = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" class="f-done"/><path d="M${x - r * .42} ${y}l${r * .3} ${r * .3} ${r * .55}-${r * .6}" class="lw"/>`;

    /* ---- phone screen layers (phone-local coords, screen is x -150..150, y -335..335) ---- */
    const APPS = ['play', 'chat', 'mail', 'cam', 'game', 'book', 'bell', 'clock', 'pin'];
    const home = APPS.map((n, i) => G(-92 + 92 * (i % 3), -215 + 100 * Math.floor(i / 3),
      `<g data-a="ico"><rect x="-33" y="-31" width="72" height="72" rx="22" class="sh"/><rect x="-36" y="-36" width="72" height="72" rx="22" class="${i ? 'tl' : 'f-agent'}"/>${K.icon(n, 0, 0, 36, i ? 'ic' : 'icw')}</g>`)).join('') +
      G(0, 140, `<g data-a="ico"><rect x="-128" y="-46" width="256" height="92" rx="26" class="tl"/>${K.icon('clock', -88, 0, 40)}${K.bars(-52, -18, [150, 110, 70], 15, 7, 'f-line')}</g>`) +
      G(0, 262, `<g data-a="ico"><rect x="-128" y="-40" width="256" height="80" rx="30" class="tl"/>${K.icon('phone', -80, 0, 34)}${K.icon('search', 0, 0, 34)}${K.icon('home', 80, 0, 34)}</g>`) +
      G(-92, -215, `<g data-e="icoX"><rect x="-36" y="-36" width="72" height="72" rx="22" class="f-grey"/>${K.icon('play', 0, 0, 36, 'icw')}<path d="M-22 22L22 -22" class="lw"/></g>`);
    const feed = `<g data-e="feed" ${O}><rect x="-150" y="-335" width="300" height="670" class="f-night"/>
      <g data-e="feedS">${[0, 1, 2].map(i => G(0, i * 670, `<rect x="-134" y="-240" width="268" height="500" rx="26" class="${i % 2 ? 'f-graph' : 'f-tint'}" stroke="${C.agent2}" stroke-opacity=".5" stroke-width="1.500"/><path d="M-24 -30 L40 10 L-24 50Z" class="li" style="stroke-width:3px"/><circle cx="-104" cy="212" r="17" class="f-agent2" opacity=".85"/>${K.bars(-76, 200, [120, 76], 17, 8, 'bar2')}`)).join('')}</g>
      ${T(-128, -268, 30, 'Reels', 'b tp')}
      ${G(112, 70, `<g data-e="heart"><path d="${HEART}" transform="translate(-21 -21) scale(1.75)" class="f-ink"/></g>`)}${K.icon('chat', 112, 132, 34, 'ici')}
      <rect x="-134" y="292" width="268" height="7" rx="3.5" class="f-line"/><rect data-e="feedP" x="-134" y="292" width="0" height="7" rx="3.5" class="f-ink"/>
      <rect data-e="feedG" x="-150" y="-335" width="300" height="670" class="f-ground"/></g>`;
    const keys = [...Array(10)].map((_, n) => { const x = n === 9 ? 0 : -82 + 82 * (n % 3), y = n === 9 ? 204 : -18 + 74 * Math.floor(n / 3);
      return `<circle data-a="key" cx="${x}" cy="${y}" r="30" class="tl"/>${T(x, y + 10, 28, n === 9 ? 0 : n + 1, 't2 mid b')}`; }).join('');
    const pin = `<g data-e="pin" ${O}><rect x="-150" y="-232" width="300" height="620" rx="36" class="cd"/><rect x="-24" y="-218" width="48" height="6" rx="3" class="f-line"/>
      <g data-e="plock">${I(LOCK, 0, -166, 60)}</g>
      <g data-e="pdots">${[-54, -18, 18, 54].map(x => `<circle data-a="pd" cx="${x}" cy="-98" r="10" class="lg"/>`).join('')}</g>
      ${G(0, -98, `<g data-e="lockedP"><rect x="-84" y="-28" width="168" height="56" rx="28" class="f-ink"/>${T(0, 11, 30, 'Locked', 'b tw mid')}</g>`)}${keys}</g>`;
    const SL = (x, y) => G(x, y, `<circle data-a="ws0" r="16" class="lg dash"/><circle data-a="wsr" r="16" class="la" stroke-dasharray="30 71" style="stroke-width:3.5px"/><g data-a="wsd">${TICK(0, 0, 18)}</g><circle data-a="wb" r="10" class="ld"/>`);
    const dash = `<g data-e="dash">
      <g data-a="wc"><rect x="-138" y="-285" width="276" height="190" rx="26" class="cd"/>${T(-118, -244, 34, 'Meal')}
        ${['P', 'C', 'F'].map((l, i) => `${T(-120, -204 + i * 35, 27, l, 'b t2')}<rect x="-88" y="-222" width="206" height="15" rx="7.5" class="f-tint" transform="translate(0 ${i * 35})"/><rect data-a="mb" x="-88" y="${-222 + i * 35}" width="0" height="15" rx="7.5" class="f-agent"/>`).join('')}${SL(106, -255)}</g>
      <g data-a="wc"><rect x="-138" y="-80" width="276" height="140" rx="26" class="cd"/>${T(-118, -32, 34, 'Water')}
        ${[0, 1, 2].map(i => `<path data-a="drop" d="${DROP}" transform="translate(${-122 + i * 34} -10) scale(1.5)" class="f-line"/>`).join('')}
        <path d="M14 -52 L76 -52 L68 36 L22 36 Z" class="f-ground"/><path data-e="water" d="" class="f-agent2"/><path d="M14 -52 L22 36 L68 36 L76 -52" class="li"/>${SL(110, -10)}</g>
      <g data-a="wc"><rect x="-138" y="75" width="276" height="140" rx="26" class="cd"/>${T(-118, 122, 34, 'Gym')}
        <rect data-e="grow0" x="-120" y="146" width="240" height="52" rx="16" class="lg dash"/>
        <g data-e="grow"><rect x="-120" y="146" width="240" height="52" rx="16" class="f-tint"/>${I(DB, -92, 172, 34)}${K.bars(-62, 160, [150, 96], 15, 8, 'bar2')}</g>${SL(106, 106)}</g>
      <g data-a="wc"><rect x="-138" y="236" width="276" height="72" rx="36" class="cd"/><path d="${SPARK}" transform="translate(-102 272) scale(.56)" class="f-agent"/>${T(-72, 284, 33, 'Coach')}
        ${[0, 1, 2].map(i => `<circle data-a="tdot" cx="${58 + i * 22}" cy="272" r="6" class="f-agent2"/>`).join('')}</g></g>`;
    const phone = G(1000, 420, `<g data-e="ph">
      <rect x="-158" y="-338" width="330" height="700" rx="54" class="sh"/><rect x="163" y="-200" width="7" height="96" rx="3.500" class="f-agent2"/><rect x="-170" y="-230" width="7" height="56" rx="3.500" class="f-agent2"/><rect x="-170" y="-160" width="7" height="56" rx="3.500" class="f-agent2"/>
      <rect x="-165" y="-350" width="330" height="700" rx="54" class="f-night"/><rect x="-160" y="-345" width="320" height="690" rx="49" fill="none" stroke="${C.agent2}" stroke-opacity=".6" stroke-width="1.500"/>
      <rect x="-150" y="-335" width="300" height="670" rx="40" class="f-ground"/>
      <clipPath id="focusguard-scr"><rect x="-150" y="-335" width="300" height="670" rx="40"/></clipPath>
      <g clip-path="url(#focusguard-scr)"><g data-e="home">${home}</g>${dash}
        <circle data-e="tap1" cx="-92" cy="-215" r="10" class="la" style="stroke-width:3.5px"/><circle data-e="tap2" cx="0" cy="-215" r="10" class="la" style="stroke-width:3.5px"/>
        ${feed}${pin}
        <rect x="96" y="-323" width="28" height="13" rx="4" class="lg" style="stroke:${C.ink3}"/><rect x="99" y="-320" width="16" height="7" rx="2" class="f-grey"/>
        <path d="M-150 -335 L20 -335 L-150 90Z" fill="${C.ink}" opacity=".06"/></g>
      <circle cx="0" cy="-316" r="7" class="f-night"/></g>`);

    /* ---- left room: the day board ---- */
    const ringCard = (lab, inner) => `<g data-a="rc" ${O}><rect x="-121" y="-139" width="250" height="290" rx="32" class="sh"/><rect x="-125" y="-145" width="250" height="290" rx="32" class="cd"/>
      <circle cy="-28" r="76" fill="none" stroke="${C.tint}" stroke-width="17"/><g transform="translate(0 -28) rotate(-90)"><circle data-a="arc" r="76" fill="none" stroke="${C.agent}" stroke-width="17" stroke-linecap="round"/></g>${inner}${T(0, 118, 34, lab, 'b mid')}</g>`;
    const foot = (x, y) => `<g data-a="foot"><ellipse cx="${x}" cy="${y}" rx="11" ry="16" class="f-agent"/><circle cx="${x}" cy="${y + 26}" r="8" class="f-agent"/></g>`;
    const tiles = [...Array(8)].map((_, i) => G(280 + (i % 4) * 140, 552 + Math.floor(i / 4) * 112,
      `<g data-a="gt"><rect x="-61" y="-45" width="128" height="100" rx="22" class="sh"/><rect x="-64" y="-50" width="128" height="100" rx="22" class="cd"/>${I(DB, 0, -12, 44)}<rect x="-42" y="24" width="84" height="9" rx="4.500" class="f-tint"/><rect data-a="gtb" x="-42" y="24" width="0" height="9" rx="4.500" class="f-agent2"/></g>`)).join('');
    const board = `<g data-e="board"><rect x="195" y="96" width="590" height="714" rx="44" class="f-ground" stroke="${C.line}" stroke-width="1.500"/></g>
      <g data-e="gtitle">${T(226, 478, 34, 'Gym planner')}</g>${tiles}
      ${G(560, 552, `<g data-e="gsel"><rect x="-64" y="-50" width="128" height="100" rx="22" class="ld" style="stroke-width:4px"/>${TICK(50, -40, 18)}</g>`)}
      <g data-e="gfoot"><text x="226" y="774" class="b" style="font-size:34px"><tspan data-e="n56" class="tg">0</tspan> exercises in 8 groups</text></g>`;

    /* ---- right room: plate, coach, chips ---- */
    const SY = [400, 500, 600], WY = [230, 410, 565], LAB = ['Add meal', 'Log water', 'Plan gym'];
    const plate = G(1740, 600, `<g data-e="mat"><rect x="-136" y="-126" width="280" height="264" rx="36" class="sh"/><rect x="-140" y="-132" width="280" height="264" rx="36" class="f-tint"/>
        <circle cx="4" cy="7" r="96" class="sh"/><circle r="96" class="cd"/><circle r="70" class="lg"/>
        <ellipse cx="-20" cy="-18" rx="40" ry="30" class="f-ground" stroke="${C.line}" stroke-width="1.500"/><path d="M-44 -22q8 -8 16 0M-22 -12q8 -8 16 0M-34 -2q8 -8 16 0" class="lg"/>
        <circle cx="34" cy="14" r="22" class="f-agent2"/><circle cx="14" cy="38" r="15" class="f-agent2"/><circle cx="46" cy="-16" r="13" class="f-agent2"/><circle cx="30" cy="12" r="6" class="f-agent" opacity=".5"/>
        <circle cx="-26" cy="34" r="21" class="f-card" stroke="${C.grey}" stroke-width="1.500"/><circle cx="-26" cy="34" r="9" class="f-agent"/></g>
      <path data-e="pw" class="l2" d="M0 -140 C 0 -260, -120 -330, -196 -352"/>
      <g data-e="fork"><path d="M-120 -72v144M-129 -72v30a9 9 0 0018 0v-30" class="li"/></g><g data-e="knife"><path d="M120 72v-144c11 14 13 52 0 80" class="li"/></g>
      ${[-26, 6, 36].map(x => `<path data-a="steam" d="M${x} -52c-9 -10 9 -18 0 -30c-9 -10 9 -18 0 -28" class="l2" style="stroke-width:2.5px"/>`).join('')}
      <g data-e="vf" ${O}><path d="M-128 -96V-128H-96M96 -128H128V-96M128 96V128H96M-96 128H-128V96" class="la" style="stroke-width:4.5px"/></g>
      <circle data-e="flash" r="150" class="f-card"/>`);
    const coach = G(1480, 200, `<g data-e="co"><circle cx="4" cy="7" r="78" class="sh"/><circle r="78" class="cd"/><circle data-e="cring" r="62" class="l2 dash"/>
        <circle data-e="cth" r="70" class="la" style="stroke-width:5px"/><g data-e="spk" ${O}><path d="${SPARK}" class="f-agent"/><path d="${SPARK}" transform="translate(30 -30) scale(.3)" class="f-agent2"/></g>
        <circle data-a="orb" r="5.500" class="f-agent2"/><circle data-a="orb" r="4" class="f-agent"/></g><circle data-e="cob" r="78" class="ln"/>`) +
      `<g data-e="colab">${T(1580, 212, 34, 'Gemini coach')}</g><path data-e="tw" class="l2" d="M1480 279 C 1480 322, 1440 322, 1440 364"/><g data-e="tcl">${T(1420, 338, 33, 'Tool calls', 'b t2 end')}</g>` +
      G(1420, 430, `<g data-e="bub"><rect x="-134" y="-58" width="268" height="116" rx="22" class="lg dash" style="fill:${C.tint}"/>${K.bars(-106, -32, [212, 180, 128], 24, 10, 'bar2')}<path data-e="bubx" d="M-112 40L112 -40" class="li" style="stroke-width:4px"/></g>`);
    const chips = SY.map((sy, i) => `<path data-a="cw" class="l2" d="M1285 ${sy} C 1222 ${sy}, 1228 ${WY[i]}, 1165 ${WY[i]}"/><rect data-a="cg" x="1285" y="${sy - 36}" width="270" height="72" rx="36" class="lg dash"/>
      ${G(1420, sy, `<g data-a="cd"><rect x="-131" y="-30" width="270" height="72" rx="36" class="sh"/><rect x="-135" y="-36" width="270" height="72" rx="36" class="cd"/>${TICK(-99, 0, 22)}${T(-64, 12, 33, LAB[i])}</g><circle data-a="fb" cx="-99" r="10" class="ld"/>`)}
      <circle data-a="rdot" r="8" class="f-done"/>`).join('');
    const chipFly = LAB.map(l => `<g data-a="chip" ${O}><rect x="-131" y="-30" width="270" height="72" rx="36" class="sh"/><rect data-a="chipb" x="-135" y="-36" width="270" height="72" rx="36" class="f-agent"/><circle cx="-99" r="22" class="f-card"/>${K.icon('bolt', -99, 0, 26)}${T(-64, 12, 33, l, 'b tw')}</g>`).join('');

    /* ---- chapter 1 side props ---- */
    const streams = [...Array(6)].map(() => `<g data-a="st" ${O}><rect x="-29" y="-45" width="64" height="100" rx="15" class="sh"/><rect data-a="stb" x="-32" y="-50" width="64" height="100" rx="15" class="f-agent2"/><path d="M-9 -16L15 -1L-9 14Z" class="lw"/><rect x="-18" y="28" width="34" height="6" rx="3" class="barw"/></g>`).join('');
    const spill = (e, x, w, s) => G(x, 232, `<g data-e="${e}"><rect x="${-w / 2}" y="-29" width="${w}" height="58" rx="29" class="pl"/>${T(0, 11, 30, s, 'b mid')}<path data-a="pstr" d="M${-w / 2 + 22} 0H${w / 2 - 22}" class="li" style="stroke-width:3.5px"/></g>`);
    const locked = ['mail', 'game', 'cam', 'chat', 'book', 'bell'].map((n, i) => G(i < 3 ? 610 : 1390, 292 + (i % 3) * 122 + (i < 3 ? 0 : 16),
      `<g data-a="lk">${K.tile(n, 0, 0, 88)}${G(32, 32, `<g data-a="lkb"><circle r="20" class="f-ink"/>${I(LOCK, 0, -1, 23, 'icw')}</g>`)}</g>`)).join('');
    const shield = `<circle data-a="sb" cx="1000" cy="400" r="60" class="ln"/><circle data-a="sb" cx="1000" cy="400" r="60" class="l2"/>
      <g data-e="shd" ${O}><path d="${SHIELD}" transform="translate(6 9)" class="sh"/><path d="${SHIELD}" class="f-agent" stroke="${C.night}" stroke-width="5" stroke-linejoin="round"/><path d="${SHIELD}" transform="scale(.8)" fill="none" stroke="${C.night}" stroke-opacity=".3" stroke-width="2.500"/><path d="M-25 2l17 18 33 -38" class="lw" style="stroke-width:10px"/></g>
      ${G(1000, 548, `<g data-e="blk"><rect x="-98" y="-31" width="196" height="62" rx="31" class="f-ink"/>${T(0, 11, 32, 'Blocked', 'b tw mid')}</g>`)}`;
    const photo = `<g data-e="photo" ${O}><rect x="-48" y="-56" width="104" height="124" rx="14" class="sh"/><rect x="-52" y="-62" width="104" height="124" rx="14" class="la" style="fill:${C.tint};stroke-width:3.5px"/>
      <rect x="-42" y="-52" width="84" height="80" rx="9" class="f-tint"/><circle cy="-12" r="29" class="f-card"/><circle cx="-6" cy="-16" r="11" class="f-ground"/><circle cx="9" cy="-5" r="9" class="f-agent2"/><circle cx="-8" cy="1" r="6" class="f-agent"/>
      <rect x="-40" y="40" width="52" height="7" rx="3.500" class="bar2"/></g>`;
    const caps = ['A launcher that blocks Reels and Shorts', 'Other apps lock behind a PIN', 'A food photo goes to the Gemini coach', 'It answers with actions, not text',
      'The app carries each action out', 'The day fills in: steps, sleep, gym', 'Three actions called, three carried out'].map(s => `<text data-a="cap" x="60" y="70" class="xl">${s}</text>`).join('');

    return `<rect width="1200" height="760" class="f-card"/>
  <g data-e="world" ${O}>${board}${plate}${coach}${chips}${streams}${spill('pR', 600, 150, 'Reels')}${spill('pS', 1400, 164, 'Shorts')}${locked}${phone}
    ${chipFly}${[0, 1, 2].map(() => `<circle data-a="td" r="8" class="f-live"/>`).join('')}<circle data-e="tamb" r="5" class="f-agent2"/><circle data-e="gdot" r="10" class="f-live"/>
    ${ringCard('Steps', foot(-13, -44) + foot(14, -30))}
    ${ringCard('Sleep score', `<path d="M4 -58 A30 30 0 1 0 30 -22 A24 24 0 0 1 4 -58Z" class="f-agent"/>` + [[26, -52, .2], [40, -34, .13], [14, -30, .1]].map(([x, y, s]) => G(x, y, `<g data-a="star" ${O}><path d="${SPARK}" transform="scale(${s})" class="f-agent2"/></g>`)).join(''))}
    ${shield}${photo}</g>${caps}`;
  })(),

  frame(t, now, E, K) {
    const { seg, ease, io, back, lerp, clamp, win } = K, A = E.A, sin = Math.sin, PI = Math.PI;
    const disp = (e, on) => K.setS(e, 'display', on ? '' : 'none');

    /* camera: phone close, pan right to the coach, pan left to the board, pull back to everything */
    const [cx, cy, cz] = K.camK(t, [1000, 410, .8], [[0, 1.8, 1000, 406, .86], [9.5, 11.2, 1357, 406, .86, .06], [21.3, 23.1, 680, 406, .86, .06], [27.5, 29.7, 1036, 414, .68]]);
    K.cam(E.world, cx, cy, cz);
    const CAP = [[.4, 6.2], [6.2, 9.8], [9.8, 14.6], [14.6, 16.9], [16.9, 21.4], [21.4, 27.7], [27.7, 99]];
    A.cap.forEach((e, i) => { const [a, b] = CAP[i]; K.show(e, win(t, a, b, .45, .3)); K.setS(e, 'transform', `translateY(${Math.round((1 - ease(seg(t, a, a + .5))) * 140) / 10}px)`); });

    /* ============ chapter 1: block the feed, lock the app ============ */
    K.rise(E.ph, seg(t, 0, .6), 30);
    K.show(E.home, 1 - seg(t, 9.4, 9.9));
    K.stag(A.ico, t, .1, .07, .45, K.pop);
    K.burst(E.tap1, seg(t, 1.55, 2.2), 10, 64); K.burst(E.tap2, seg(t, 6.35, 7), 10, 64);
    K.pop(E.icoX, seg(t, 5.9, 6.3));
    /* the feed grows out of the app icon, scrolls twice, is greyed, and shrinks back */
    const fk = io(seg(t, 1.9, 2.5)) * (1 - io(seg(t, 5.5, 6.1)));
    K.put(E.feed, lerp(-92, 0, fk), lerp(-215, 0, fk), lerp(.2, 1, fk)); K.show(E.feed, fk * 5);
    K.put(E.feedS, 0, -670 * (io(seg(t, 3.0, 3.45)) + io(seg(t, 3.9, 4.35))));
    K.setA(E.feedP, 'width', Math.round(268 * ((Math.min(t, 4.7) * .62) % 1)));
    K.setS(E.heart, 'transform', `scale(${(.9 + .5 * sin(PI * seg(t, 2.6, 3.0)) + .5 * sin(PI * seg(t, 3.55, 3.9))).toFixed(3)})`);
    K.setS(E.feedG, 'opacity', (seg(t, 4.75, 5.1) * .84).toFixed(2));
    /* short videos streaming at the phone from both sides; they bounce off once the shield is down */
    K.pop(E.pR, Math.min(seg(t, .9, 1.35), 1 - seg(t, 5.9, 6.3))); K.pop(E.pS, Math.min(seg(t, 1.15, 1.6), 1 - seg(t, 5.9, 6.3)));
    A.pstr.forEach(e => K.draw(e, seg(t, 5.0, 5.4)));
    A.st.forEach((e, i) => { const sd = i < 3 ? -1 : 1, ph = (((Math.min(t, 4.7) - 1) / 2.4 + (i % 3) / 3 + (i < 3 ? 0 : .17)) % 1 + 1) % 1, bk = seg(t, 4.7, 5.7);
      const x = 1000 + sd * (lerp(600, 215, ph) + 150 * ease(bk)), y = 330 + (i % 3) * 110 + 8 * sin(ph * 9 + i) + 200 * bk * bk;
      K.put(e, x, y, lerp(1, .8, ph), sd * 55 * bk); K.show(e, Math.min(ph / .15, (1 - ph) / .1, 1) * seg(t, 1, 1.5) * (1 - bk));
      K.setA(A.stb[i], 'class', bk > 0 ? 'f-grey' : 'f-agent2'); });
    /* the shield drops, bounces, then shrinks into the status bar and keeps watch */
    const sd = seg(t, 4.2, 5.0), sh = seg(t, 5.9, 6.6);
    const sp = K.hop([1000, lerp(-150, 400, K.spr(sd))], [906, 107], sh, 50);
    K.put(E.shd, sp[0], sp[1], lerp(1, .22, io(sh)) * (sh >= 1 ? 1 + .07 * sin(now * 3) : 1)); disp(E.shd, sd > 0);
    A.sb.forEach((e, i) => K.burst(e, seg(t, 4.5 + i * .18, 5.3 + i * .18), 70, 200 + i * 70));
    K.pop(E.blk, Math.min(seg(t, 4.9, 5.35), 1 - seg(t, 5.75, 6.05)));
    /* PIN sheet: keys press, four dots fill, wrong PIN shakes, stays locked */
    const PT = [7.4, 7.7, 8.0, 8.3], PKEY = [1, 4, 6, 2];
    K.put(E.pin, 0, (1 - ease(seg(t, 6.6, 7.2))) * 620 + io(seg(t, 9.3, 9.9)) * 620); disp(E.pin, t > 6.6 && t < 9.9);
    A.key.forEach((e, i) => { const j = PKEY.indexOf(i); K.setA(e, 'class', j >= 0 && t >= PT[j] && t < PT[j] + .24 ? 'f-agent2' : 'tl'); });
    A.pd.forEach((e, i) => K.setA(e, 'class', t >= PT[i] ? 'f-live' : 'lg'));
    K.put(E.pdots, K.vib(seg(t, 8.5, 9.0), 9), 0); K.show(E.pdots, 1 - seg(t, 8.85, 8.95));
    K.put(E.plock, K.vib(seg(t, 8.5, 9.0), 5), 0); K.pop(E.lockedP, seg(t, 8.9, 9.3));
    K.stag(A.lk, t, 6.9, .14, .45, (e, k) => K.pop(e, Math.min(k, 1 - seg(t, 9.2, 9.6))));
    K.stag(A.lkb, t, 7.3, .14, .45, K.pop);

    /* ============ chapter 2: photo -> coach -> three actions -> the app runs them ============ */
    const SY = [400, 500, 600], WY = [230, 410, 565], FLY = [16.4, 17.8, 19.2], DONE = [18.1, 19.5, 20.8];
    K.stag(A.wc, t, 9.8, .2, .7, (e, k) => K.rise(e, k, 26));
    A.tdot.forEach((e, i) => K.setS(e, 'opacity', (.3 + .7 * K.tri(now * 1.1 - i * .18)).toFixed(2)));
    K.pop(E.mat, seg(t, 9.6, 10.1)); K.slide(E.fork, seg(t, 10.6, 11.2), -30, 0); K.slide(E.knife, seg(t, 10.75, 11.35), 30, 0);
    A.steam.forEach((e, i) => { const p = (now * .35 + i / 3) % 1; K.put(e, 0, -14 * p); K.show(e, sin(PI * p) * .8 * seg(t, 10.9, 11.4)); });
    K.pop(E.co, seg(t, 9.9, 10.4)); K.rise(E.colab, seg(t, 10.4, 11.0));
    const think = win(t, 13.7, 15.1, .4, .3);
    K.setA(E.cring, 'transform', `rotate(${((now * 28 + 300 * io(seg(t, 13.7, 15.1))) % 360).toFixed(1)})`);
    K.draw(E.cth, think * .32); K.setA(E.cth, 'transform', `rotate(${((now * 260) % 360).toFixed(1)})`);
    K.put(E.spk, 0, 0, 1 + .06 * sin(now * 2.4) + .3 * sin(PI * seg(t, 13.65, 14.05)));
    A.orb.forEach((e, i) => { const a = now * (i ? -1.1 : .8) + i * 2; K.put(e, Math.cos(a) * 62, sin(a) * 62); });
    K.burst(E.cob, seg(t, 13.7, 14.5), 80, 140);
    /* viewfinder closes on the plate, shutter flash, the photo pops out and hops to the coach */
    K.put(E.vf, 0, 0, lerp(1.4, 1, ease(seg(t, 11.4, 11.9)))); K.show(E.vf, seg(t, 11.4, 11.7) * (1 - seg(t, 12.5, 12.9)));
    K.draw(E.pw, seg(t, 11.7, 12.5));
    K.setS(E.flash, 'opacity', (win(t, 11.98, 12.4, .06, .34) * .92).toFixed(2));
    const pp = seg(t, 12.1, 12.5), pf = seg(t, 12.7, 13.8), pq = (() => { if (pf >= 1) return [1480, 200];   /* landed and hidden: nothing to sample */
      K.at(E.pw, 0); const L = E.pw._L2, d = io(seg(pf, 0, .85)) * (130 + L), q = d < 130 ? { x: 0, y: -10 - d } : K.at(E.pw, (d - 130) / L), k2 = io(seg(pf, .85, 1));
      return [lerp(1740 + q.x, 1480, k2), lerp(600 + q.y, 200, k2)]; })();
    K.put(E.photo, pq[0], pq[1] + (pf <= 0 ? sin(now * 3) * 3 : 0), (.4 + .6 * back(pp)) * lerp(1, .4, io(pf)), lerp(-9, 0, pp) - 12 * sin(PI * pf));
    K.show(E.photo, pp * 2 * (1 - seg(pf, .86, 1)));
    K.draw(E.tw, seg(t, 13.75, 14.1)); K.rise(E.tcl, seg(t, 15.0, 15.5), 14);
    A.td.forEach((e, i) => { const k = seg(t, 14.95 + i * .3, 15.25 + i * .3), on = k > 0 && k < 1; if (on) { const q = K.at(E.tw, ease(k)); K.put(e, q.x, q.y); } disp(e, on); });
    if (t > 16.2) { const q = K.at(E.tw, (now * .5) % 1); K.put(E.tamb, q.x, q.y); } disp(E.tamb, t > 16.2);
    /* a text reply starts, is struck out, and three action chips take its place */
    K.pop(E.bub, Math.min(seg(t, 14.0, 14.45), 1 - seg(t, 14.95, 15.25))); K.draw(E.bubx, seg(t, 14.55, 14.9));
    A.chip.forEach((e, i) => { const pk = seg(t, 15.1 + i * .3, 15.55 + i * .3), k = seg(t, FLY[i], FLY[i] + .8), rt = DONE[i] + .45;
      const p = K.hop([1420, SY[i]], [1005, WY[i]], k, 55);
      K.put(e, p[0], p[1], (.72 + .28 * back(pk)) * lerp(1, .5, io(k)), -6 * sin(PI * k)); K.show(e, pk * 1.6 * (1 - seg(k, .82, 1)));
      K.setA(A.chipb[i], 'class', k > 0 ? 'f-live' : 'f-agent');
      K.draw(A.cw[i], seg(t, 15.7 + i * .15, 16.3 + i * .15));
      K.show(A.cg[i], seg(k, 0, .3) * (1 - seg(t, rt, rt + .2)));
      /* the widget works (coral spinner), finishes (green tick), and the result travels back to the coach */
      const land = FLY[i] + .8;
      K.show(A.ws0[i], t < land ? 1 : 0); K.show(A.wsr[i], t >= land - .1 && t < DONE[i] ? 1 : 0);
      K.setA(A.wsr[i], 'transform', `rotate(${((now * 300) % 360).toFixed(0)})`);
      K.pop(A.wsd[i], seg(t, DONE[i], DONE[i] + .45));
      K.burst(A.wb[i], Math.max(seg(t, land - .05, land + .6) % 1, seg(t, 29.9 + i * .18, 30.7 + i * .18) % 1), 12, 60);
      const rk = seg(t, DONE[i] + .05, rt), amb = t > rt + .5, ron = amb || (rk > 0 && rk < 1);
      if (ron) { const q = K.at(A.cw[i], amb ? 1 - ((now * .4 + i * .31) % 1) : 1 - rk); K.put(A.rdot[i], q.x, q.y, amb ? .55 : 1); } disp(A.rdot[i], ron);
      K.pop(A.cd[i], seg(t, rt, rt + .45)); K.burst(A.fb[i], Math.max(seg(t, rt, rt + .7) % 1, seg(t, 29.8 + i * .18, 30.6 + i * .18) % 1), 22, 58); });
    /* 1 macro bars fill, 2 the glass fills, 3 a plan row slides in */
    A.mb.forEach((e, i) => K.setA(e, 'width', Math.round(206 * [.74, .56, .36][i] * ease(seg(t, 17.25 + i * .2, 18 + i * .2)))));
    const wk = ease(seg(t, 18.65, 19.5)), yT = 34 - 66 * wk, hw = y => 23 + 8 * (36 - y) / 88, wob = wk > 0 ? 2 * sin(now * 2.4) : 0;
    K.setA(E.water, 'd', wk <= 0 ? '' : `M${(45 - hw(yT) + 1.5).toFixed(1)} ${(yT + wob).toFixed(1)}L${(45 + hw(yT) - 1.5).toFixed(1)} ${(yT - wob).toFixed(1)}L67 35L23 35Z`);
    A.drop.forEach((e, i) => K.setA(e, 'class', t > 19.1 + i * .15 && i < 2 ? 'f-agent2' : 'f-line'));
    K.slide(E.grow, seg(t, 20.05, 20.7), 70, 0); K.show(E.grow0, 1 - seg(t, 20.05, 20.4));

    /* ============ chapter 3: the day board assembles ============ */
    K.rise(E.board, seg(t, 21.5, 22.2), 34);
    A.rc.forEach((e, i) => { const t0 = 22.3 + i * .6, k = seg(t, t0, t0 + .9), p = K.hop([1000, 420], [345 + i * 290, 265], k, 70);
      K.put(e, p[0], p[1], lerp(.2, 1, io(k)), (i ? 8 : -8) * sin(PI * k)); K.show(e, k * 5);
      K.draw(A.arc[i], ease(seg(t, t0 + .85, t0 + 2.0)) * [.7, .82][i]); });
    A.foot.forEach((e, i) => K.setS(e, 'opacity', (.3 + .7 * clamp(.5 + 2 * sin(now * 3.2 + i * PI), 0, 1)).toFixed(2)));
    A.star.forEach((e, i) => K.put(e, 0, 0, .7 + .5 * K.tri(now * .6 + i * .37)));
    K.rise(E.gtitle, seg(t, 24.3, 24.9));
    K.stag(A.gt, t, 24.6, .13, .45, K.pop);
    A.gtb.forEach((e, i) => K.setA(e, 'width', Math.round(84 * ease(seg(t, 25.1 + i * .13, 25.8 + i * .13)))));
    K.rise(E.gfoot, seg(t, 25.0, 25.6)); K.count(E.n56, 0, 56, seg(t, 25.2, 26.8));
    /* the planned session hops from the phone's gym row to its group on the board */
    const gk = seg(t, 26.4, 27.2), gp = K.hop([900, 592], [560, 552], gk, 80);
    K.put(E.gdot, gp[0], gp[1]); disp(E.gdot, gk > 0 && gk < 1);
    K.pop(E.gsel, seg(t, 27.2, 27.65));
  }
});
