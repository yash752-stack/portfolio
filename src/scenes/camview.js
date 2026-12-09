/* CAMVIEW: compliance portal for exam CCTV.
   Rooms (world coordinates):
     1  x 40..1170   workbook (hero) -> portal browser -> database + evidence vault
     2  x 1290..2080 four outputs: PDF report, live report, camera health, three-way match
     3  y 930        deploy lane: commit -> clean-copy test -> build -> health check -> live
   The end frame pulls back to show the portal with every output and the lane beneath.
   Nodes that are scaled or rotated about their own origin use data-k (collected in init),
   because data-e / data-a nodes transform about their bounding-box centre. */
PF.scene({
  id: 'camview', dur: 37.5,
  label: 'An alert workbook is uploaded to a compliance portal, which fills a database and an evidence vault, builds reports, tracks camera health with tickets, and deploys with automatic rollback',
  svg: (() => {
    const K = PF.K, R = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
    const tick = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" class="f-done"/><path d="M${x - r * .42} ${y + r * .04}l${r * .3} ${r * .3} ${r * .52}-${r * .6}" class="lw"/>`;
    /* label that keeps a constant on-screen size whatever the camera zoom */
    const lb = (x, y, txt, cls = 'l mid', m = 1.6) => `<g data-k="lb" data-p="${x},${y}" data-m="${m}"><text class="${cls}">${txt}</text></g>`;
    /* evidence frame: a small image card, generic silhouette, gold detection corners */
    const fcard = () => `<rect x="-21" y="-15" width="48" height="38" rx="7" class="sh"/><rect x="-24" y="-19" width="48" height="38" rx="7" class="cd"/>
      <rect x="-19" y="-14" width="38" height="28" rx="4" class="f-tint"/><circle cy="-4" r="5" class="f-agent2"/><path d="M-9 14c0-7 4-10 9-10s9 3 9 10z" class="f-agent2"/>
      <path d="M-14 -5v-5h5M14 -5v-5h-5M-14 5v5h5M14 5v5h-5" class="la" style="stroke-width:1.6"/>`;
    const panel = (x, y, key, title, ghost, inner) => `<g transform="translate(${x} ${y})"><g data-e="p${key}">
      <rect x="-184" y="-152" width="380" height="320" rx="24" class="sh"/><rect x="-190" y="-160" width="380" height="320" rx="24" class="cd"/>
      ${lb(-166, -116, title, 'l')}
      <g data-e="g${key}"><rect x="-150" y="-84" width="300" height="214" rx="16" class="lg dash"/>${K.icon(ghost, 0, 23, 56, 'icg')}</g>
      ${inner}
      <g transform="translate(176 -146)"><g data-a="pbd">${tick(0, 0, 16)}</g><circle data-a="pbb" r="6" class="ld"/></g></g></g>`;
    const SX = [560, 920, 1280, 1640, 2000];
    const sIcon = ['<circle r="8"/><path d="M-22 0h14M8 0h14"/>', '<rect x="-16" y="-10" width="20" height="26" rx="4"/><path d="M-6 -10v-6h20a2 2 0 012 2v22h-12"/><path d="M-11 4l4 4 6-8"/>',
      '', '<path d="M-22 2h10l5-14 8 26 6-12h15"/>', ''];

    return `
  <defs><pattern id="camview-dots" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="22" cy="22" r="1.7" class="f-line"/></pattern></defs>
  <rect width="1200" height="760" class="f-card"/>
  <g data-k="world">
    <rect x="-700" y="-500" width="3600" height="2200" fill="url(#camview-dots)"/>

    <!-- wires (drawn on before anything travels) -->
    <path data-e="wdb" class="l2" d="M910 340 C 968 340, 962 300, 1024 300"/>
    <path data-e="wv" class="l2" d="M910 520 C 968 520, 962 560, 1018 560"/>
    <path data-e="wa" class="l2" d="M1152 292 C 1225 292, 1215 250, 1290 250"/>
    <path data-e="wc" class="l2" d="M1162 566 C 1225 566, 1215 620, 1290 620"/>
    <path data-e="wab" class="l2" d="M1670 250H1700"/><path data-e="wcd" class="l2" d="M1670 620H1700"/>

    <!-- ROOM 1: the portal, a browser window with real chrome -->
    <g transform="translate(640 420)"><g data-e="br">
      <rect x="-264" y="-202" width="540" height="420" rx="20" class="sh"/><rect x="-270" y="-210" width="540" height="420" rx="20" class="cd"/>
      <path d="M-270 -164v-26a20 20 0 0120-20h500a20 20 0 0120 20v26z" class="f-tint"/>
      <circle cx="-246" cy="-187" r="5.500" class="f-live"/><circle cx="-228" cy="-187" r="5.500" class="f-grey"/><circle cx="-210" cy="-187" r="5.500" class="f-agent2"/>
      <rect x="-182" y="-201" width="336" height="28" rx="14" class="f-card"/>
      <rect x="-170" y="-189" width="11" height="9" rx="2" class="f-done"/><path d="M-168 -189v-3a3.500 3.500 0 017 0v3" class="ld" style="stroke-width:1.6"/>
      <text data-e="url" x="-150" y="-182" class="s t2"></text>
      <circle cx="236" cy="-187" r="11" class="f-agent2"/>${K.icon('bell', 198, -187, 18, 'icg')}
      <rect data-e="load" x="-270" y="-166" width="0" height="3" class="f-live"/>
      <path d="M-270 -164h62v374h-42a20 20 0 01-20-20z" class="f-card"/>
      <rect data-e="nav" x="-262" y="-152" width="46" height="42" rx="13" class="tl"/>
      ${['sheet', 'shield', 'doc', 'chart', 'cam'].map((n, i) => `<g data-a="nv">${K.icon(n, -239, -131 + i * 52, 24)}</g>`).join('')}
      ${lb(-186, -122, 'Compliance portal', 'l', 1.5)}
      <g data-e="dzh">${K.icon('cloud', -71, 14, 60, 'icg')}<path d="M-71 44V8M-82 19l11-11 11 11" class="lg" style="stroke-width:2"/><text x="-71" y="88" class="t3 mid" style="font-size:21px;font-weight:600">drop workbook</text></g>
      <rect data-e="dz" x="-186" y="-98" width="230" height="284" rx="18" class="lg dash"/>
      <rect data-e="dz2" x="-186" y="-98" width="230" height="284" rx="18" class="ln" style="fill:var(--tint);fill-opacity:.45"/>
      <rect x="-150" y="160" width="158" height="8" rx="4" class="f-line" data-e="upt"/><rect data-e="upf" x="-150" y="160" width="0" height="8" rx="4" class="f-agent"/>
      ${['Rows', 'Frames', 'Checks'].map((n, i) => `<g transform="translate(62 ${-98 + i * 96})"><g data-a="sc"><rect width="188" height="86" rx="14" class="f-card" style="stroke:var(--line);stroke-width:1.5"/>
        ${K.icon(['db', 'shield', 'check'][i], 28, 29, 24)}<text x="50" y="36" class="b" style="font-size:21px">${n}</text>
        <rect x="16" y="58" width="156" height="8" rx="4" class="f-line"/><rect data-a="sf" x="16" y="58" width="0" height="8" rx="4" class="f-agent"/>
        <g transform="translate(160 29)"><g data-a="stk">${tick(0, 0, 12)}</g></g></g></g>`).join('')}
      <circle cx="270" cy="-80" r="6" class="cd" style="stroke:var(--agent)"/><circle cx="270" cy="100" r="6" class="cd" style="stroke:var(--agent)"/>
    </g></g>
    <g data-e="wbl">${lb(150, 596, 'Alert workbook', 'l mid', 1.2)}</g>

    <!-- database -->
    <g transform="translate(1090 300)"><g data-e="db">
      <ellipse cx="5" cy="56" rx="62" ry="18" class="sh"/><path d="M-60 -48v96a60 18 0 00120 0v-96z" class="f-card"/>
      ${R(3, j => `<path data-a="dbl" d="M-60 ${16 - 32 * j}a60 18 0 00120 0v32a60 18 0 01-120 0z" class="f-graph"/>`)}
      <path d="M-60 -16a60 18 0 00120 0M-60 16a60 18 0 00120 0" class="ln"/><path d="M-60 -48v96a60 18 0 00120 0v-96" class="ln"/>
      <ellipse cy="-48" rx="60" ry="18" class="f-card"/><ellipse cy="-48" rx="60" ry="18" class="ln"/>
      ${R(3, j => `<circle data-a="led" cx="-40" cy="${42 - 32 * j}" r="3.500" class="f-agent"/>`)}
      <g transform="translate(48 -66)"><g data-e="dbt">${tick(0, 0, 16)}</g></g></g>
      <circle data-e="dbb" r="6" class="ld"/></g>
    <g data-e="dbl2">${lb(1090, 398, 'Database')}</g>

    <!-- evidence vault -->
    <g transform="translate(1090 560)"><g data-e="vt">
      <rect x="-65" y="-58" width="140" height="130" rx="20" class="sh"/><rect x="-50" y="60" width="24" height="12" rx="4" class="f-grey"/><rect x="26" y="60" width="24" height="12" rx="4" class="f-grey"/>
      <rect x="-78" y="-42" width="12" height="20" rx="4" class="f-agent2"/><rect x="-78" y="22" width="12" height="20" rx="4" class="f-agent2"/>
      <rect x="-70" y="-65" width="140" height="130" rx="20" class="f-graph" style="stroke:var(--agent2);stroke-width:2"/><rect x="-58" y="-53" width="116" height="106" rx="13" class="l2" style="opacity:.6"/>
      ${R(6, j => `<rect data-a="vp" x="${-46 + j * 16}" y="-44" width="11" height="6" rx="3" class="f-agent2"/>`)}
      <circle cy="8" r="32" class="f-card"/><g data-k="dial"><circle r="23" class="ln"/><path d="M0 -23V23M-23 0H23" class="ln"/><circle r="7" class="f-agent"/></g>
      <g transform="translate(58 -70)"><g data-e="vtt">${tick(0, 0, 16)}</g></g></g>
      <circle data-e="vtb" r="6" class="ld"/></g>
    <g data-e="vtl">${lb(1090, 668, 'Vault (S3)')}</g>

    <!-- ROOM 2: outputs -->
    ${panel(1480, 250, 'A', 'PDF report', 'doc', `
      <g transform="translate(-93 23)"><g data-e="pgb">${R(2, () => `<g data-k="pgk"><rect x="-75" y="-115" width="150" height="230" rx="8" class="cd"/></g>`)}</g></g>
      <g data-e="pg"><rect x="-164" y="-86" width="150" height="230" rx="8" class="sh"/><rect x="-168" y="-92" width="150" height="230" rx="8" class="cd"/><path d="M-40 -92l22 22h-22z" class="f-tint"/></g>
      <rect data-e="pgh" x="-158" y="-82" width="106" height="20" rx="5" class="f-agent"/>
      ${R(2, i => `<rect data-a="pgt" x="-158" y="${-52 + i * 12}" width="${[92, 64][i]}" height="6" rx="3" class="bar2"/>`)}
      <path data-e="pgx" d="M-160 -22V31h70" class="lg"/>
      ${R(4, i => `<rect data-a="pgc" x="${-155 + i * 16}" y="30" width="11" height="0" rx="3" class="${i % 2 ? 'f-agent2' : 'f-agent'}"/>`)}
      ${R(4, i => `<g data-a="pgr"><rect x="-158" y="${48 + i * 18}" width="130" height="13" rx="4" class="f-card"/><rect x="-153" y="${52.5 + i * 18}" width="${[70, 52, 84, 60][i]}" height="4" rx="2" class="bar2"/><circle cx="-38" cy="${54.5 + i * 18}" r="3" class="${i == 1 ? 'f-live' : 'f-agent2'}"/></g>`)}
      ${R(2, () => `<g data-k="th">${fcard()}</g>`)}
      <g transform="translate(-34 -96)"><g data-e="pdf"><rect x="-26" y="-15" width="52" height="30" rx="15" class="f-ink"/><text y="5.500" class="mid tw b" style="font-size:16px">PDF</text></g></g>
      <text data-e="tpl" x="24" y="-74" class="b" style="font-size:17px">1 template</text>
      ${R(30, i => `<rect data-a="mp" x="${24 + (i % 6) * 25}" y="${-58 + Math.floor(i / 6) * 25}" width="15" height="19" rx="3" class="f-line"/>`)}
      <text data-e="n30a" x="24" y="120" class="t2" style="font-size:17px">about</text><text data-e="n30" x="74" y="120" class="num tg">0</text><text data-e="n30l" x="24" y="143" class="t2" style="font-size:17px">exam bodies</text>`)}

    ${panel(1890, 250, 'B', 'Live report', 'chart', `
      <g transform="translate(112 -124)"><g data-e="lv"><rect x="-36" y="-15" width="72" height="30" rx="15" class="f-live"/><circle data-e="lvd" cx="-20" r="4.500" class="f-card"/><text x="7" y="5.500" class="mid tw b" style="font-size:16px">Live</text></g></g>
      <path data-e="bax" d="M-160 -74V69H-14" class="lg"/>
      ${R(6, i => `<rect data-a="bb" x="${-150 + i * 23}" y="68" width="15" height="0" rx="4" class="${i % 2 ? 'f-agent2' : 'f-agent'}"/>`)}
      <circle data-e="bdot" r="5" class="f-live"/>
      <g transform="translate(100 -12) rotate(-90)"><g data-e="dnw"><circle r="48" style="fill:none;stroke:var(--tint);stroke-width:18"/></g>
        <circle data-e="dn1" r="48" style="fill:none;stroke:var(--agent);stroke-width:18"/><g transform="rotate(223.200)"><circle data-e="dn2" r="48" style="fill:none;stroke:var(--agent2);stroke-width:18"/></g></g>
      <g data-e="dni">${K.icon('cam', 100, -12, 30)}</g>
      ${R(2, i => `<g data-a="lgd"><circle cx="58" cy="${64 + i * 17}" r="5" class="${i ? 'f-agent2' : 'f-agent'}"/><rect x="70" y="${61 + i * 17}" width="${[72, 50][i]}" height="6" rx="3" class="f-line"/></g>`)}
      <path data-e="sp" d="M-160 138l30-7 28 4 30-11 30 5 32-10 30 3 34-9 36 5 30-7 30 2" class="ln"/><circle data-e="spd" cx="150" cy="113" r="5" class="f-live"/><circle data-e="spr" cx="150" cy="113" r="6" class="la"/>`)}

    ${panel(1480, 620, 'C', 'Camera health', 'cam', `
      ${R(12, i => `<g transform="translate(${-140 + (i % 4) * 60} ${-69 + Math.floor(i / 4) * 50})"><g data-a="ct"><rect x="-26" y="-21" width="52" height="42" rx="9" class="f-card" style="stroke:var(--line);stroke-width:1.5"/>${K.icon('cam', -4, 2, 24)}<circle data-a="cdot" cx="17" cy="-12" r="4" class="f-agent2"/></g></g>`)}
      <g data-k="badw"><g data-e="bad"><rect x="-26" y="-21" width="52" height="42" rx="9" class="f-live"/>${K.icon('x', 0, 0, 26, 'icw')}</g></g>
      <circle data-e="cb" cx="-20" cy="-19" r="6" class="la"/><circle data-e="cb2" cx="-20" cy="-19" r="6" class="ld"/>
      ${R(12, i => `<rect data-a="hp" x="${-166 + i * 19.5}" y="78" width="15" height="8" rx="4" class="f-agent2"/>`)}
      <path data-e="hb" class="l2" d="M-166 122h44l7-14 11 28 9-22 6 8h52l7-14 11 28 9-22 6 8h52l7-14 11 28 9-22 6 8h30"/><circle data-e="hbd" r="4.500" class="f-agent"/>
      <g data-e="fxw"><circle cx="128" cy="62" r="24" class="lg"/><g transform="translate(128 62) rotate(-90)"><circle data-e="fx" r="24" class="ld" style="stroke-width:3"/></g><g data-k="fgear">${K.icon('gear', 0, 0, 26)}</g></g>
      <g transform="translate(128 62)"><g data-e="fxt">${tick(0, 0, 17)}</g></g>
      <g data-k="tkw"><g data-e="tk"><rect x="-49" y="-30" width="104" height="70" rx="12" class="sh"/><rect data-e="tkb" x="-52" y="-35" width="104" height="70" rx="12" class="f-live"/>
        <circle cx="-52" cy="6" r="7" class="f-card"/><circle cx="52" cy="6" r="7" class="f-card"/><path d="M-40 6H40" class="lw dash" style="opacity:.6;stroke-width:1.5"/>
        <text y="-8" class="mid tw b" style="font-size:19px">CV-0001</text><text data-e="tks" y="25" class="mid tw" style="font-size:15px">open</text></g></g>`)}

    ${panel(1890, 620, 'D', 'Three-way match', 'check', `
      ${['sheet', 'db', 'chart'].map((n, i) => `<g data-a="mt">${K.tile(n, -115 + i * 115, -58, 58)}<text x="${-115 + i * 115}" y="-6" class="mid t2" style="font-size:16px">${['Excel', 'Database', 'Report'][i]}</text></g>`).join('')}
      ${R(2, i => `<g transform="translate(${-57.5 + i * 115} -58)"><g data-a="eqw"><path data-a="eq" d="M-9 -6h18M-9 6h18" class="lg" style="stroke-width:3"/></g></g>`)}
      <circle data-e="msc" cy="38" r="14" class="la"/>
      ${R(11, i => `<circle data-a="ms" cx="${-150 + i * 30}" cy="38" r="11" class="lg dash"/>`)}
      ${R(11, i => `<g data-a="mk">${tick(-150 + i * 30, 38, 11)}</g>`)}
      <g data-e="m11"><text data-e="n11" x="-166" y="124" class="num tg">0</text><text x="-108" y="104" class="t2" style="font-size:16px">exams</text><text x="-108" y="124" class="t2" style="font-size:16px">matched</text></g>
      <circle data-e="m0b" cx="34" cy="108" r="6" class="ld"/>
      <g data-e="m0"><text x="18" y="124" class="num td">0</text><text x="56" y="124" class="td b" style="font-size:17px">mismatches</text></g>`)}

    <!-- ROOM 3: deploy lane -->
    <path data-e="trk0" class="lg dash" d="M560 930H2000" style="stroke-width:2"/><path data-e="trk" class="ln" d="M560 930H2000" style="stroke-width:3"/>
    <path data-e="rb" class="la" d="M1640 880 C 1420 792, 780 792, 560 880"/><path data-e="rbh" class="la" d="M560 880l13.800 2M560 880l8.700-11"/>
    ${SX.map((x, i) => `<g transform="translate(${x} 930)"><g data-a="st"><circle cx="4" cy="6" r="40" class="sh"/><circle r="40" class="cd"/><circle data-a="str" r="40" class="lg dash"/>
      ${i == 2 ? `<g data-k="gear">${K.icon('gear', 0, 0, 40)}</g>` : i == 4 ? `<g data-e="cld">${K.icon('cloud', 0, 0, 42)}</g>` : `<g class="ic" fill="none" style="stroke-width:2.2">${sIcon[i]}</g>`}
      <g transform="translate(36 -30)"><g data-a="stt">${tick(0, 0, 13)}</g></g></g></g>
      <g data-a="stl">${lb(x, 1002, ['Commit', 'Test on clean copy', 'Build', 'Health check', 'Live'][i], 'l mid', 1.55)}</g>`).join('')}
    <g transform="translate(560 1052)"><g data-a="sd"><path d="M-24 0H24" class="lg"/><circle cx="-24" r="6" class="f-agent2"/><circle r="6" class="cd"/><circle cx="24" r="6" class="cd"/>
      <circle data-e="cm1" r="6" class="f-live"/><circle data-e="cm2" cx="24" r="6" class="f-live"/></g></g>
    <g transform="translate(920 1052)"><g data-a="sd">${R(5, i => `<circle cx="${-40 + i * 20}" r="6" class="lg dash"/><circle data-a="tsd" cx="${-40 + i * 20}" r="6" class="f-done"/>`)}</g></g>
    <g transform="translate(1280 1052)"><g data-a="sd">${R(4, i => `<rect data-a="bl" x="-30" y="${9 - i * 8}" width="60" height="6" rx="3" class="f-line"/>`)}</g></g>
    <g transform="translate(1640 1052)"><g data-a="sd"><path data-e="ecp" d="M-50 0H50" class="lg dash"/><path data-e="ecg" class="la" d="M-50 0h26l6-13 10 26 8-20 5 7h45"/><circle data-e="ecd" r="4" class="f-done"/></g></g>
    <g transform="translate(2000 1052)"><g data-a="sd">${R(3, i => `<rect data-a="lvs" x="${-14 + i * 11}" y="${4 - i * 7}" width="7" height="${8 + i * 7}" rx="3" class="f-line"/>`)}</g></g>
    <circle data-e="lvr" cx="2000" cy="930" r="40" class="ld"/>
    <g transform="translate(1676 900)"><g data-e="hx"><circle r="13" class="f-live"/><path d="M-5 -5l10 10M5 -5l-10 10" class="lw"/></g></g>
    <circle data-e="lvb" cx="2000" cy="930" r="6" class="ld"/><circle data-e="hxb" cx="1640" cy="930" r="6" class="la"/>
    <g data-e="rbp"><g data-k="lb" data-p="1100,812" data-m="1.5"><rect data-e="rbr" x="-76" y="-19" width="152" height="38" rx="19" class="pl a"/><text data-e="rbt" y="7.500" class="l mid tw">Rolled back</text></g></g>
    <g data-k="pk"><g data-e="pki"><rect x="-20" y="-15" width="46" height="38" rx="8" class="sh"/><rect data-e="pkb" x="-23" y="-19" width="46" height="38" rx="8" class="f-live"/>
      <path d="M0 -19V-4M-8 -4H8" class="lw"/><rect x="-14" y="6" width="16" height="5" rx="2.500" class="barw"/></g></g>

    <!-- travellers of room 1 -->
    ${R(4, () => `<circle data-a="wd" r="4" class="f-agent"/>`)}
    ${R(10, () => `<g data-a="rc"><rect data-a="rcb" x="-17" y="-6" width="34" height="12" rx="6" class="f-live"/></g>`)}
    <g data-k="wb"><g data-e="wbi">
      <rect x="-100" y="-118" width="210" height="250" rx="14" class="sh"/><rect x="-105" y="-125" width="210" height="250" rx="14" class="cd"/>
      <path d="M-105 -93v-18a14 14 0 0114-14h182a14 14 0 0114 14v18z" class="f-graph"/>${K.icon('sheet', -84, -109, 20, 'ic')}<rect x="-66" y="-112" width="74" height="6" rx="3" class="bar2"/>
      <circle cx="84" cy="-109" r="4" class="f-card" style="opacity:.6"/><circle cx="70" cy="-109" r="4" class="f-card" style="opacity:.6"/>
      <rect x="-105" y="-93" width="210" height="20" class="f-tint"/>
      ${R(7, i => `<rect data-a="wrh" x="-104" y="${-73 + i * 24}" width="208" height="24" class="f-live"/><g data-a="wr"><path d="M-105 ${-49 + i * 24}H105" class="lg" style="stroke-width:1"/>
        <rect x="-96" y="${-64 + i * 24}" width="12" height="5" rx="2.500" class="bar2"/><rect x="-66" y="${-64 + i * 24}" width="${[40, 30, 44, 36, 42, 28, 38][i]}" height="5" rx="2.500" class="bar2"/>
        <rect x="-6" y="${-64 + i * 24}" width="${[34, 42, 26, 40, 30, 38, 32][i]}" height="5" rx="2.500" class="f-line"/><circle cx="76" cy="${-61 + i * 24}" r="5" class="${[1, 3, 4, 6].includes(i) ? 'f-live' : 'f-line'}"/></g>`)}
      <path d="M-76 -93V95M-16 -93V95M50 -93V95M-105 95H105" class="lg" style="stroke-width:1"/>
      <rect x="-95" y="102" width="54" height="15" rx="5" class="f-agent2"/><rect x="-35" y="102" width="40" height="15" rx="5" class="f-tint"/>
      <rect data-e="scan" x="-105" y="0" width="210" height="4" rx="2" class="f-live"/>
    </g></g>
    ${R(6, () => `<g data-k="fr">${fcard()}</g>`)}
  </g>

  <!-- caption band (fixed) -->
  <rect width="1200" height="108" class="f-card"/><path d="M0 108H1200" class="lg" style="stroke-width:1"/>
  ${[['A workbook of alerts goes in', 'Rows go to the database, frames to the vault'], ['One template writes every report', 'About 30 exam bodies, no per-client code'],
     ['The live report draws itself', 'Bars and donut fill from the same rows'], ['Camera health raises tickets', 'A dead camera opens CV-0001, a fix closes it'],
     ['Excel = database = live report', '11 exams matched, 0 mismatches'], ['Deploys test on a clean copy', 'Commit, test, build, health check, live'],
     ['A failed health check rolls back', 'The failed build never goes live'], ['The next run passes and goes live', 'Every step ticks green'],
     ['Alert workbooks in, evidence and reports out', 'About 30 exam bodies · 11 exams, 0 mismatches · FastAPI · Docker · AWS']]
    .map(c => `<g data-a="cap"><text x="48" y="52" class="xl">${c[0]}</text><text x="48" y="87" class="l t2">${c[1]}</text></g>`).join('')}
  ${['Ingest', 'Outputs', 'Deploy'].map((n, i) => `<text data-a="stp" x="${[838, 946, 1074][i]}" y="58" class="l t3">${n}</text><rect x="${[838, 946, 1074][i]}" y="70" width="${[64, 84, 72][i]}" height="4" rx="2" class="f-line"/><rect data-a="stb" x="${[838, 946, 1074][i]}" y="70" width="0" height="4" rx="2" class="f-agent"/>`).join('')}`;
  })(),

  init(E, K) {
    const k = E.k = {};
    E.svg.querySelectorAll('[data-k]').forEach(n => (k[n.dataset.k] || (k[n.dataset.k] = [])).push(n));
    k.lb.forEach(n => { n._p = n.dataset.p.split(',').map(Number); n._m = +n.dataset.m; });
  },

  frame(t, now, E, K) {
    const { seg, win, ease, io, lerp, clamp } = K, k = E.k, A = E.A, PI = Math.PI;
    const cls = (e, c) => K.setA(e, 'class', c), op = (e, v) => K.setS(e, 'opacity', Math.round(v * 100) / 100);
    const inout = (a, b, c, d) => Math.min(seg(t, a, b), 1 - seg(t, c, d));

    /* ---------- camera ---------- */
    const [cx, cy, cz] = K.camK(t, [470, 420, 1], [
      [1.8, 3.4, 640, 425, 1.22], [4.6, 5.9, 770, 440, 1.15, .04],
      [10.1, 11.4, 1480, 250, 1.38, .1], [14.0, 15.1, 1850, 250, 1.38, .05], [17.2, 18.3, 1480, 645, 1.38, .05], [21.2, 22.3, 1850, 645, 1.38, .05],
      [25.2, 26.7, 1000, 800, 1, .08], [26.9, 29.0, 1480, 800, 1], [29.4, 30.6, 1020, 800, 1], [31.0, 33.5, 1500, 800, 1],
      [33.9, 35.9, 1228, 595, .62]]);
    K.cam(k.world[0], cx, cy, cz, 600, 434);
    k.lb.forEach(n => K.put(n, n._p[0], n._p[1], clamp(1.05 / cz, .7, n._m)));

    /* ---------- captions and chapter steps ---------- */
    const CT = [0, 10.1, 14.1, 17.3, 21.3, 25.3, 29.1, 30.8, 33.9, 99];
    A.cap.forEach((e, i) => K.rise(e, i == 0 ? 1 - seg(t, CT[1] - .3, CT[1]) : win(t, CT[i] + .1, CT[i + 1], .4, .3), 12));
    const ch = t < 10.1 ? 0 : t < 25.3 ? 1 : 2, SB = [[0, 10.1, 64], [10.1, 25.3, 84], [25.3, 33.9, 72]];
    A.stp.forEach((e, i) => cls(e, i == ch ? 'l' : i < ch ? 'l t2' : 'l t3'));
    A.stb.forEach((e, i) => K.setA(e, 'width', Math.round(SB[i][2] * seg(t, SB[i][0], SB[i][1]) * 10) / 10));

    /* ---------- chapter 1: workbook into the portal ---------- */
    K.pop(E.wbi, seg(t, .05, .45)); K.pop(E.br, seg(t, .2, .65));
    K.stag(A.wr, t, .35, .08, .4, (e, kk) => K.show(e, kk));
    K.stag(A.nv, t, .9, .1, .4, (e, kk) => K.pop(e, kk)); K.stag(A.sc, t, 1.1, .15, .5, (e, kk) => K.rise(e, kk, 14));
    K.type(E.url, 'portal / upload', seg(t, 1.0, 1.9));
    K.rise(E.wbl, inout(.7, 1.2, 1.9, 2.2), 12);
    const hk = seg(t, 2.0, 3.3), hp = K.hop([150, 425], [569, 444], hk, 110);
    K.put(k.wb[0], hp[0], hp[1] + (hk <= 0 ? Math.sin(now * 1.8) * 4 : 0), lerp(1, .8, io(hk)), Math.sin(PI * hk) * -8);
    K.show(E.dzh, 1 - seg(t, 2.6, 3.0)); K.put(E.dzh, 0, hk < 1 ? Math.sin(now * 3) * 3 : 0);
    K.show(E.dz, 1 - seg(t, 3.2, 3.4)); K.show(E.dz2, seg(t, 3.2, 3.5));
    K.setA(E.nav, 'y', Math.round(-152 + 52 * io(seg(t, 5.6, 6.0))));
    K.show(E.upt, seg(t, 3.2, 3.5)); K.setA(E.upf, 'width', Math.round(158 * io(seg(t, 3.4, 4.6))));
    cls(E.upf, t >= 4.6 ? 'f-done' : 'f-agent');
    K.setA(E.load, 'width', Math.round(540 * ease(seg(t, 3.3, 4.6)))); op(E.load, win(t, 3.3, 5.0, .1, .3));
    K.setA(E.scan, 'y', Math.round(-93 + 186 * K.tri(seg(t, 3.4, 4.8) * 1.5))); op(E.scan, win(t, 3.4, 4.8, .15, .2));
    /* wires, database, vault */
    K.draw(E.wdb, seg(t, 4.8, 5.4)); K.draw(E.wv, seg(t, 5.0, 5.6));
    K.pop(E.db, seg(t, 5.0, 5.45)); K.pop(E.vt, seg(t, 5.25, 5.7)); K.rise(E.dbl2, seg(t, 5.3, 5.8), 10); K.rise(E.vtl, seg(t, 5.55, 6.05), 10);
    /* rows stream to the database: gold on the wire, mint on arrival */
    const RS = i => 5.8 + i * .33;
    A.rc.forEach((e, i) => { const kk = seg(t, RS(i), RS(i) + .8), o = win(t, RS(i), RS(i) + .86, .1, .08);
      if (o > 0) { const p = K.at(E.wdb, kk); K.put(e, p.x, p.y); } op(e, o);   /* only sample the wire while the row is on it */ cls(A.rcb[i], kk > .78 ? 'f-done' : 'f-live'); });
    A.wrh.forEach((e, r) => { let v = 0; for (let i = r; i < 10; i += 7) v = Math.max(v, win(t, RS(i) - .3, RS(i) + .15, .12, .2)); op(e, v * .32); });
    A.dbl.forEach((e, j) => K.show(e, seg(t, RS([2, 5, 9][j]) + .7, RS([2, 5, 9][j]) + 1.0) * .8));
    A.led.forEach((e, j) => op(e, Math.sin(now * 5 + j * 2.1) > 0 ? 1 : .25));
    /* evidence frames fly from the sheet into the vault */
    const FS = j => 5.9 + j * .55; let dial = Math.sin(now * .9) * 6;
    k.fr.forEach((e, j) => { const kk = seg(t, FS(j), FS(j) + .95), p = K.hop([610, 470 - j * 6], [1090, 566], kk, 150 - j % 2 * 40);
      K.put(e, p[0], p[1], .45 + .75 * Math.sin(PI * Math.min(kk * 1.1, 1)) , (1 - kk) * (j % 2 ? 14 : -14)); op(e, win(t, FS(j), FS(j) + .95, .12, .1));
      dial += 60 * io(seg(t, FS(j) + .8, FS(j) + 1.2)); cls(A.vp[j], t >= FS(j) + .9 ? 'f-card' : 'f-agent2'); });
    K.put(k.dial[0], 0, 8, 1, dial);
    A.sf.forEach((e, i) => { const kk = [seg(t, 5.8, 9.5), seg(t, 5.9, 9.6), seg(t, 9.3, 9.9)][i]; K.setA(e, 'width', Math.round(156 * kk)); cls(e, kk >= 1 ? 'f-done' : 'f-agent'); });
    A.stk.forEach((e, i) => K.pop(e, seg(t, [9.5, 9.6, 9.9][i], [9.5, 9.6, 9.9][i] + .4)));
    K.pop(E.dbt, seg(t, 9.6, 10.0)); K.burst(E.dbb, seg(t, 9.6, 10.4), 60, 110); K.pop(E.vtt, seg(t, 9.75, 10.15)); K.burst(E.vtb, seg(t, 9.75, 10.55), 70, 120);

    /* ---------- chapter 2: outputs build themselves ---------- */
    K.draw(E.wa, seg(t, 10.2, 10.9)); K.draw(E.wc, seg(t, 10.3, 11.0)); K.draw(E.wab, seg(t, 13.8, 14.2)); K.draw(E.wcd, seg(t, 20.9, 21.3));
    ['A', 'B', 'C', 'D'].forEach((n, i) => { K.pop(E['p' + n], seg(t, 10.2 + i * .15, 10.7 + i * .15));
      const g0 = [11.0, 14.4, 17.3, 21.5][i]; K.show(E['g' + n], 1 - seg(t, g0, g0 + .35));
      const d0 = [13.6, 17.0, 21.0, 24.6][i]; K.pop(A.pbd[i], seg(t, d0, d0 + .45));
      K.burst(A.pbb[i], Math.max(seg(t, d0, d0 + .8) % 1, seg(t, 35.0 + i * .22, 35.8 + i * .22) % 1), 16, 44); });
    [E.wdb, E.wv, E.wa, E.wc].forEach((w, i) => { const e = A.wd[i], o = seg(t, i < 2 ? 10 : 11, i < 2 ? 10.4 : 11.4); if (o > 0) { const p = K.at(w, (now * .45 + i * .37) % 1); K.put(e, p.x, p.y); } op(e, o); });

    /* A: PDF report assembling, one template feeding 30 bodies */
    K.pop(E.pg, seg(t, 11.0, 11.45)); K.slide(E.pgh, seg(t, 11.3, 11.8), -30, 0); K.stag(A.pgt, t, 11.5, .15, .4, (e, kk) => K.slide(e, kk, -20, 0));
    K.draw(E.pgx, seg(t, 11.7, 12.1));
    A.pgc.forEach((e, i) => { const h = [30, 46, 22, 38][i] * ease(seg(t, 11.9 + i * .12, 12.5 + i * .12)); K.setA(e, 'height', Math.round(h * 10) / 10); K.setA(e, 'y', Math.round((30 - h) * 10) / 10); });
    k.th.forEach((e, j) => { const kk = seg(t, 12.1 + j * .28, 13.0 + j * .28), p = K.hop([-330, 250], [-78 + j * 34, 6], kk, 110);
      K.put(e, p[0], p[1], lerp(1.2, .62, io(kk)), (1 - kk) * -16); op(e, seg(t, 12.1 + j * .28, 12.3 + j * .28)); });
    K.stag(A.pgr, t, 12.6, .14, .4, (e, kk) => K.rise(e, kk, 10));
    K.show(E.pgb, seg(t, 12.9, 13.1)); k.pgk.forEach((e, j) => { const v = K.back(seg(t, 12.9 + j * .15, 13.5 + j * .15)); K.put(e, v * (9 - j * 4), v * (-3 + j), 1, v * (8 - j * 4)); });
    K.pop(E.pdf, seg(t, 13.3, 13.75)); K.rise(E.tpl, seg(t, 11.3, 11.8), 10);
    const litK = seg(t, 11.9, 13.5), litN = Math.round(lerp(0, 30, io(litK)));
    A.mp.forEach((e, i) => { K.pop(e, seg(t, 11.35 + i * .015, 11.7 + i * .015)); cls(e, i < litN ? 'f-agent2' : 'f-line'); });
    K.rise(E.n30, seg(t, 11.7, 12.1), 10); K.rise(E.n30a, seg(t, 11.65, 12.05), 10); K.rise(E.n30l, seg(t, 11.8, 12.2), 10); K.text(E.n30, String(litN));

    /* B: live report, bars growing and donut sweeping */
    K.pop(E.lv, seg(t, 14.5, 14.95)); op(E.lvd, .45 + .55 * K.tri(now * .9)); K.draw(E.bax, seg(t, 14.5, 15.0));
    const BH = [58, 92, 44, 118, 76, 104], bh = i => BH[i] * ease(seg(t, 14.8 + i * .17, 15.6 + i * .17)) + Math.sin(now * 1.6 + i * 1.3) * 5 * seg(t, 16.4, 17);
    A.bb.forEach((e, i) => { const h = Math.max(0, bh(i)); K.setA(e, 'height', Math.round(h * 10) / 10); K.setA(e, 'y', Math.round((68 - h) * 10) / 10); });
    const bi = Math.floor(now * 1.1) % 6, bj = (bi + 1) % 6, bp = K.hop([-142.5 + bi * 23, 56 - bh(bi)], [-142.5 + bj * 23, 56 - bh(bj)], seg((now * 1.1) % 1, .35, 1), 16);
    K.put(E.bdot, bp[0], bp[1]); op(E.bdot, seg(t, 16.5, 16.9));
    K.show(E.dnw, seg(t, 15.0, 15.4)); K.draw(E.dn1, .62 * io(seg(t, 15.2, 16.3))); K.draw(E.dn2, .24 * io(seg(t, 16.2, 16.8))); K.pop(E.dni, seg(t, 15.5, 15.95));
    K.stag(A.lgd, t, 16.3, .18, .4, (e, kk) => K.slide(e, kk, -14, 0));
    K.draw(E.sp, seg(t, 15.9, 17.0)); K.pop(E.spd, seg(t, 16.95, 17.3)); K.burst(E.spr, t > 17 ? (now * .7) % 1 : 0, 5, 20);

    /* C: camera wall, one tile fails, ticket CV-0001 opens and closes */
    const fixed = t >= 20.9;
    K.stag(A.ct, t, 17.5, .07, .4, (e, kk) => K.pop(e, kk)); K.stag(A.hp, t, 17.9, .05, .3, (e, kk) => K.pop(e, kk));
    A.cdot.forEach((e, i) => { const bad = i == 6 && t >= 18.9; cls(e, bad ? (fixed ? 'f-done' : 'f-live') : 'f-agent2'); op(e, bad ? 1 : Math.sin(now * 3.2 + i * 1.9) > -.4 ? 1 : .3); });
    A.hp.forEach((e, i) => cls(e, t >= 20.95 + i * .04 ? 'f-done' : i == 6 && t >= 18.9 ? 'f-live' : 'f-agent2'));
    K.pop(E.bad, inout(18.9, 19.25, 20.9, 21.2)); K.put(k.badw[0], -20 + K.vib(seg(t, 18.9, 19.8), 6), -19);
    K.burst(E.cb, seg(t, 18.9, 19.7), 20, 70); K.burst(E.cb2, seg(t, 20.9, 21.7), 20, 70);
    K.draw(E.hb, seg(t, 18.0, 18.9)); if (t > 18.7) { const hq = K.at(E.hb, (now * .3) % 1); K.put(E.hbd, hq.x, hq.y); } op(E.hbd, seg(t, 18.7, 18.95)); cls(E.hbd, t >= 18.9 && !fixed ? 'f-live' : 'f-agent');
    const tkk = seg(t, 19.5, 20.2), tp = K.hop([-20, -19], [128, -42], tkk, 46);
    K.pop(E.tk, seg(t, 19.3, 19.7)); K.put(k.tkw[0], tp[0], tp[1], lerp(.55, 1, io(tkk)), Math.sin(PI * tkk) * 8);
    cls(E.tkb, fixed ? 'f-done' : 'f-live'); K.text(E.tks, fixed ? 'closed' : 'open');
    K.pop(E.fxw, inout(20.0, 20.3, 20.85, 21.0)); K.draw(E.fx, seg(t, 20.15, 20.85)); K.put(k.fgear[0], 128, 62, 1, t * 220 % 360); K.pop(E.fxt, seg(t, 20.9, 21.3));

    /* D: three-way match, 11 ticks, 0 mismatches */
    const mOK = t >= 24.5, mN = clamp(Math.floor((t - 22.45) / .17) + 1, 0, 11);
    K.stag(A.mt, t, 21.7, .16, .45, (e, kk) => K.pop(e, kk)); K.stag(A.eqw, t, 22.0, .16, .4, (e, kk) => K.pop(e, kk)); A.eq.forEach(e => cls(e, mOK ? 'ld' : 'lg'));
    K.setA(E.msc, 'cx', -150 + Math.min(mN, 10) * 30); op(E.msc, mN < 11 ? seg(t, 22.2, 22.4) * (.5 + .5 * K.tri(t * 3)) : 0);
    K.stag(A.ms, t, 21.9, .04, .3, (e, kk, i) => K.show(e, i < mN ? 0 : kk)); K.stag(A.mk, t, 22.4, .17, .4, (e, kk) => K.pop(e, kk));
    K.rise(E.m11, seg(t, 22.2, 22.6), 10); K.text(E.n11, String(mN));
    K.pop(E.m0, seg(t, 24.5, 24.95)); K.burst(E.m0b, seg(t, 24.5, 25.3), 20, 60);

    /* ---------- chapter 3: deploy lane ---------- */
    const SX = [560, 920, 1280, 1640, 2000], PY = 876;
    K.show(E.trk0, seg(t, 25.5, 26.0)); K.setS(E.trk0, 'strokeDashoffset', -Math.round((now * 16 % 9) * 10) / 10);
    K.stag(A.st, t, 25.8, .15, .45, (e, kk) => K.pop(e, kk)); K.stag(A.stl, t, 25.9, .15, .5, (e, kk) => K.rise(e, kk, 10));
    /* run 1: three legs, fails health, rides the rollback arc home. run 2: four legs to live */
    const L1 = [26.9, 27.7, 28.5], L2 = [31.2, 31.8, 32.4, 33.0], run2 = t >= 30.85, kr = seg(t, 29.7, 30.6);
    let px = SX[0], py = PY, rot = 0;
    (run2 ? L2 : L1).forEach((s, i) => { const kk = seg(t, s, s + .5); if (kk > 0) { const p = K.hop([SX[i], PY], [SX[i + 1], PY], kk, 26); px = p[0]; py = p[1]; rot = Math.sin(PI * kk) * 10; } });
    if (!run2 && kr > 0) { const p = K.at(E.rb, io(kr)); px = p.x; py = p.y - 4; rot = -Math.sin(PI * kr) * 18; }
    if (!run2) px += K.vib(seg(t, 29.2, 29.8), 6);
    K.put(k.pk[0], px, py + (t > 33.6 ? Math.sin(now * 2) * 2 : 0), 1, rot);
    K.pop(E.pki, run2 ? seg(t, 30.9, 31.2) : inout(26.5, 26.85, 30.45, 30.7)); cls(E.pkb, t >= 33.5 ? 'f-done' : 'f-live');
    K.draw(E.trk, seg(t, 26.0, 26.2) > 0 ? clamp((px - 560) / 1440, 0, 1) : 0); cls(E.trk, t >= 33.5 ? 'ld' : 'ln');
    const T1 = [26.7, 27.45, 28.25, 99, 99], T2 = [31.0, 31.75, 32.35, 32.95, 33.5], failed = t >= 29.2 && t < 30.75;
    A.stt.forEach((e, i) => { const k1 = Math.max(inout(T1[i], T1[i] + .3, 30.5, 30.75), seg(t, T2[i], T2[i] + .3)); K.pop(e, k1);
      cls(A.str[i], k1 > .5 ? 'ld' : i == 3 && (failed || win(t, 29.0, 29.2, .01, .01) || win(t, 32.85, 32.95, .01, .01)) ? 'la' : 'lg dash'); });
    K.put(k.gear[0], 0, 0, 1, now * 14 + 180 * (io(seg(t, 28.2, 28.6)) + io(seg(t, 32.1, 32.5))));
    K.put(E.cld, 0, t > 33.5 ? Math.sin(now * 1.7) * 2.5 : 0);
    K.pop(E.hx, inout(29.2, 29.5, 30.5, 30.75)); K.burst(E.hxb, seg(t, 29.2, 30.0), 40, 84);
    K.draw(E.rb, seg(t, 29.4, 30.0)); K.show(E.rbh, seg(t, 29.95, 30.1)); const old = t >= 31.0; /* once the next run starts the rollback is history: grey and dashed, not coral */
    cls(E.rb, old ? 'lg' : 'la'); K.setS(E.rb, 'strokeDasharray', old ? '4 6' : String(E.rb._L)); cls(E.rbh, old ? 'lg' : 'la'); cls(E.rbr, old ? 'pl' : 'pl a'); cls(E.rbt, old ? 'l mid t2' : 'l mid tw');
    /* small working details under each station */
    const roll = seg(t, 30.5, 30.75);
    K.stag(A.sd, t, 26.0, .12, .45, (e, kk) => K.pop(e, kk));
    K.pop(E.cm1, seg(t, 26.5, 26.85)); cls(E.cm1, t >= 30.5 ? 'f-grey' : 'f-live'); K.pop(E.cm2, seg(t, 30.9, 31.2)); cls(E.cm2, t >= 33.5 ? 'f-done' : 'f-live');
    A.tsd.forEach((e, i) => K.pop(e, run2 ? seg(t, 31.6 + i * .05, 31.85 + i * .05) : Math.min(seg(t, 27.3 + i * .06, 27.55 + i * .06), 1 - roll)));
    A.bl.forEach((e, i) => cls(e, (run2 ? t >= 32.25 + i * .06 : t >= 28.15 + i * .07 && t < 30.6) ? (t >= 33.5 ? 'f-done' : 'f-agent') : 'f-line'));
    const ek = run2 ? seg(t, 32.75, 33.0) : Math.min(seg(t, 28.95, 29.2), 1 - roll);
    K.draw(E.ecg, ek); cls(E.ecg, run2 && t >= 32.95 ? 'ld' : 'la'); K.show(E.ecp, 1 - ek * 4);
    if (t > 33.1) { const ep = K.at(E.ecg, (now * .6) % 1); K.put(E.ecd, ep.x, ep.y); } op(E.ecd, seg(t, 33.1, 33.4));
    A.lvs.forEach((e, i) => cls(e, t >= 33.55 + i * .1 ? 'f-done' : 'f-line'));
    K.burst(E.lvr, t > 34.3 ? (now * .45) % 1 : 0, 40, 64);
    K.pop(E.rbp, seg(t, 30.0, 30.45)); K.burst(E.lvb, seg(t, 33.5, 34.3), 40, 96);
  }
});
