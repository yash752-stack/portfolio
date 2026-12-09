/* EXAMPLE SCENE. Shows the contract and the house moves; not shown on the site.
   A job ticket leaves a desk, hops to a checker, gets a green tick, and is filed. */
PF.scene({
  id: '_example', label: 'A ticket is checked and filed', dur: 14,
  svg: (() => {
    const K = PF.K;
    return `
  <rect width="1200" height="760" class="f-card"/>
  <g data-e="world">
    <!-- room 1: desk -->
    <g transform="translate(250 400)">
      <g data-e="desk">
        <rect x="-116" y="-66" width="240" height="150" rx="18" class="sh"/>
        <rect x="-120" y="-72" width="240" height="150" rx="18" class="cd"/>
        ${K.icon('doc', -80, -34, 30)}
        <text x="-54" y="-28" class="l">Inbox</text>
        ${K.bars(-96, 6, [150, 190, 120])}
      </g>
    </g>
    <!-- connector drawn before anything travels on it -->
    <path data-e="wire" class="l2 dot" d="M380 400 C 520 300, 640 300, 780 400"/>
    <!-- room 2: checker -->
    <g transform="translate(900 400)">
      <g data-e="chk">
        <circle r="92" cx="4" cy="6" class="sh"/>
        <circle r="92" class="cd"/>
        <circle data-e="ring" r="74" class="lg dash"/>
        ${K.icon('shield', 0, -6, 64)}
      </g>
      <circle data-e="burst" r="6" class="ld" />
      <g transform="translate(0 132)"><g data-e="lab">${K.pill('Checked', 0, 0, 'pl d')}</g></g>
    </g>
    <!-- the hero object -->
    <g data-e="tk">
      <rect x="-37" y="-21" width="80" height="50" rx="10" class="sh"/>
      <rect data-e="tkb" x="-40" y="-25" width="80" height="50" rx="10" class="f-live"/>
      <rect x="-26" y="-11" width="34" height="5" rx="2.5" class="barw"/><rect x="-26" y="1" width="52" height="5" rx="2.5" class="barw"/>
      <g data-e="tick"><circle cx="28" cy="-25" r="13" class="f-done"/><path d="M22 -25l4 4 8-8" class="lw"/></g>
    </g>
  </g>
  <text x="60" y="78" class="xl">Nothing is filed until it is checked</text>
  <text data-e="cnt" x="60" y="118" class="l tg">0 checked</text>`;
  })(),
  init(E, K) { },
  frame(t, now, E, K) {
    const { seg } = K;
    /* camera: start wide, push in on the checker, pull back */
    const [cx, cy, cz] = K.camK(t, [600, 380, 1], [[4.2, 6.2, 800, 390, 1.22, .04], [10.5, 12.5, 600, 380, 1]]);
    K.cam(E.world, cx, cy, cz);
    K.pop(E.desk, seg(t, .3, .8)); K.pop(E.chk, seg(t, 1.0, 1.5));
    K.draw(E.wire, seg(t, 1.6, 2.8));
    /* ticket: appears on the desk, hops along the arc, lands in the checker */
    const k = seg(t, 3.4, 5.6), p = K.hop([250, 330], [900, 400], k, 150);
    K.put(E.tk, p[0], p[1] + Math.sin(now * 2.2) * (k >= 1 ? 2 : 0), 1 - .25 * K.io(k), Math.sin(Math.PI * k) * -8);
    K.setS(E.tk, 'opacity', K.seg(t, 2.8, 3.2));
    /* checker works: ring spins on the wall clock, then resolves */
    K.setA(E.ring, 'transform', `rotate(${(now * 40) % 360})`);
    const ok = seg(t, 7.4, 7.9);
    E.tkb.setAttribute('class', ok > 0 ? 'f-done' : 'f-live');
    K.pop(E.tick, ok); K.burst(E.burst, seg(t, 7.4, 8.4), 80, 150);
    K.rise(E.lab, seg(t, 7.8, 8.4), 14);
    K.count(E.cnt, 0, 1, seg(t, 7.4, 7.6), v => Math.round(v) + ' checked');
  }
});
