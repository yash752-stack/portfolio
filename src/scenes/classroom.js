/* CLASSROOM. Exam-hall cheating detection on live CCTV.
   Hero object: one flagged video frame. It is captured in the hall (room 1), judged by a
   vision-language model from close-up crops (room 2) and lands on the per-seat board (room 3).
   Rooms in world coordinates: hall 130..1070 (+ rarity panel to 1395), judge 1680..2650, board 2860..3960. */
(() => {
  const K = PF.K, C = K.C;
  const COLS = [250, 450, 730, 930], ROWS = [322, 465, 608], F = 6;          /* F = the candidate who leans (#07) */
  const SEATS = []; ROWS.forEach((y, r) => COLS.forEach((x, c) => SEATS.push({ x, y, r, c })));
  const SK = 'M0-30L0 12M-24-4L24-4M-24-4L-30 18L-14 32M24-4L30 18L14 32';     /* upper-body pose skeleton */
  const JT = [[0, -30], [0, -12], [-24, -4], [24, -4], [-30, 18], [30, 18], [-14, 32], [14, 32]];
  const HB = [10, 22, 40, 62, 78, 70, 50, 30, 16, 8, 0, 0];                    /* histogram of ordinary postures */
  const CX = [1936, 2068, 2200, 2332], CY = 388;                              /* close-up slots on the judge table */
  const SLOT_A = [1750, 352], SLOT_B = [1750, 492], EVID = [3425, 320];
  const BX = [2935, 3035, 3175, 3275], BY = [290, 388, 486];                  /* seat board mirrors the hall */
  const CAP = ['Pose skeletons on every seat', 'Rare posture raises an alert', 'A vision model checks every flag', 'Flags land on a seat board'];
  const CAPW = CAP.map(s => Math.round(86 + s.length * 15.4));

  const hair = v => [
    `<path d="M-15.500-29A15.500 15.500 0 0 1 15.500-29C9-35-9-35-15.500-29z" class="f-hair"/>`,
    `<path d="M-16.500-30A16.500 16.500 0 0 1 16.500-30V-17C16.500-13 13-13 13-17V-27C8-33-8-33-13-27V-17C-13-13-16.500-13-16.500-17z" class="f-hair" style="fill:#4A5266"/>`,
    `<path d="M-15.500-29A15.500 15.500 0 0 1 15.500-29C9-34-9-34-15.500-29z" class="f-hair"/><circle cy="-47" r="6" class="f-hair"/>`][v % 3];
  const person = (v, staff) => `<path d="M-30 24C-30-2-17-12 0-12S30-2 30 24z" fill="${staff ? C.grey : C.agent2}" fill-opacity="${staff ? 1 : .5}"/>` +
    `<circle cy="-30" r="15" fill="${v % 2 ? C.skin2 : C.skin}"/>${hair(v)}` +
    (staff ? `<path d="M-8-11L2 6L12-11" class="lw" style="stroke-width:1.4"/><rect x="-3" y="4" width="10" height="13" rx="2" fill="${C.ink}"/>` : '');
  const joints = () => JT.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.200" fill="${C.card}" stroke="currentColor" stroke-width="1.600"/>`).join('');
  /* small still figure for frames and crops; (px,py) is the hip pivot */
  const mini = (px, py, sc, lean, staff, col, v) => { const g = inner => `<g transform="translate(${px} ${py}) scale(${sc})"><g transform="rotate(${lean}) translate(0 -22)">${inner}</g></g>`;
    return (staff ? `<rect x="${px - 30 * sc}" y="${py - 2}" width="${60 * sc}" height="90" fill="${C.grey}"/>` : '') + g(person(v, staff)) +
      (staff ? '' : `<rect x="-70" y="${py - 4 * sc}" width="140" height="80" fill="#3A4152" stroke="${C.agent2}" stroke-width="1.500"/>`) +
      g(`<path class="ln" style="stroke:${col}" d="${SK}"/><g style="color:${col}">${joints()}</g>`); };
  const tag = (name, txt, x, y, cls = 'n', fs = 21) => { const w = Math.round(txt.length * fs * .6 + 30);
    return `<g transform="translate(${x} ${y})"><g data-e="${name}"><rect x="${-w / 2}" y="-18" width="${w}" height="36" rx="18" class="pl ${cls}"/><text class="mid b tw" style="font-size:${fs}px" y="${fs * .35}">${txt}</text></g></g>`; };
  const frameCard = (name, staff) => `<g data-e="${name}"><rect x="-58" y="-42" width="124" height="96" rx="13" class="sh"/>
      <rect data-e="${name}b" x="-62" y="-48" width="124" height="96" rx="13" fill="${C.tint}" stroke="${C.live}" stroke-width="3"/>
      <g clip-path="url(#classroom-ch)"><rect x="-56" y="-42" width="112" height="84" class="f-tint"/>${staff ? mini(0, 22, .78, 0, 1, C.agent, 1) : mini(-10, 30, .78, 27, 0, C.live, 0)}</g>
      <g transform="translate(-56 -44)"><circle r="14" data-e="${name}f" class="f-live"/>${K.icon('flag', 1, 0, 16, 'icw')}</g>
      <g transform="translate(58 -44)"><g data-e="${name}k"><circle r="14" class="${staff ? 'f-grey' : 'f-done'}"/><path d="${staff ? 'M-5-5l10 10M5-5l-10 10' : 'M-6 0l4 4 8-8'}" class="lw"/></g></g></g>`;
  const crop = (grp, i, staff) => `<g data-a="${grp}"><rect x="-52" y="-60" width="112" height="130" rx="12" class="sh"/>
      <rect data-a="${grp}b" x="-56" y="-65" width="112" height="130" rx="12" class="cd"/>
      <g clip-path="url(#classroom-cc)"><rect x="-50" y="-59" width="100" height="118" class="f-tint"/>
      ${staff ? mini([-26, -6, 4, 24][i], [30, 36, 46, 34][i], [1, 1.2, 1.42, 1.14][i], [-5, 3, -2, 5][i], 1, C.agent, 1) : mini(-10, 44, 1.2, [8, 19, 31, 27][i], 0, C.live, 0)}</g></g>`;

  const svg = `
  <defs><clipPath id="classroom-ch"><rect x="-56" y="-42" width="112" height="84" rx="8"/></clipPath>
    <clipPath id="classroom-cc"><rect x="-50" y="-59" width="100" height="118" rx="8"/></clipPath>
    <clipPath id="classroom-fs"><rect x="1684" y="700" width="970" height="56" rx="16"/></clipPath></defs>
  <rect width="1200" height="760" class="f-card"/>
  <g data-e="world">
    <!-- ROOM 1: the exam hall seen from the ceiling camera -->
    <g data-e="hall">
      <rect x="130" y="150" width="940" height="550" rx="26" class="f-ground" stroke="${C.line}" stroke-width="1.500"/>
      <path d="M130 212V176a26 26 0 0 1 26-26h888a26 26 0 0 1 26 26v36z" class="f-tint"/>
      <path d="M540 236V690M640 236V690" class="lg dash"/>
      <polygon data-e="cone" points="600,178 170,692 1030,692" fill="${C.agent}" opacity=".04"/>
      <rect x="700" y="160" width="190" height="44" rx="8" class="cd"/>${K.bars(716, 172, [120, 150, 90], 10, 4, 'f-line')}
      <circle cx="1000" cy="181" r="17" class="cd"/><path data-e="hh" d="M1000 181V171" class="li"/><path data-e="mh" d="M1000 181V168" class="ln" style="stroke-width:1.5"/>
      <rect x="566" y="146" width="68" height="11" rx="4" class="f-agent2"/><path d="M573 157a27 27 0 0 0 54 0z" class="f-graph" stroke="${C.agent2}" stroke-width="1.500"/>
      <g data-e="lens"><circle cx="600" cy="167" r="8" class="f-agent2"/><circle cx="597.500" cy="164.500" r="2.500" fill="${C.ink}"/></g>
      <circle data-e="rec" cx="649" cy="176" r="5" class="f-live"/><text x="659" y="181" class="b ta" style="font-size:17px">REC</text>
    </g>
    ${tag('tgPose', 'YOLO11-pose', 250, 181)}${tag('tgTrack', 'ByteTrack', 438, 181)}
    ${SEATS.map((s, i) => `<g transform="translate(${s.x} ${s.y})"><g data-a="fig">
      <g transform="translate(0 22)"><g data-a="up"><g transform="translate(0 -22)">${person(i * 7 + s.c, 0)}</g></g></g>
      <rect x="-55" y="22" width="116" height="34" rx="8" class="sh"/><rect x="-58" y="18" width="116" height="34" rx="8" class="cd"/>
      <rect x="-20" y="24" width="34" height="22" rx="3" fill="${C.card}" stroke="${C.agent2}"/><path d="M-14 31h20M-14 38h13" class="lg" style="stroke-width:1.2"/>
      <g transform="translate(0 22)"><g data-a="us"><g transform="translate(0 -22)">
        <path data-a="sk" class="ln" style="stroke-width:2.300" d="${SK}"/><g data-a="jt" style="color:${C.agent}">${joints()}</g>
        <path data-a="pen" d="M17 33l6-10" class="li" style="stroke-width:1.6"/></g></g></g></g>
      <g data-a="trkw"><g data-a="trk"><rect data-a="tbox" x="-43" y="-50" width="86" height="92" rx="12" class="l2 dash"/>
        <rect data-a="ttag" x="-25" y="-74" width="50" height="24" rx="12" class="f-agent"/><text y="-56" class="mid b tw" style="font-size:17px">#${String(i + 1).padStart(2, '0')}</text></g></g></g>`).join('')}
    <g data-e="inv"><g data-e="invp"><ellipse cx="2" cy="62" rx="24" ry="6" class="sh"/>
      <rect data-e="lg1" x="-13" y="24" width="10" height="36" rx="5" class="f-graph"/><rect data-e="lg2" x="3" y="24" width="10" height="36" rx="5" class="f-graph"/>
      <rect x="-24" y="8" width="48" height="30" rx="10" class="f-grey"/>${person(1, 1)}
      <path data-e="invsk" class="ln" style="stroke-width:2.300" d="${SK}M-8 30L-8 56M8 30L8 56"/>
      <g data-e="invt"><rect x="-25" y="-74" width="50" height="24" rx="12" class="f-agent"/><text y="-56" class="mid b tw" style="font-size:17px">#13</text></g></g></g>
    <g data-e="sweep"><rect x="150" y="-30" width="900" height="30" fill="${C.agent}" opacity=".07"/><path d="M150 0H1050" class="ln"/></g>
    <!-- chapter 2: gaze, wire, rarity panel, capture -->
    <path data-e="gaze" d="M786 448Q860 452 916 494" class="la" style="stroke-width:1.600"/>
    <g transform="translate(926 499)"><g data-e="gazeT"><circle r="15" class="la"/><circle r="4" class="f-live"/></g></g>
    <path data-e="wire" d="M777 399C792 399 786 384 806 384L1145 384" class="l2"/>
    ${[0, 1, 2].map(() => `<circle data-a="wd" r="4" class="f-live"/>`).join('')}
    <g transform="translate(1145 236)"><g data-e="panel">
      <rect x="4" y="6" width="290" height="368" rx="20" class="sh"/><rect width="290" height="368" rx="20" class="cd"/>
      ${K.tile('chart', 42, 40, 42)}<text x="74" y="48" class="l">Rarity</text>
      ${HB.map((h, i) => `<rect data-a="hb" x="${23 + i * 20}" y="168" width="14" height="0" rx="4" class="f-agent2"/>`).join('')}
      <rect data-e="hout" x="243" y="168" width="14" height="0" rx="4" class="f-live"/>
      <path d="M20 170H270" class="lg"/><text x="113" y="196" class="mid t3" style="font-size:20px">usual</text><text x="250" y="196" class="mid b ta" style="font-size:20px">rare</text>
      <path d="M20 244H270" class="lg dash"/><text x="22" y="236" class="t3" style="font-size:19px">alert line</text>
      <path data-e="trLow" class="ln" d="M23 292${Array.from({ length: 17 }, (_, i) => `L${(33.5 + i * 10.5).toFixed(1)} ${(292 + Math.sin(i * 2.1) * 6 + Math.cos(i * 1.3) * 4).toFixed(1)}`).join('')}"/>
      <path data-e="trHi" class="la" d="M201.500 ${(292 + Math.sin(33.6) * 6 + Math.cos(20.8) * 4).toFixed(1)}L216 218L229 231L244 220L266 224"/>
      <circle data-e="trDot" r="5.500" class="f-agent"/><circle data-e="trRing" r="6" class="la"/>
      <circle data-e="od" r="6" class="f-live"/>
      <text x="145" y="340" class="mid t2 b" style="font-size:20px">no labelled data needed</text>
      <circle data-e="alB" cx="226" cy="40" r="6" class="la"/>
      <g transform="translate(226 40)"><g data-e="alert"><rect x="-52" y="-20" width="104" height="40" rx="20" class="f-live"/>${K.icon('bell', -30, 0, 20, 'icw')}<text x="-14" y="7" class="b tw" style="font-size:20px">Alert</text></g></g>
    </g></g>
    <g transform="translate(748 462)"><g data-e="brk"><path d="M-72-44V-58a10 10 0 0 1 10-10h14M48-68h14a10 10 0 0 1 10 10v14M72 44v14a10 10 0 0 1-10 10H48M-48 68h-14a10 10 0 0 1-10-10V44" class="la" style="stroke-width:3"/></g></g>
    <rect data-e="flash" x="676" y="394" width="144" height="136" rx="12" fill="${C.ink}"/>

    <!-- ROOM 2: the alert judge -->
    <g transform="translate(1750 282)"><g data-e="inLab"><text class="l mid t2">Flags</text></g></g>
    <g data-e="inbox"><rect x="1684" y="300" width="132" height="104" rx="16" class="lg dash"/><rect x="1684" y="440" width="132" height="104" rx="16" class="lg dash"/></g>
    <g data-e="table"><rect x="1864" y="276" width="550" height="402" rx="22" class="sh"/><rect x="1860" y="270" width="550" height="402" rx="22" class="cd"/>
      <text x="1884" y="305" class="t2 b" style="font-size:22px">Close-up frames</text><text data-e="nfr" x="2386" y="305" class="end tg b" style="font-size:22px">0 frames</text>
      ${CX.map(x => `<rect x="${x - 56}" y="${CY - 65}" width="112" height="130" rx="12" class="lg dash"/><circle cx="${x}" cy="486" r="10" class="lg dash"/>`).join('')}
      <g transform="translate(2290 590) rotate(-7)"><rect data-e="vslot" x="-104" y="-29" width="208" height="58" rx="12" class="lg dash"/></g>
      ${[0, 1, 2].map(j => `<circle data-a="td" cx="${1890 + j * 17}" cy="634" r="4.500" class="f-agent"/>`).join('')}
      ${[0, 1, 2, 3].map(j => `<rect data-a="rb" x="1884" y="${536 + j * 20}" width="0" height="7" rx="3.500" class="bar2"/>`).join('')}</g>
    ${CX.map((x, i) => `<g transform="translate(${x} 486)"><g data-a="tk"><circle r="10" class="f-agent"/><path d="M-4.500 0l3 3 6-6" class="lw" style="stroke-width:1.8"/></g></g>`).join('')}
    <g data-e="judge"><g transform="translate(0 20)"><rect x="2474" y="246" width="180" height="180" rx="30" class="sh"/><rect x="2470" y="240" width="180" height="180" rx="30" class="cd"/>
      <path d="M2560 240V222" class="ln"/><circle data-e="led" cx="2560" cy="217" r="6" class="f-agent"/>
      <g transform="translate(2560 330)"><circle data-e="jring" r="70" class="l2 dash"/><circle r="56" fill="${C.card}" stroke="${C.agent}" stroke-width="2.200"/>
        <g data-e="iris"><circle r="25" class="f-agent"/><circle r="10" class="f-night"/><circle cx="-8" cy="-9" r="4.500" fill="${C.ink}"/></g></g></g></g>
    <g transform="translate(2560 476)"><g data-e="jlab"><text class="l mid">Alert judge</text></g></g>
    ${tag('tgQ', 'Qwen3-VL', 2560, 514)}
    ${['Suspicious', 'Staff', 'Normal'].map((s, j) => `<g transform="translate(2560 ${568 + j * 44})"><g data-a="chip"><rect data-a="chipr" x="-88" y="-19" width="176" height="38" rx="19" class="pl"/><text data-a="chipt" y="7.500" class="mid b" style="font-size:21px">${s}</text></g></g>`).join('')}
    <g data-e="feed"><rect x="1684" y="700" width="970" height="56" rx="16" class="f-tint"/>
      <g clip-path="url(#classroom-fs)"><g data-e="feedS">${Array.from({ length: 17 }, (_, i) => { const x = 1860 + i * 96, hot = i % 6 === 3;
        return `<rect x="${x}" y="708" width="84" height="40" rx="8" fill="${C.card}" stroke="${hot ? C.live : C.line}" stroke-width="${hot ? 2.5 : 1.5}"/><g class="${hot ? 'la' : 'lg'}" style="stroke-width:1.800"><circle cx="${x + 42}" cy="721" r="5.500"/><path d="M${x + 30} 742c0-8 5-11 12-11s12 3 12 11"/></g>`; }).join('')}</g>
        <rect x="1684" y="700" width="176" height="56" class="f-night"/><circle data-e="feedD" cx="1712" cy="728" r="6" class="f-live"/><text x="1728" y="736" class="b tp" style="font-size:22px">Live feed</text></g></g>
    <path data-e="beam" class="l2" d="M0 0"/>
    ${CX.map((x, i) => crop('cA', i, 0)).join('')}${CX.map((x, i) => crop('cB', i, 1)).join('')}
    <g data-e="scan"><rect x="-14" y="316" width="28" height="146" rx="8" class="f-live" opacity=".14"/><path d="M0 312V466" class="la" style="stroke-width:2.600"/></g>
    <circle data-e="stBu" cx="2290" cy="590" r="6" class="la"/>
    <g transform="translate(2290 590) rotate(-7)"><g data-e="stA"><rect x="-104" y="-29" width="208" height="58" rx="12" fill="${C.card}" stroke="${C.live}" stroke-width="3.500"/><text y="9" class="mid ta" style="font-size:25px;font-weight:600">Suspicious</text></g></g>
    <g transform="translate(2290 590) rotate(-7)"><g data-e="stB"><rect x="-70" y="-29" width="140" height="58" rx="12" fill="${C.card}" stroke="${C.ink3}" stroke-width="3.500"/><text y="10" class="mid t3" style="font-size:29px;font-weight:600">Staff</text></g></g>

    <!-- ROOM 3: the per-seat board and the key figures -->
    <g data-e="board"><rect x="2865" y="157" width="668" height="470" rx="26" class="sh"/><rect x="2860" y="150" width="668" height="470" rx="26" class="cd"/>
      ${K.tile('sheet', 2908, 200, 42)}<text x="2942" y="211" class="xl">Seat board</text>
      <rect x="3359" y="268" width="132" height="104" rx="16" class="lg dash"/>
      <circle cx="2900" cy="576" r="8" class="f-live"/><text x="2916" y="584" class="t2 b" style="font-size:22px">suspicious</text>
      <rect x="3056" y="567" width="18" height="18" rx="5" class="lg"/><text x="3084" y="584" class="t2 b" style="font-size:22px">clear</text></g>
    ${BY.map(y => BX.map(x => `<g transform="translate(${x} ${y})"><g data-a="seat"><rect data-a="seatr" x="-42" y="-36" width="84" height="72" rx="14" class="f-ground" stroke="${C.line}" stroke-width="1.500"/>
      <g data-a="seatg" class="lg" style="stroke-width:2"><circle cy="-15" r="8"/><path d="M-15 12c0-10 6-15 15-15s15 5 15 15"/></g>
      <rect data-a="seatt" x="-28" y="21" width="56" height="5" rx="2.500" class="f-line"/><rect data-a="seatm" x="-28" y="21" width="14" height="5" rx="2.500" class="f-agent2"/></g></g>`).join('')).join('')}
    <circle data-e="sBu" cx="3175" cy="388" r="6" class="la"/><circle data-e="sRing" cx="3175" cy="388" r="6" class="la"/>
    <path data-e="conn" class="la" d="M3363 320C3340 320 3345 339 3320 339L3215 339C3185 339 3175 342 3175 352"/>
    ${tag('evP', 'Suspicious', 3425, 402, 'a', 20)}
    <g transform="translate(3425 440)"><g data-e="evS"><text y="9" class="mid b" style="font-size:22px">Seat #07</text>
      <circle cx="-64" cy="36" r="10" class="f-done"/><path d="M-68.500 36l3 3 6-6" class="lw" style="stroke-width:1.8"/><text x="-48" y="43" class="b td" style="font-size:20px">VLM checked</text></g></g>
    <path data-e="stLine" class="l2" d="M2925 664H3445"/>
    ${[0, 1, 2].map(() => `<circle data-a="sd" r="5" class="f-live"/>`).join('')}
    ${[['user', 'Pose'], ['pin', 'Track'], ['chart', 'Rarity'], ['eye', 'Judge'], ['sheet', 'Board']].map((s, i) => `<g data-a="stp">${K.tile(s[0], 2925 + i * 130, 664, 38)}<text x="${2925 + i * 130}" y="714" class="l mid">${s[1]}</text></g>`).join('')}
    <g transform="translate(3570 0)">
      <g data-e="f1"><text y="235" class="num" style="font-size:54px"><tspan data-e="n7" class="tg">0</tspan><tspan class="t2" style="font-size:34px"> of 14</tspan></text>
        <text y="271" class="l t2">confirmed moments found</text>
        ${Array.from({ length: 14 }, (_, i) => `<circle data-a="fd" cx="${8 + i * 22}" cy="300" r="7" class="f-line"/>`).join('')}</g>
      <g data-e="f2"><text y="410" class="num" style="font-size:54px"><tspan class="t2" style="font-size:34px">about </tspan><tspan class="tg">1</tspan><tspan class="t2" style="font-size:34px"> alert</tspan></text>
        <text y="446" class="l t2">per person-hour</text><path d="M0 338H356" class="lg"/>${K.tile('bell', 330, 392, 46, 'ica')}<circle cx="330" cy="392" r="31" class="lg" style="stroke-width:3"/><circle data-e="bellP" cx="330" cy="392" r="31" class="la" style="stroke-width:3"/><circle data-e="bellR" cx="330" cy="392" r="6" class="la"/></g>
      <g data-e="f3"><text y="585" class="num" style="font-size:54px"><tspan data-e="n27" class="tg">$0.00</tspan></text>
        <text y="621" class="l t2">per camera-hour, checks included</text><path d="M0 508H356" class="lg"/>${K.tile('cam', 330, 567, 46)}<circle data-e="camR" cx="347" cy="550" r="5" class="f-live"/></g>
    </g>
    <!-- the two hero frames ride above everything -->
    ${frameCard('fb', 1)}${frameCard('hero', 0)}
  </g>
  <!-- fixed captions -->
  <g data-e="capG"><rect data-e="capS" x="43" y="39" width="400" height="60" rx="30" class="sh"/><rect data-e="capR" x="40" y="34" width="400" height="60" rx="30" class="cd"/>
    <circle cx="72" cy="64" r="19" class="f-agent"/><text data-e="capN" x="72" y="71.500" class="mid b tw" style="font-size:21px">1</text>
    ${CAP.map(s => `<text data-a="cap" x="104" y="74.500" class="xl">${s}</text>`).join('')}</g>
  <g data-e="hud">
    <circle data-e="hudB" cx="710" cy="64" r="6" class="la"/><g data-e="live"><rect x="664" y="46" width="92" height="36" rx="18" class="f-live"/><circle data-e="liveD" cx="684" cy="64" r="5" fill="${C.night}"/><text x="696" y="71.500" class="b tw" style="font-size:21px">Live</text></g>
    ${[[814, 'cameras'], [944, 'centres'], [1068, 'GPUs']].map((s, i) => `<text data-a="hn" x="${s[0]}" y="74" class="end num tg" style="font-size:30px">0</text><text x="${s[0] + 8}" y="73" class="l t2">${s[1]}</text>`).join('')}</g>`;

  PF.scene({
    id: 'classroom', label: 'A ceiling camera watches an exam hall. Pose skeletons are drawn on every candidate, one unusual lean raises an alert, a vision model checks close-up frames and the confirmed flag lands on a seat board.', dur: 36,
    svg,
    init(E, K) {
      /* groups driven by K.put / K.cam use plain SVG transform semantics (origin 0,0) */
      const raw = e => { e.style.transformBox = 'view-box'; e.style.transformOrigin = '0 0'; };
      [E.world, E.inv, E.sweep, E.hero, E.fb, E.scan, E.feedS, E.lens, E.iris, E.trDot, E.trRing, E.od, E.jring, E.hh, E.mh]
        .concat(E.A.up, E.A.us, E.A.trkw, E.A.pen, E.A.cA, E.A.cB, E.A.wd, E.A.sd).forEach(raw);
    },
    frame(t, now, E, K) {
      const { seg, win, lerp, io, ease } = K, A = E.A, sin = Math.sin;
      /* ---------- camera: hall, push in on the lean + rarity panel, judge, board ---------- */
      const [cx, cy, cz] = K.camK(t, [600, 385, 1], [[2.4, 4.6, 600, 400, 1.04], [7.5, 9.1, 1012, 373, 1.22, .03], [12.7, 14.9, 2168, 476, 1.12, .06], [25.4, 27.8, 3400, 380, 1, .07]]);
      K.cam(E.world, cx, cy, cz);

      /* ---------- captions and the fixed stat line ---------- */
      const cw = [[7.4, 8.0], [13.4, 14.4], [26.6, 27.6]], ci = t < 7.6 ? 0 : t < 13.6 ? 1 : t < 26.8 ? 2 : 3;
      let w = CAPW[0]; cw.forEach(([a, b], i) => { w = lerp(w, CAPW[i + 1], io(seg(t, a, b))); });
      K.setA(E.capR, 'width', Math.round(w)); K.setA(E.capS, 'width', Math.round(w));
      K.rise(E.capG, seg(t, .15, .6), 12); K.text(E.capN, ci < 3 ? String(ci + 1) : '3');
      A.cap.forEach((e, i) => K.rise(e, win(t, i ? cw[i - 1][0] + .2 : .3, i < 3 ? cw[i][0] + .2 : 99, .35, .2), 10));
      K.show(E.hud, seg(t, .7, 1.1));
      K.pop(E.live, seg(t, 2.0, 2.45)); K.burst(E.hudB, t < 33 ? seg(t, 2.0, 2.8) : seg(t, 33.3, 34.2), 20, 58); K.setS(E.liveD, 'opacity', .35 + .65 * K.tri(now * .9));
      [24, 8, 4].forEach((n, i) => K.count(A.hn[i], 0, n, t > 20 ? 1 : seg(t, .8 + i * .25, 1.9 + i * .15)));

      /* ---------- chapter 1: the hall, skeletons, track ids ---------- */
      K.rise(E.hall, seg(t, 0, .45), 14);
      K.put(E.lens, sin(now * .7) * 9, 0); K.setS(E.rec, 'opacity', (now * 1.2) % 1 < .55 ? 1 : .15);
      K.put(E.hh, 1000, 181, 1, now * 2); K.put(E.mh, 1000, 181, 1, now * 24);
      K.setA(E.hh, 'd', 'M0 0V-9'); K.setA(E.mh, 'd', 'M0 0V-13');
      K.setS(E.cone, 'opacity', seg(t, .6, 1.4) * (.035 + .012 * sin(now * 1.6)));
      K.put(E.sweep, 0, lerp(232, 692, seg(t, 2.5, 4.7))); K.setS(E.sweep, 'opacity', win(t, 2.4, 4.8, .2, .3));
      K.pop(E.tgPose, seg(t, 2.5, 2.95)); K.pop(E.tgTrack, seg(t, 5.2, 5.65));
      const lean = K.spr(seg(t, 9.2, 10.4)), hot = t >= 9.9, hc = hot ? C.live : C.agent;
      SEATS.forEach((s, i) => {
        K.pop(A.fig[i], seg(t, .25 + i * .09, .7 + i * .09));
        const t0 = 2.75 + s.r * .65 + s.c * .1;
        K.draw(A.sk[i], seg(t, t0, t0 + .7)); K.pop(A.jt[i], seg(t, t0 + .45, t0 + .85));
        K.pop(A.trk[i], seg(t, 5.3 + ((i * 5) % 12) * .11, 5.75 + ((i * 5) % 12) * .11));
        const sway = sin(now * .8 + i * 1.7) * 1.6;
        const ux = i === F ? 18 * lean : 0, ur = (i === F ? 27 * lean : 0) + sway;
        K.put(A.up[i], ux, 0, 1, ur); K.put(A.us[i], ux, 0, 1, ur);
        K.put(A.pen[i], sin(now * 7 + i * 2.3) * (i === F && hot ? 0 : 2.2), 0);
        if (i === F) { K.put(A.trkw[i], 20 * lean, -4 * lean); K.setS(A.sk[i], 'stroke', hc); K.setS(A.jt[i], 'color', hc); K.setS(A.tbox[i], 'stroke', hot ? C.live : C.agent2); K.setS(A.ttag[i], 'fill', hc);
          K.setS(A.tbox[i], 'strokeWidth', hot ? 2 + .8 * K.tri(now * 1.5) : 1.6); }
      });
      /* the invigilator paces the aisle the whole time */
      const iy = 440 + 160 * sin((t - 1.5) * .5), step = sin(t * 7) * 4;
      K.put(E.inv, 590, iy + Math.abs(step) * .4); K.pop(E.invp, seg(t, 1.5, 1.95));
      K.setA(E.lg1, 'y', 24 + step * .8); K.setA(E.lg2, 'y', 24 - step * .8);
      K.draw(E.invsk, seg(t, 4.3, 5.0)); K.pop(E.invt, seg(t, 6.7, 7.1));

      /* ---------- chapter 2: the lean, the rarity maths, the capture ---------- */
      K.draw(E.gaze, seg(t, 9.9, 10.4)); K.pop(E.gazeT, seg(t, 10.3, 10.7));
      K.pop(E.panel, seg(t, 7.9, 8.4));
      A.hb.forEach((e, i) => { const h = HB[i] * ease(seg(t, 8.3 + i * .06, 8.8 + i * .06)) * (1 + .03 * sin(now * 2 + i)); K.setA(e, 'height', h.toFixed(1)); K.setA(e, 'y', (168 - h).toFixed(1)); });
      const oh = 18 * K.back(seg(t, 11.0, 11.4)); K.setA(E.hout, 'height', oh.toFixed(1)); K.setA(E.hout, 'y', (168 - oh).toFixed(1));
      const k1 = seg(t, 8.6, 10.75), k2 = seg(t, 10.75, 11.25);
      K.draw(E.trLow, k1); K.draw(E.trHi, ease(k2));
      /* the two end points are measured once: the dot rests on them for most of the film */
      const atC = (p, k) => k <= 0 ? (p._p0 || (p._p0 = K.at(p, 0))) : k >= 1 ? (p._p1 || (p._p1 = K.at(p, 1))) : K.at(p, k);
      const tp = k2 > 0 ? atC(E.trHi, ease(k2)) : atC(E.trLow, k1), over = k2 > 0;
      K.put(E.trDot, tp.x, tp.y); K.setS(E.trDot, 'opacity', seg(t, 8.6, 8.8)); K.setS(E.trDot, 'fill', over ? C.live : C.agent);
      K.put(E.trRing, tp.x, tp.y); K.burst(E.trRing, over ? (now * .8) % 1 : 0, 6, 20);
      K.draw(E.wire, seg(t, 10.0, 10.6));
      A.wd.forEach((e, i) => { const k = t < 11.6 ? seg(t, 10.5 + i * .22, 11.1 + i * .22) : t < 13.2 ? (now * .7 + i / 3) % 1 : 0;
        if (k > 0 && k < 1) { const p = K.at(E.wire, k); K.put(e, p.x, p.y); } K.setS(e, 'opacity', k > 0 && k < 1 ? 1 : 0); });
      const ok = seg(t, 10.7, 11.05), op = K.hop([0, 148], [250, 146], ok, 74); K.put(E.od, op[0], op[1]); K.setS(E.od, 'opacity', ok > 0 && ok < 1 ? 1 : 0);
      K.pop(E.alert, seg(t, 11.3, 11.75)); K.burst(E.alB, t < 12.2 ? seg(t, 11.3, 12.1) : t < 14 ? (now * .7) % 1 : 0, 24, 64);
      K.pop(E.brk, Math.min(seg(t, 11.45, 11.85), 1 - seg(t, 12.5, 12.8)));
      K.setS(E.flash, 'opacity', (win(t, 11.78, 12.02, .05, .19) * .85).toFixed(2));

      /* ---------- the hero frame: captured, hops to the judge, later to the board ---------- */
      const h1 = seg(t, 12.6, 14.8), h2 = seg(t, 25.4, 27.6), lift = io(seg(t, 11.85, 12.5));
      let hp = [748, 462 - 52 * lift], hs = 1.12 - .17 * lift, hr = 0;
      if (h1 > 0) { hp = K.hop([748, 410], SLOT_A, h1, 80); hs = .95 + .05 * h1; hr = sin(Math.PI * h1) * -8; }
      if (h2 > 0) { hp = K.hop(SLOT_A, EVID, h2, 100); hs = 1; hr = sin(Math.PI * h2) * -8; }
      const rest = (h1 >= 1 && h2 <= 0) || h2 >= 1 ? sin(now * 2.1) * 2 : 0;
      K.put(E.hero, hp[0], hp[1] + rest, hs, hr); K.setS(E.hero, 'opacity', seg(t, 11.85, 12.0));
      K.pop(E.herok, seg(t, 19.2, 19.65));

      /* ---------- chapter 3: the alert judge ---------- */
      K.rise(E.inLab, seg(t, 12.9, 13.5), 10); K.show(E.inbox, seg(t, 12.9, 13.4)); K.pop(E.table, seg(t, 13.2, 13.7)); K.pop(E.judge, seg(t, 13.5, 13.95));
      K.rise(E.jlab, seg(t, 13.8, 14.4), 10); K.pop(E.tgQ, seg(t, 14.0, 14.45));
      const scA = win(t, 16.25, 18.55, .1, .1), scB = win(t, 22.55, 23.85, .1, .1), scanning = Math.max(scA, scB);
      const sx = t < 17.45 ? lerp(1876, 2394, K.q2(seg(t, 16.3, 17.4))) : t < 20 ? lerp(2394, 1876, K.q2(seg(t, 17.5, 18.5))) : lerp(1876, 2394, K.q2(seg(t, 22.6, 23.8)));
      K.put(E.scan, sx, 0); K.setS(E.scan, 'opacity', scanning);
      K.setA(E.beam, 'd', `M2516 372L${sx.toFixed(1)} 312`); K.setS(E.beam, 'opacity', scanning * .7);
      const clr = seg(t, 19.9, 20.4), dimB = seg(t, 24.5, 25.1);
      let nA = 0, nB = 0;
      CX.forEach((x, i) => {
        const ka = seg(t, 15.0 + i * .22, 15.6 + i * .22), pa = K.hop(SLOT_A, [x, CY], ka, 46), ca = seg(t, 19.9 + i * .06, 20.3 + i * .06);
        K.put(A.cA[i], pa[0], pa[1] + 26 * ease(ca), lerp(.45, 1, io(ka))); K.setS(A.cA[i], 'opacity', seg(ka, 0, .2) * (1 - ca)); if (ka >= 1 && ca <= 0) nA++;
        const kb = seg(t, 21.5 + i * .2, 22.05 + i * .2), pb = K.hop(SLOT_B, [x, CY], kb, 46);
        K.put(A.cB[i], pb[0], pb[1], lerp(.45, 1, io(kb))); K.setS(A.cB[i], 'opacity', seg(kb, 0, .2) * (1 - .5 * dimB)); if (kb >= 1) nB++;
        const near = scanning > 0 && Math.abs(sx - x) < 60;
        K.setS(A.cAb[i], 'stroke', near ? C.live : C.line); K.setS(A.cBb[i], 'stroke', near ? C.live : C.line);
        const f = (x - 1876) / 518;
        K.pop(A.tk[i], Math.max(seg(t, 16.35 + f * 1.05, 16.7 + f * 1.05) * (1 - seg(t, 19.9, 20.2)), seg(t, 22.65 + f * 1.15, 23.0 + f * 1.15)));
      });
      const nf = t < 21 ? nA : nB; K.text(E.nfr, nf + (nf === 1 ? ' frame' : ' frames'));
      [200, 250, 150, 220].forEach((bw, j) => K.setA(A.rb[j], 'width', (bw * Math.max(ease(seg(t, 17.4 + j * .3, 18.2 + j * .3)) * (1 - clr), ease(seg(t, 22.8 + j * .25, 23.5 + j * .25)))).toFixed(1)));
      K.put(E.iris, scanning > 0 ? lerp(-22, -8, (sx - 1876) / 518) : sin(now * .9) * 8, scanning > 0 ? 12 : 3 + sin(now * 1.3) * 3);
      K.put(E.jring, 0, 0, 1, (now * (scanning > 0 ? 90 : 22)) % 360);
      K.setS(E.led, 'fill', scanning > 0 && (now * 4) % 1 < .5 ? C.live : C.agent);
      const think = (t >= 16.3 && t < 18.8) || (t >= 22.6 && t < 24.1);
      A.td.forEach((e, j) => K.setS(e, 'opacity', think ? (.25 + .75 * K.tri(now * 1.5 - j * .22)).toFixed(2) : 0));
      K.rise(E.feed, seg(t, 14.2, 14.9), 16); K.put(E.feedS, -((now * 26) % 576), 0); K.setS(E.feedD, 'opacity', (now * 1.2) % 1 < .55 ? 1 : .2);
      const cyc = Math.floor(t * 6) % 3, lockA = t >= 18.8 && t < 20.4, lockB = t >= 24.1;
      A.chip.forEach((e, j) => { K.pop(e, seg(t, 14.1 + j * .13, 14.55 + j * .13));
        const on = (lockA && j === 0) || (lockB && j === 1), col = lockA ? C.live : C.ink3;
        K.setS(A.chipr[j], 'fill', on ? col : C.card); K.setS(A.chipr[j], 'stroke', on ? col : think && cyc === j ? C.agent : C.line);
        K.setS(A.chipr[j], 'strokeWidth', think && cyc === j ? 2.6 : 1.5); K.setS(A.chipt[j], 'fill', on ? C.night : C.ink2); });
      K.pop(E.stA, Math.min(seg(t, 18.8, 19.25), 1 - seg(t, 20.0, 20.4))); K.burst(E.stBu, seg(t, 18.8, 19.6), 40, 130);
      K.pop(E.stB, seg(t, 24.1, 24.55)); K.setS(E.vslot, 'opacity', (t >= 18.8 && t < 20.4) || t >= 24.1 ? 0 : 1);
      /* second flag: the invigilator. Judged "Staff", greyed and set aside */
      const kb2 = seg(t, 20.4, 21.4), pb2 = K.hop([2010, 728], SLOT_B, kb2, 120), dis = ease(seg(t, 24.6, 25.2));
      K.put(E.fb, pb2[0], pb2[1] + 12 * dis, lerp(.38, 1, io(kb2)) - .12 * dis, sin(Math.PI * kb2) * 8 - 5 * dis); K.setS(E.fb, 'opacity', seg(t, 20.4, 20.6) * (1 - .45 * dis));
      K.setS(E.fbb, 'stroke', t >= 24.1 ? C.grey : C.live); K.setS(E.fbf, 'fill', t >= 24.1 ? C.grey : C.live); K.pop(E.fbk, seg(t, 24.5, 24.95));

      /* ---------- the seat board and the three figures ---------- */
      K.rise(E.board, seg(t, 25.8, 26.5), 20);
      const lit = seg(t, 28.2, 28.5);
      A.seat.forEach((e, i) => { K.pop(e, seg(t, 26.3 + i * .07, 26.75 + i * .07));
        if (i === F) { K.setS(A.seatr[i], 'fill', lit > 0 ? C.live : C.ground); K.setS(A.seatr[i], 'stroke', lit > 0 ? C.live : C.line); K.setS(A.seatg[i], 'stroke', lit > 0 ? C.night : C.grey); }
        const hotS = i === F && lit > 0; K.setA(A.seatm[i], 'width', hotS ? 56 : (10 + 14 * (.5 + .5 * sin(now * 1.1 + i * 2.4))).toFixed(1));
        K.setS(A.seatm[i], 'fill', hotS ? C.night : C.agent2); K.setS(A.seatt[i], 'opacity', hotS ? .35 : 1); });
      K.draw(E.conn, seg(t, 27.7, 28.25)); K.burst(E.sBu, seg(t, 28.2, 29.0), 30, 90); K.burst(E.sRing, lit >= 1 ? (now * .55) % 1 : 0, 40, 66);
      K.pop(E.evP, seg(t, 28.5, 28.95)); K.rise(E.evS, seg(t, 28.8, 29.4), 12);
      K.draw(E.stLine, seg(t, 27.0, 28.0));
      A.stp.forEach((e, i) => K.pop(e, seg(t, 27.0 + i * .2, 27.45 + i * .2)));
      A.sd.forEach((e, i) => { const k = (now * .22 + i / 3) % 1; K.put(e, 2925 + 520 * k, 664); K.setS(e, 'fill', k > .8 ? C.done : C.live); K.setS(e, 'opacity', t > 28.2 ? Math.min(1, K.tri(k) * 6) : 0); });
      K.rise(E.f1, seg(t, 29.0, 29.7)); K.count(E.n7, 0, 7, seg(t, 29.2, 30.2));
      A.fd.forEach((e, i) => K.setS(e, 'fill', i < 7 && t >= 29.5 + i * .11 ? C.done : C.line));
      K.rise(E.f2, seg(t, 30.6, 31.3)); const bk = (now * .2) % 1; K.setS(E.bellP, 'strokeDasharray', `${(194.8 * bk).toFixed(1)} 195`); K.burst(E.bellR, t > 31 ? seg(bk, 0, .28) : 0, 32, 52);
      K.rise(E.f3, seg(t, 31.9, 32.6)); K.count(E.n27, 0, .27, seg(t, 32.0, 33.0), v => '$' + v.toFixed(2));
      K.setS(E.camR, 'opacity', (now * 1.2) % 1 < .55 ? 1 : .15);
    }
  });
})();
