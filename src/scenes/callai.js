/* CALL AI. A helpline call is recorded, the recording rides a five-stage machine,
   and lands in a portal as one scored row. Hero object: the coral recording card.
   Rooms (world x): 1 the call 0..1200 | 2 the machine 1180..3480 | 3 the portal 3640..4840.
   Groups moved with K.put / K.cam use data-g (no CSS transform-origin), popped ones use data-e. */
(() => {
  const K = PF.K, C = K.C;
  const ST = [1620, 2020, 2420, 2820, 3220];              /* station centres */
  const AR = [8.6, 11.6, 14.6, 17.6, 20.6];               /* card arrives at station i */
  const PP = [6.9, 8.0, 10.5, 13.5, 16.5];                /* panel i pops */
  const NM = ['Trim silence', 'Speech to text', 'Who spoke', 'Category', 'Summary + score'];
  const MD = ['Silero VAD', 'Whisper-turbo', 'Speaker roles', 'bge-m3', 'Qwen3-4B'];
  const R3 = 3640, CELL = [R3 + 160, 314];
  const MW = i => MD[i].length * 12 + 70;
  const SIL = j => (j >= 5 && j <= 8) || (j >= 15 && j <= 19);
  const VH = j => 14 + 44 * Math.abs(Math.sin(j * 1.7 + .6));
  const W2 = [210, 150, 230, 120], W3 = [150, 170, 130, 160];
  const CAND = [[2, 2], [10, 1], [5, 6], [11, 8], [3, 10], [8, 12]], WIN = 2;
  const TW = [150, 170, 120, 160], SW = [180, 160, 175, 100];
  const COLX = [395, 650, 838, 1022];
  const r1 = v => Math.round(v * 10) / 10;
  const rects = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

  const panel = (i, inner) => `
  <g transform="translate(${ST[i]} 0)">
    <g data-e="p${i}">
      <rect x="-156" y="207" width="320" height="250" rx="22" class="sh"/>
      <rect x="-160" y="200" width="320" height="250" rx="22" class="cd"/>
      <rect x="-36" y="444" width="72" height="14" rx="7" class="f-agent"/>
      <circle cx="-134" cy="229" r="15" class="f-agent"/><text x="-134" y="236" class="mid tw b" style="font-size:20px">${i + 1}</text>
      <text x="-110" y="237" class="l">${NM[i]}</text>
      <rect data-e="ph${i}" x="-136" y="262" width="272" height="166" rx="14" class="lg dash"/>
      <g data-e="pc${i}">${inner}</g>
      <rect data-e="pb${i}" x="-160" y="200" width="320" height="250" rx="22" class="la"/>
      <rect x="${-MW(i) / 2 + 3}" y="669" width="${MW(i)}" height="46" rx="23" class="sh"/><rect x="${-MW(i) / 2}" y="664" width="${MW(i)}" height="46" rx="23" class="cd"/>
      <circle data-e="md${i}" cx="${-MW(i) / 2 + 24}" cy="687" r="6.500" class="f-grey"/><text x="12" y="695" class="l t2 mid">${MD[i]}</text>
    </g>
    <path data-e="bm${i}" d="M-30 458 L-74 506 L74 506 L30 458 Z" class="f-live" fill-opacity=".2"/>
    ${rects(3, () => `<circle data-a="bp" r="3.500" class="f-live"/>`)}
    <g transform="translate(160 200)"><g data-e="pk${i}"><circle r="16" class="f-done"/><path d="M-6.5 0l4.5 4.500 8.500-9" class="lw"/></g></g>
    <circle data-e="pr${i}" cx="0" cy="553" r="6" class="ld"/>
    ${i < 4 ? `<g transform="translate(200 325)"><g data-a="chev"><path d="M-9 -11l9 11-9 11M3 -11l9 11-9 11" class="l2"/></g></g>` : ''}
  </g>`;

  const s1 = rects(24, j => `<rect data-a="v" x="${-126 + j * 11}" y="340" width="6" height="8" rx="3" class="f-agent"/>`) +
    `<rect data-a="vs" x="-75" y="296" width="46" height="98" rx="10" class="la dash"/><rect data-a="vs" x="35" y="296" width="57" height="98" rx="10" class="la dash"/>
     <line data-e="vscan" x1="0" y1="278" x2="0" y2="412" class="la"/>`;
  const s2 = rects(15, c => { const h = 8 + 20 * Math.abs(Math.sin(c * 2.1 + 1)); return `<rect x="${-82 + c * 11}" y="${r1(286 - h / 2)}" width="6" height="${r1(h)}" rx="3" class="f-agent2"/>`; }) +
    `<line data-e="splay" x1="0" y1="268" x2="0" y2="304" class="la"/>` +
    rects(4, j => `<rect data-a="sl" x="-126" y="${322 + j * 27}" width="0" height="10" rx="5" class="bar2"/>`) +
    `<rect data-e="scur" x="0" y="318" width="5" height="18" rx="2.500" class="f-live"/>`;
  const s3 = `<text data-e="r3a" x="-126" y="298" class="l">Caller</text><text data-e="r3b" x="126" y="298" class="l tg end">Agent</text>` +
    rects(4, j => `<rect data-a="rr" x="-126" y="${322 + j * 27}" width="${W3[j]}" height="10" rx="5" class="bar2"/>`) +
    `<circle data-e="rdot" cx="-144" cy="327" r="4.500" class="f-live"/>`;
  const s4 = rects(196, n => `<circle cx="${-140 + (n % 14) * 10}" cy="${270 + Math.floor(n / 14) * 10}" r="2.600" class="f-line"/>`) +
    CAND.map(c => `<circle data-a="cc" cx="${-140 + c[0] * 10}" cy="${270 + c[1] * 10}" r="2.600" class="f-live"/>`).join('') +
    `<circle data-e="cwin" cx="${-140 + CAND[WIN][0] * 10}" cy="${270 + CAND[WIN][1] * 10}" r="11" class="ld"/>
     <line data-e="cscan" x1="-148" y1="264" x2="-2" y2="264" class="la"/>` +
    rects(3, j => `<rect data-a="rk" x="18" y="${284 + j * 28}" width="60" height="14" rx="7" class="f-live"/>`) +
    `<text data-e="c196" x="76" y="402" class="l tg mid">1 of 196</text>`;
  const s5 = K.tile('cpu', -108, 314, 58) + `<circle data-e="qring" cx="-108" cy="314" r="30" class="la"/>` +
    rects(3, j => `<rect data-a="qb" x="-58" y="${290 + j * 22}" width="0" height="10" rx="5" class="bar2"/>`) +
    rects(5, j => `<circle cx="${-104 + j * 52}" cy="398" r="16" class="lg dash"/>`) +
    rects(4, j => `<g transform="translate(${-104 + j * 52} 398)"><g data-a="qt"><circle r="16" class="f-done"/><path d="M-6.5 0l4.5 4.500 8.500-9" class="lw"/></g></g>`);

  const tile = (i, x, w, num, lab, sub, subCls) => `
    <g transform="translate(${x} 548)"><g data-e="tile${i}">
      <rect x="4" y="7" width="${w}" height="150" rx="20" class="sh"/><rect width="${w}" height="150" rx="20" class="cd"/>
      <text ${i === 0 ? 'data-e="cnt"' : ''} x="22" y="62" class="num">${num}</text>
      <text x="22" y="98" class="l t2" style="font-weight:550">${lab}</text>
      <text ${i === 0 ? 'data-e="hrs"' : ''} x="22" y="128" class="l ${subCls}" style="font-weight:550">${sub}</text>
    </g></g>`;
  const miniRow = i => `<g data-g="mr">
      <rect x="72" y="0" width="1056" height="34" rx="10" class="cd"/>
      <rect x="140" y="8" width="40" height="18" rx="5" class="f-agent2"/>
      ${K.bars(288, 9, [110 + (i * 37) % 70], 12, 6, 'bar2')}${K.bars(288 + 130 + (i * 37) % 70, 9, [50], 12, 6, 'f-line')}${K.bars(288, 20, [150 - (i * 23) % 60], 12, 6, 'f-line')}
      <rect x="${600 - (i % 2) * 10}" y="9" width="${100 + (i % 2) * 20}" height="16" rx="8" class="f-agent"/>
      <circle cx="838" cy="17" r="9" class="l2"/><path d="M838 17l${4 + i % 3} -5" class="ln"/>
      ${K.bars(935, 9, [150 - (i * 29) % 50], 12, 6, 'bar2')}${K.bars(935, 20, [90 + (i * 17) % 60], 12, 6, 'f-line')}
      <circle cx="1104" cy="17" r="9" class="f-done"/><path d="M1100 17l3 3 5-6" class="lw" style="stroke-width:1.8"/>
    </g>`;

  PF.scene({
    id: 'callai', label: 'A helpline call is recorded, passes through five stages and becomes a transcript, a category, a score and a summary', dur: 36,
    svg: `
  <rect width="1200" height="760" class="f-card"/>
  <g data-g="world">
    <!-- ROOM 1: the call -->
    <path data-e="wire" class="l2 dot" d="M338 318 C 460 236, 740 236, 846 300"/>
    <circle data-a="pk" r="5" class="f-live"/><circle data-a="pk" r="5" class="f-live"/><circle data-a="pk" r="5" class="f-live"/>
    <line data-e="base" x1="352" y1="400" x2="812" y2="400" class="lg dash"/>
    ${rects(30, i => `<rect data-a="wv" x="${411 + i * 12}" y="396" width="7" height="8" rx="3.500" class="f-agent"/>`)}
    ${rects(3, () => `<circle data-a="ring" cx="270" cy="410" r="6" class="la"/>`)}
    <g transform="translate(270 410) rotate(-6)"><g data-e="phone">
      <ellipse cx="6" cy="138" rx="80" ry="9" class="sh"/>
      <rect x="-57" y="-111" width="124" height="236" rx="24" class="sh"/>
      <rect x="-62" y="-118" width="124" height="236" rx="24" class="f-night" stroke="${C.grey}" stroke-width="1.500"/>
      <rect x="-54" y="-110" width="108" height="220" rx="17" class="f-tint"/>
      <rect x="-16" y="-104" width="32" height="7" rx="3.500" class="f-night"/>
      <circle cy="-50" r="31" class="f-graph"/><circle cy="-58" r="11" fill="${C.skin}"/><path d="M-19 -27a19 15 0 0 1 38 0z" class="f-agent2"/>
      ${K.bars(-30, -6, [60], 12, 7, 'bar2')}${K.bars(-20, 8, [40], 12, 6, 'f-line')}
      ${rects(7, i => `<rect data-a="pw" x="${-27 + i * 8}" y="30" width="4.500" height="10" rx="2.200" class="f-agent2"/>`)}
      <circle data-e="pbtn" cy="76" r="20" class="f-live"/><path d="M-9 78c5-6 13-6 18 0" class="lw"/>
    </g></g>
    <g transform="translate(352 300)">${rects(3, i => `<path data-a="sig" d="M${i * 9} ${-8 - i * 6}a${10 + i * 8} ${10 + i * 8} 0 0 1 0 ${16 + i * 12}" class="l2"/>`)}</g>
    <g transform="translate(930 400)"><g data-e="agent">
      <ellipse cx="0" cy="150" rx="170" ry="10" class="sh"/>
      <circle r="120" class="f-tint" stroke="${C.line}" stroke-width="1.500"/>
      <clipPath id="callai-ag"><circle r="120"/></clipPath>
      <g clip-path="url(#callai-ag)"><path d="M-88 130C-88 72-46 54 0 54C46 54 88 72 88 130Z" class="f-graph" stroke="${C.agent2}" stroke-width="1.500"/><path d="M-15 54L0 74L15 54Z" fill="${C.agent}"/></g>
      <rect x="-12" y="20" width="24" height="40" rx="10" fill="${C.skin2}"/>
      <circle cy="-6" r="38" fill="${C.skin}"/>
      <path d="M-38 -6C-44 -58 44 -58 38 -6C28 -30 -8 -38 -38 -6Z" class="f-hair"/>
      <circle cx="-13" cy="0" r="3" class="f-night"/><circle cx="13" cy="0" r="3" class="f-night"/><path d="M-9 14Q0 21 9 14" class="lw"/>
      <path d="M-45 -6A45 45 0 0 1 45 -6" class="li" style="stroke-width:5"/>
      <rect x="-54" y="-16" width="15" height="32" rx="7.500" class="f-agent"/><rect x="39" y="-16" width="15" height="32" rx="7.500" class="f-agent"/>
      <path d="M-47 15C-48 38-32 44-16 37" class="li"/><circle data-e="mict" cx="-13" cy="36" r="6" class="f-live"/>
      <rect x="-176" y="118" width="352" height="18" rx="9" class="cd"/>
      <rect x="92" y="56" width="84" height="58" rx="9" class="cd"/>${K.bars(104, 70, [58, 40, 50], 12, 5, 'f-line')}<circle data-e="lamp" cx="166" cy="106" r="3.500" class="f-done"/>
      <path d="M134 114v6" class="lg"/>
    </g></g>
    <g transform="translate(372 244)"><g data-e="bub1"><path d="M-52 -30h104a12 12 0 0 1 12 12v32a12 12 0 0 1-12 12h-84l-16 16v-16h-4a12 12 0 0 1-12-12v-32a12 12 0 0 1 12-12z" class="cd"/>
      ${rects(3, i => `<circle data-a="d1" cx="${-22 + i * 22}" cy="-2" r="6" class="f-ink"/>`)}</g></g>
    <g transform="translate(830 222)"><g data-e="bub2"><path d="M-52 -30h104a12 12 0 0 1 12 12v32a12 12 0 0 1-12 12h4v16l-16-16h-92a12 12 0 0 1-12-12v-32a12 12 0 0 1 12-12z" class="f-agent"/>
      ${rects(3, i => `<circle data-a="d2" cx="${-22 + i * 22}" cy="-2" r="6" fill="${C.night}"/>`)}</g></g>
    <g transform="translate(600 318)"><g data-e="rec"><rect x="-56" y="-20" width="112" height="40" rx="20" class="cd"/><circle data-e="recd" cx="-34" cy="0" r="7" class="f-live"/><text x="-18" y="8" class="l b">REC</text></g></g>
    ${rects(6, i => `<rect data-a="dr" x="0" y="0" width="7" height="16" rx="3.500" class="f-live"/>`)}
    <rect data-e="recp" x="506" y="482" width="188" height="132" rx="26" class="la"/>
    <circle data-e="recb" cx="600" cy="548" r="6" class="la"/>

    <!-- ROOM 2: the machine -->
    <g data-e="dock"><rect x="496" y="612" width="208" height="20" rx="10" class="cd"/><circle data-e="dled" cx="516" cy="622" r="4" class="f-live"/>${K.bars(532, 619, [60], 12, 6, 'f-line')}
      <path d="M704 622H1150" class="lg dash"/></g>
    <g data-e="belt">${rects(6, i => `<path d="M${1420 + i * 400} 626v120" class="lg"/>`)}
    <path d="M1182 560q-34 8-40 44" class="ln"/>
    <rect x="1180" y="600" width="2300" height="26" rx="13" class="f-tint"/>
    <line x1="1192" y1="600" x2="3468" y2="600" class="ln"/>
    <line data-e="beltd" x1="1196" y1="613" x2="3464" y2="613" class="l2" stroke-dasharray="14 24"/>
    ${rects(21, i => `<g transform="translate(${1200 + i * 113} 613)"><circle r="9" class="tl"/><g data-g="rl"><path d="M-5 0h10" class="ln"/></g></g>`)}
    </g>
    ${panel(0, s1)}${panel(1, s2)}${panel(2, s3)}${panel(3, s4)}${panel(4, s5)}

    <!-- ROOM 3: the portal -->
    <g transform="translate(${R3} 0)">
      <g data-e="portal">
        <rect x="65" y="148" width="1080" height="385" rx="24" class="sh"/><rect x="60" y="140" width="1080" height="385" rx="24" class="cd"/>
        <path d="M60 186h1080" class="lg"/><circle cx="88" cy="163" r="6" class="f-line"/><circle cx="108" cy="163" r="6" class="f-line"/><circle cx="128" cy="163" r="6" class="f-line"/>
        ${K.bars(160, 159, [150], 12, 8, 'f-line')}<rect x="960" y="151" width="160" height="24" rx="12" class="f-tint"/>${K.icon('search', 976, 163, 14, 'icg')}<rect data-e="scr2" x="992" y="156" width="2.500" height="14" rx="1.200" class="f-agent"/>
        <text x="160" y="220" class="l t2 mid">Call</text><text x="${COLX[0]}" y="220" class="l t2 mid">Transcript</text><text x="${COLX[1]}" y="220" class="l t2 mid">Category</text>
        <text x="${COLX[2]}" y="220" class="l t2 mid">Score</text><text x="${COLX[3]}" y="220" class="l t2 mid">Summary</text>
        <rect x="70" y="236" width="1060" height="156" rx="18" class="cd"/>
        <path d="M250 252v124M545 252v124M760 252v124M915 252v124" class="lg dash"/>
        <rect x="90" y="268" width="140" height="92" rx="16" class="lg dash"/>
        ${rects(3, j => `<rect x="72" y="${402 + j * 38}" width="1056" height="34" rx="10" class="lg dash"/>`)}
      </g>
      <rect data-e="rowl" x="70" y="236" width="1060" height="156" rx="18" class="la dash"/>
      <rect data-e="rowd" x="70" y="236" width="1060" height="156" rx="18" class="ld"/>
      <circle data-e="rdt" r="5" class="f-done"/>
      <rect data-g="mark" x="-34" y="-3" width="68" height="6" rx="3" class="f-live"/>
      ${rects(4, j => `<circle data-a="td" cx="${j % 2 ? 520 : 274}" cy="${279 + j * 24}" r="6" class="${j % 2 ? 'f-agent2' : 'f-ink'}"/><rect data-a="tl" x="${j % 2 ? 508 - TW[j] : 286}" y="${274 + j * 24}" width="0" height="10" rx="5" class="${j % 2 ? 'f-agent2' : 'f-ink'}"/>`)}
      <g transform="translate(${COLX[1]} 290)"><g data-e="chip1"><rect x="-70" y="-21" width="140" height="42" rx="21" class="f-agent"/><text y="8" class="l tw mid">1 of 5</text></g></g>
      <path data-e="chipw" d="M${COLX[1]} 311v14" class="l2"/>
      <g transform="translate(${COLX[1]} 346)"><g data-e="chip2"><rect x="-76" y="-21" width="152" height="42" rx="21" class="cd" style="stroke:${C.agent}"/><text y="8" class="l tg mid">1 of 196</text></g></g>
      <g data-e="dial"><path d="M${r1(COLX[2] - 29.7)} ${r1(322 + 29.7)}A42 42 0 1 1 ${r1(COLX[2] + 29.7)} ${r1(322 + 29.7)}" class="lg" style="stroke-width:7;stroke:${C.tint}"/>
        ${rects(5, j => `<circle cx="${COLX[2] - 32 + j * 16}" cy="374" r="3.500" data-a="pip" class="f-line"/>`)}</g>
      <path data-e="dialv" d="M${r1(COLX[2] - 29.7)} ${r1(322 + 29.7)}A42 42 0 1 1 ${r1(COLX[2] + 29.7)} ${r1(322 + 29.7)}" class="ln" style="stroke-width:7"/>
      <g data-g="needle"><path d="M0 0h28" class="li" style="stroke-width:3"/><circle r="5" class="f-ink"/></g>
      ${rects(4, j => `<rect data-a="sm" x="935" y="${274 + j * 24}" width="0" height="10" rx="5" class="bar2"/>`)}
      <rect data-e="smc" x="935" y="270" width="5" height="18" rx="2.500" class="f-live"/>
      <clipPath id="callai-list"><rect x="64" y="398" width="1072" height="118"/></clipPath>
      <g data-e="list" clip-path="url(#callai-list)">${rects(4, miniRow)}</g>
      <path data-e="lane" d="M470 628C620 628 742 620 770 528" class="l2 dot"/>
      <g transform="translate(410 626)"><g data-e="stack">${rects(5, j => `<g data-a="stk"><rect x="${-40 + (4 - j) * 3}" y="${-2 - j * 9}" width="80" height="50" rx="11" class="${j === 4 ? 'f-agent2' : 'cd'}"/>${j === 4 ? K.bars(-26, 6 - 36, [34, 50], 12, 5, 'barw') : ''}</g>`)}</g></g>
      ${rects(7, () => `<g data-g="mc"><rect x="-32" y="-20" width="64" height="40" rx="9" class="f-agent2"/><rect x="-20" y="-8" width="26" height="5" rx="2.500" class="barw"/><rect x="-20" y="3" width="40" height="5" rx="2.500" class="barw"/></g>`)}
      ${tile(0, 60, 235, '0', 'calls tested', '111 hours', 't3')}${tile(1, 315, 235, '24.1%', 'word error rate', 'Hindi and Hinglish', 't3')}
      ${tile(2, 570, 300, '53.2%', 'sub-category accuracy', 'up from 35.3%', 'tg')}${tile(3, 890, 250, '₹0.13', 'per call (about)', 'about 6 calls a min', 't3')}
      <g transform="translate(1130 236)"><g data-e="stamp"><circle r="20" class="f-done"/><path d="M-8 0l5.500 5.500 10.500-11" class="lw"/></g></g>
      <circle data-e="stb" cx="1130" cy="236" r="6" class="ld"/>
    </g>

    <!-- the hero: the recording -->
    <g data-g="tape">
      <rect x="-65" y="-39" width="140" height="92" rx="16" class="sh"/>
      <rect data-e="tpb" x="-70" y="-46" width="140" height="92" rx="16" class="f-live"/>
      <rect x="-56" y="-33" width="112" height="44" rx="12" fill="${C.night}"/>
      <g data-e="tpk" fill="none" stroke="${C.live}" stroke-width="2.200" stroke-linecap="round">
        <circle cx="-31" cy="-11" r="13"/><circle cx="31" cy="-11" r="13"/>
        <g transform="translate(-31 -11)"><g data-g="reel"><path d="M0 -8V8M-7 -4L7 4M-7 4L7 -4"/></g></g>
        <g transform="translate(31 -11)"><g data-g="reel"><path d="M0 -8V8M-7 -4L7 4M-7 4L7 -4"/></g></g>
        <path d="M-10 -11v0M-5 -15v8M0 -18v14M5 -14v6M10 -11v0"/>
      </g>
      ${rects(5, i => `<circle cx="${-36 + i * 18}" cy="28" r="5.500" fill="none" stroke="${C.night}" stroke-width="1.800" opacity=".7"/><circle data-a="slot" cx="${-36 + i * 18}" cy="28" r="6.500" fill="${C.night}"/>`)}
    </g>
  </g>
  <text x="60" y="78" class="xl">Speech analytics for a Hindi helpline</text>
  <text data-e="c1" x="60" y="116" class="l tg">A call comes in and is recorded</text>
  <text data-e="c2" x="60" y="116" class="l tg">Five stages, about 6 calls a minute</text>
  <text data-e="c3" x="60" y="116" class="l tg">Every call lands as one scored row</text>`,

    init(E) {
      E.G = {};
      /* thousands formatting is slow: redo it only when the rounded value changes */
      E.fmtN = v => { const r = Math.round(v); if (r !== E._fv) { E._fv = r; E._fs = r.toLocaleString('en-US'); } return E._fs; };
      E.svg.querySelectorAll('[data-g]').forEach(n => { const k = n.getAttribute('data-g'); (E.G[k] || (E.G[k] = [])).push(n); });
    },

    frame(t, now, E, K) {
      const { seg, win, lerp, setA, setS, io, ease } = K, G = E.G, A = E.A;
      const op = (e, v) => setA(e, 'opacity', Math.round(K.clamp(v, 0, 1) * 100) / 100);

      /* ---- camera ---- */
      const cam = K.camK(t, [600, 400, 1], [[1.4, 3, 600, 420, 1.12], [6.2, 8.5, ST[0] + 40, 420, 1, .05],
        [10.5, 11.9, ST[1] + 40, 420, 1], [13.5, 14.9, ST[2] + 40, 420, 1], [16.5, 17.9, ST[3] + 40, 420, 1], [19.5, 20.9, ST[4] + 40, 420, 1],
        [22.7, 24.8, R3 + 600, 360, 1.06, .05], [29.3, 30.4, R3 + 600, 380, 1]]);
      K.cam(G.world[0], cam[0], cam[1], cam[2]);
      K.show(E.c1, win(t, .3, 6.6)); K.show(E.c2, win(t, 7.2, 23)); K.show(E.c3, seg(t, 23.6, 24.2));

      /* ---- hero card position ---- */
      let bx = 1260;
      [[7.7, 8.6, ST[0]], [10.8, 11.6, ST[1]], [13.8, 14.6, ST[2]], [16.8, 17.6, ST[3]], [19.8, 20.6, ST[4]], [22.8, 23.4, 3440]]
        .forEach(([a, b, X]) => { bx = lerp(bx, X, io(seg(t, a, b))); });
      const h1 = seg(t, 6.3, 7.7), h2 = seg(t, 23.4, 24.6), born = seg(t, 2.2, 2.7);
      let p = [600, 548], sc = 1.15 * (.6 + .4 * K.back(born)), rot = 0;
      if (h2 > 0) { p = K.hop([3440, 553], CELL, h2, 120); sc = 1; rot = Math.sin(Math.PI * h2) * -10; }
      else if (h1 >= 1) { p = [bx, 553]; sc = 1; }
      else if (h1 > 0) { p = K.hop([600, 548], [1260, 553], h1, 340); sc = lerp(1.15, 1, io(h1)); rot = Math.sin(Math.PI * h1) * 9; }
      const land = seg(t, 24.6, 25.1), bob = h1 <= 0 ? Math.sin(now * 2.4) * 2 : 0;
      K.put(G.tape[0], p[0], p[1] + bob - K.vib(land, 3) * (land > 0 && land < 1 ? 1 : 0), sc, rot);
      op(G.tape[0], born * 1.6);
      const done = t >= 29.3, act = AR.some(a => t >= a && t < a + 1.9), spin = t < 5.9 ? now * 150 : (t < 24.6 ? p[0] * 1.6 + (act ? now * 220 : 0) : (done ? now * 30 : 0));
      setA(E.tpb, 'class', done ? 'f-done' : 'f-live'); setA(E.tpk, 'stroke', done ? K.C.done : K.C.live);
      G.reel.forEach(r => setA(r, 'transform', `rotate(${Math.round(spin % 360)})`));
      A.slot.forEach((s, i) => K.pop(s, seg(t, AR[i] + 1.9, AR[i] + 2.3)));

      /* ---- room 1: the call ---- */
      const call = seg(t, 1.5, 2) * (1 - seg(t, 5.8, 6.2)), agentTalks = t >= 3.3 && t < 4.6;
      K.pop(E.phone, seg(t, .15, .6)); K.pop(E.agent, seg(t, .35, .8));
      A.ring.forEach((r, i) => K.burst(r, seg(t, .3 + i * .4, 1.3 + i * .4), 120, 200));
      K.draw(E.wire, seg(t, .8, 1.6)); K.show(E.base, seg(t, .9, 1.3));
      A.pk.forEach((d, i) => { const k = (now * .45 + i / 3) % 1;
        if (call > 0) { const q = K.at(E.wire, agentTalks ? 1 - k : k); setA(d, 'cx', r1(q.x)); setA(d, 'cy', r1(q.y)); }   /* invisible outside the call: skip the path sample */
        setA(d, 'class', k > .8 ? 'f-done' : 'f-live'); op(d, call * Math.min(1, k * 6, (1 - k) * 6)); });
      A.wv.forEach((b, i) => { const dir = agentTalks ? 1 : -1, grow = seg(t, 1.3 + i * .02, 1.6 + i * .02);
        const h = 7 + call * (10 + 50 * Math.abs(Math.sin(i * .9 + now * 7 * dir)) * (.45 + .55 * Math.abs(Math.sin(i * .23 - now * 1.7 * dir))));
        setA(b, 'height', r1(h)); setA(b, 'y', r1(400 - h / 2)); setA(b, 'class', agentTalks ? 'f-agent2' : 'f-ink'); op(b, grow); });
      A.pw.forEach((b, i) => { const h = 6 + call * 14 * Math.abs(Math.sin(now * 6 + i * 1.3)); setA(b, 'height', r1(h)); setA(b, 'y', r1(36 - h / 2)); });
      A.sig.forEach((s, i) => op(s, seg(t, .7, 1) * call * (.25 + .75 * K.tri(now * 1.2 - i * .22)) + 0));
      K.pop(E.bub1, Math.max(win(t, 1.9, 3.3, .35, .25), win(t, 4.6, 5.8, .35, .25)));
      K.pop(E.bub2, win(t, 3.3, 4.6, .35, .25));
      [A.d1, A.d2].forEach(ds => ds.forEach((d, i) => setA(d, 'cy', r1(-2 - 5 * Math.max(0, Math.sin(now * 7 - i * .9))))));
      setA(E.mict, 'r', r1(6 + (agentTalks ? 2 * Math.abs(Math.sin(now * 8)) : 0)));
      op(E.lamp, .35 + .65 * (Math.sin(now * 3) > 0 ? 1 : 0));
      setA(E.pbtn, 'class', t < 5.9 ? 'f-live' : 'f-grey');
      K.pop(E.rec, win(t, 1.8, 6.1, .45, .3)); op(E.recd, Math.sin(now * 6) > -.2 ? 1 : .2);
      A.dr.forEach((d, i) => { const k = seg(t, 2.8 + i * .5, 3.4 + i * .5), e = k * k;
        setA(d, 'x', r1(lerp(540 + i * 22, 590 + i * 3, e))); setA(d, 'y', r1(lerp(428, 496, e))); op(d, k <= 0 || k >= 1 ? 0 : Math.min(1, k * 5)); });
      K.draw(E.recp, seg(t, 2.8, 5.8)); op(E.recp, 1 - seg(t, 6, 6.3));
      K.burst(E.recb, seg(t, 5.8, 6.6), 70, 130);

      K.rise(E.dock, seg(t, 1, 1.6), 14); op(E.dled, Math.sin(now * 6) > -.2 || t >= 5.9 ? 1 : .25); setA(E.dled, 'class', t < 5.9 ? 'f-live' : 'f-grey'); K.show(E.belt, seg(t, 5.6, 6));
      /* ---- room 2: belt and stations ---- */
      setS(E.beltd, 'strokeDashoffset', -Math.round(bx % 38));
      G.rl.forEach(r => setA(r, 'transform', `rotate(${Math.round((bx * 6) % 360)})`));
      A.chev.forEach((c, i) => K.show(c, seg(t, PP[i + 1], PP[i + 1] + .4) * (.4 + .6 * K.tri(now * 1.1 - i * .2))));
      for (let i = 0; i < 5; i++) {
        const k = t - AR[i];
        K.pop(E['p' + i], seg(t, PP[i], PP[i] + .45));
        K.show(E['pc' + i], seg(k, 0, .3)); K.show(E['ph' + i], 1 - seg(k, 0, .3));
        K.show(E['pb' + i], win(k, 0, 2, .2, .3));
        K.show(E['bm' + i], win(k, .05, 1.9, .2, .2) * (.75 + .25 * Math.sin(now * 16)));
        setA(E['md' + i], 'class', k < 0 ? 'f-grey' : (k < 1.9 ? 'f-live' : 'f-done')); op(E['md' + i], k >= 0 && k < 1.9 && Math.sin(now * 9) < -.3 ? .3 : 1);
        for (let j = 0; j < 3; j++) { const d = A.bp[i * 3 + j], kk = (now * 1.2 + j / 3) % 1;
          setA(d, 'cx', r1((j - 1) * 16 * (1 - kk * .45))); setA(d, 'cy', r1(lerp(504, 462, kk))); op(d, win(k, .1, 1.9, .2, .2) * Math.min(1, kk * 5, (1 - kk) * 5)); }
        K.pop(E['pk' + i], seg(k, 1.9, 2.35)); K.burst(E['pr' + i], seg(k, 1.9, 2.6), 50, 100);
      }
      { /* 1 trim silence */
        const k = t - AR[0], scan = lerp(-134, 134, seg(k, .45, 1.05)), cut = io(seg(k, 1.15, 1.6)); let c = 0;
        A.v.forEach((b, j) => { const s = SIL(j), x0 = -126 + j * 11, grow = ease(seg(k, .1 + j * .012, .45 + j * .012));
          const h = Math.max(4, (s ? 5 : VH(j)) * grow), x = s ? x0 : lerp(x0, -82 + c * 11, cut); if (!s) c++;
          setA(b, 'x', r1(x)); setA(b, 'height', r1(h)); setA(b, 'y', r1(345 - h / 2));
          setA(b, 'class', s && x0 < scan ? 'f-live' : 'f-agent'); op(b, s ? 1 - cut : 1); });
        A.vs.forEach((r, j) => K.show(r, win(k, .62 + j * .3, 1.5, .2, .3)));
        K.show(E.vscan, win(k, .4, 1.1, .1, .1)); setA(E.vscan, 'x1', r1(scan)); setA(E.vscan, 'x2', r1(scan));
      }
      { /* 2 speech to text */
        const k = t - AR[1]; let cur = 0;
        A.sl.forEach((b, j) => { const kk = seg(k, .25 + j * .4, .65 + j * .4); if (kk > 0) cur = j; setA(b, 'width', r1(W2[j] * kk)); });
        const ck = seg(k, .25 + cur * .4, .65 + cur * .4);
        setA(E.scur, 'x', r1(-122 + W2[cur] * ck)); setA(E.scur, 'y', 318 + cur * 27);
        K.show(E.scur, win(k, .15, 1.95, .1, .1) * ((now * 3) % 1 < .65 ? 1 : .25));
        const px = r1(lerp(-84, 80, seg(k, .25, 1.85))); setA(E.splay, 'x1', px); setA(E.splay, 'x2', px); K.show(E.splay, win(k, .15, 1.95, .1, .1));
      }
      { /* 3 speaker roles */
        const k = t - AR[2]; let cur = -1;
        K.rise(E.r3a, seg(k, .15, .6), 10); K.rise(E.r3b, seg(k, .35, .8), 10);
        A.rr.forEach((b, j) => { const kk = io(seg(k, .55 + j * .3, .9 + j * .3)); if (kk > 0 && kk < 1) cur = j;
          setA(b, 'class', kk > 0 ? (j % 2 ? 'f-agent2' : 'f-ink') : 'bar2'); setA(b, 'x', r1(j % 2 ? lerp(-126, 126 - W3[j], kk) : -126)); });
        K.show(E.rdot, cur >= 0 ? 1 : 0); setA(E.rdot, 'cy', 327 + Math.max(0, cur) * 27);
      }
      { /* 4 category: retrieve six, re-rank to one */
        const k = t - AR[3], sy = lerp(264, 406, seg(k, .1, .8)), rr = io(seg(k, 1, 1.5));
        setA(E.cscan, 'y1', r1(sy)); setA(E.cscan, 'y2', r1(sy)); K.show(E.cscan, win(k, .05, .85, .1, .1));
        A.cc.forEach((c, i) => { const hit = seg(sy, 270 + CAND[i][1] * 10, 270 + CAND[i][1] * 10 + 12), keep = i === WIN;
          setA(c, 'r', r1(2.6 + 3.4 * K.back(hit) * (keep ? 1 : 1 - rr) + (keep ? 1.5 * rr : 0))); op(c, hit > 0 ? 1 : 0);
          setA(c, 'class', rr >= 1 ? (keep ? 'f-done' : 'f-grey') : 'f-live'); });
        K.burst(E.cwin, seg(k, 1.4, 2), 8, 22);
        const Y = [[284, 312], [312, 284], [340, 340]], Wd = [[76, 62], [104, 124], [90, 48]];
        A.rk.forEach((b, j) => { K.show(b, seg(k, .55 + j * .12, .8 + j * .12)); setA(b, 'y', r1(lerp(Y[j][0], Y[j][1], rr)));
          setA(b, 'width', r1(lerp(Wd[j][0], Wd[j][1], rr) * ease(seg(k, .55 + j * .12, .95 + j * .12))));
          setA(b, 'class', rr >= 1 ? (j === 1 ? 'f-agent' : 'f-line') : 'f-live'); });
        K.rise(E.c196, seg(k, 1.45, 1.9), 10);
      }
      { /* 5 summary and score */
        const k = t - AR[4];
        K.burst(E.qring, k > 0 && k < 1.9 ? (now * 1.3) % 1 : 0, 26, 46);
        A.qb.forEach((b, j) => setA(b, 'width', r1([180, 196, 120][j] * seg(k, .2 + j * .3, .55 + j * .3))));
        A.qt.forEach((q, j) => K.pop(q, seg(k, 1 + j * .2, 1.4 + j * .2)));
      }

      /* ---- room 3: the portal row ---- */
      K.rise(E.portal, seg(t, 21.2, 21.9), 30);
      K.show(E.rowl, win(t, 24.6, 29.3, .3, .1)); setS(E.rowl, 'strokeDashoffset', -Math.round(now * 14) % 9);
      K.draw(E.rowd, seg(t, 29.3, 30)); K.pop(E.stamp, seg(t, 29.3, 29.8)); K.burst(E.stb, seg(t, 29.3, 30.1), 20, 56);
      let mx = COLX[0]; [[26, 26.3, 1], [26.9, 27.2, 2], [28.1, 28.4, 3]].forEach(([a, b, i]) => { mx = lerp(mx, COLX[i], io(seg(t, a, b))); });
      K.put(G.mark[0], mx, 228); op(G.mark[0], win(t, 24.7, 29.3, .3, .2));
      A.tl.forEach((b, j) => { const kk = seg(t, 24.9 + j * .28, 25.25 + j * .28); setA(b, 'width', r1(TW[j] * kk)); K.pop(A.td[j], seg(t, 24.8 + j * .28, 25.1 + j * .28)); });
      K.pop(E.chip1, seg(t, 26.1, 26.55)); K.draw(E.chipw, seg(t, 26.45, 26.65)); K.pop(E.chip2, seg(t, 26.55, 27));
      const dk = io(seg(t, 27.1, 28.1)), wob = Math.sin(now * 2.2) * 1.5 * (dk >= 1 ? 1 : 0);
      K.show(E.dial, seg(t, 26.9, 27.2)); K.draw(E.dialv, dk * .8); op(E.dialv, dk > 0 ? 1 : 0);
      K.put(G.needle[0], COLX[2], 322, 1, 135 + 216 * dk + wob); op(G.needle[0], seg(t, 26.9, 27.2));
      A.pip.forEach((c, j) => setA(c, 'class', dk * 4.2 > j + .6 ? 'f-agent' : 'f-line'));
      let scur = 0; A.sm.forEach((b, j) => { const kk = seg(t, 28.2 + j * .24, 28.5 + j * .24); if (kk > 0) scur = j; setA(b, 'width', r1(SW[j] * kk)); });
      setA(E.smc, 'x', r1(939 + SW[scur] * seg(t, 28.2 + scur * .24, 28.5 + scur * .24))); setA(E.smc, 'y', 270 + scur * 24);
      K.show(E.smc, win(t, 28.1, 29.3, .1, .1) * ((now * 3) % 1 < .65 ? 1 : .25));

      /* ---- the stream of calls ---- */
      const u = seg(t, 30, 33), off = io(u) * 38 * 24;
      K.show(E.list, seg(t, 30.5, 30.9));
      G.mr.forEach((r, i) => K.put(r, 0, 402 + (((i * 38 - off) % 152) + 152) % 152 - 38));
      K.draw(E.lane, seg(t, 29.6, 30.2)); op(E.lane, 1 - seg(t, 33.1, 33.4));
      K.pop(E.stack, win(t, 25.3, 33.3, .45, .3)); A.stk.forEach((s, j) => K.show(s, j === 0 ? 1 : 1 - seg(u, .35 + (4 - j) * .15, .4 + (4 - j) * .15)));
      G.mc.forEach((m, i) => { const ph = u * 7 - i / 7, k = ph - Math.floor(ph), on = u > 0 && ph >= 0 && ph < 6;
        if (on) { const q = K.at(E.lane, K.q2(k) * .6 + k * .4); K.put(m, q.x, q.y, lerp(1, .45, k), k * 30); } op(m, on ? Math.min(1, k * 8, (1 - k) * 5) : 0); });
      K.rise(E.tile0, seg(t, 25, 25.7), 22);
      K.count(E.cnt, 0, 4183, seg(t, 30, 33.1), E.fmtN);
      K.show(E.hrs, seg(t, 33.1, 33.5));
      if (t > 30) { const q = K.at(E.rowd, (now * .07) % 1); setA(E.rdt, 'cx', r1(q.x)); setA(E.rdt, 'cy', r1(q.y)); } op(E.rdt, seg(t, 30, 30.4));
      op(E.scr2, (now * 1.6) % 1 < .55 ? 1 : 0);
      K.rise(E.tile1, seg(t, 33.4, 34.1), 22); K.rise(E.tile2, seg(t, 33.65, 34.35), 22); K.rise(E.tile3, seg(t, 33.9, 34.6), 22);
    }
  });
})();
