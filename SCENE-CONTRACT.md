# Scene contract and house style

This portfolio shows each project as a small animated film drawn in code. The motion philosophy
comes from the owner's own animated product decks, which they consider the standard to match.
The colours and fonts here are this site's own; do not import any other project's palette.

Read `src/kit.js` (the engine, ~150 lines), `src/scene.css` (the classes) and
`src/scenes/_example.js` (a minimal scene showing the mechanics only; real scenes are far richer).

## 1. The contract (SVG scenes)

One file per scene: `src/scenes/<id>.js`, a classic script (no imports, no modules):

```js
PF.scene({
  id: '<id>', label: 'one sentence for screen readers', dur: 34,   // seconds, 26 to 40
  svg: `...inner SVG markup, viewBox is 0 0 1200 760...`,
  init(E, K) { /* optional one-time setup; E = elements by data-e name, E.A = arrays by data-a */ },
  frame(t, now, E, K) { /* paint the scene at time t */ }
});
```

- `t` is timeline seconds, 0 to `dur`, then it holds at `dur`. `frame` must be a **pure function of
  t**: calling it for any t in any order gives the right picture (the harness seeks). Never
  accumulate state across frames. Never use setTimeout, CSS animations, CSS transitions or SMIL.
- `now` is a wall clock that never stops. Use it only for small ambient loops (pulse, blink,
  waveform, slow spin, a dot circling a wire) so the scene stays alive after the timeline ends.
- Mark animated nodes with `data-e="name"` (unique in the scene) or `data-a="group"` (lists).
  Never use `id=` for lookups. If you need gradients or clip paths, prefix ids with the scene id
  (`id="<id>-clip1"`), because every scene lives on the same page.
- `K.pop / K.rise / K.slide / K.show` write CSS `transform`/`opacity`. An element animated with them
  must not also have a `transform=""` attribute. Position with a parent `<g transform>` and
  animate the child. `K.put` and `K.cam` write the transform attribute; use those on plain groups.
- Wrap everything that moves with the camera in one world group and drive it with `K.camK` +
  `K.cam` (centre defaults to 600,380). Captions that should stay put live outside the world group.
- Write to the DOM through the kit helpers or `K.setA / K.setS` (they skip unchanged values).
- No `filter`, no blur, no drop-shadow, no `backdrop-filter`. A shadow is an offset copy of the
  shape with class `sh`. No external images, no network requests, no fonts other than the two loaded.

Test with the harness (frames are frozen at t, so screenshots are exact):

```
node tools/shot.mjs scene <id> 1 4 8 12 16 20 26 33     # writes shots/<id>-t<t>.png
```
Then open each PNG with the Read tool and look at it. A line starting `JSERR:` in the tool's
output is a script error you must fix. Take screenshots one command at a time, never in parallel,
and keep it to what you need (the laptop is shared with other work).

## 2. House style: how the motion works

**Dark card rules** (PALETTE.md; the stage is coal, variable names are historical):
- Text on coal / slate / ink (`.cd`, `.f-tint`, `.f-card`, `.f-night`, `.f-graph`): default text, `.t2`, `.t3`, or `.tp` (pearl). `.ta` / `.td` for gold / mint words.
- Text on a light fill (`.f-agent` pearl-steel, `.f-live` gold, `.f-done` mint, `.f-ink` pearl, `.f-agent2` steel): `.tw` (now ink #08090D; `.tk` is the same). Never #fff.
- Pills: `.pl` is slate with seam; `.pl.n/.a/.d/.k` are filled, and `.pt.n/.a/.d/.k` text is ink automatically.
- Strokes on a light fill (tick in a mint dot, icon on a gold tile): `.lw` / `.icw` (now ink). On the coal card use `.li` (pearl), `.ln` (pearl-steel), `.l2` / `.ics` (steel), `.lg` (graphite-grey), `.la` gold, `.ld` mint.
- Cards, paper, screens: `.cd` / `.tl` are slate + seam; `.f-paper` is the same for any shape. `.sh` is a near-black offset shadow (#000 at 42%).
- People: skin stays `K.C.skin/skin2`; hair uses `.f-hair` (graphite with a pearl-steel edge). Dark objects (phone bodies) use `.f-night` / `.f-graph` with a `.lg` or seam edge so they read on coal.
- Gold = the one thing being worked on now; mint = verified, at the end of a beat. Everything else is neutral.
- Never hard-code #fff, #3D3BD9, #8E8CF0, #CED3E4 or any other old hex; use `K.C.*` or the classes.
- `.barw` (skeleton bars on a light fill) is ink at 35%. `.bar` / `.bar2` (seam / grey) are for bars on slate.

1. **One stage, one hero object.** Each scene follows one concrete thing (a flagged video frame, a
   phone call, a ticket, a memory card) from start to finish. It travels by arcing hops
   (`K.hop`), never by cuts or teleports.
2. **Three chapters.** Lay the world out as three "rooms" side by side (the world can be much wider
   than 1200). The camera pushes in on the active room and pans to the next with a slight pull-back
   mid-move (the `bump` in `K.camK`). End on a wide, settled final picture that still reads as a
   summary of the whole scene, because that frame is what a visitor sees after the film ends and
   what a reduced-motion visitor sees instead of the film.
3. **Draw real objects, not abstractions.** CCTV cameras, desks, phones, headsets, servers, sheets,
   tickets, a memory card, a house. Simple, flat, geometric, rounded, duotone. People are simple
   figures (head, shoulders, hair). Fake body text with skeleton bars (`K.bars`); real words only
   in short labels of 1 to 4 words.
4. **Colour has fixed meanings.** Indigo `--agent` and white carry the structure. Coral `--live`
   means "this one, moving or being worked on right now". Green `--done` only ever means verified
   or finished, and appears at the end of a beat. Grey or dashed means "not yet". Ink for text.
   Nothing else. No gradients as decoration.
5. **Everything is a window of t.** `K.seg(t, a, b)` with `ease`, `io`, `back` or `spr`. Pops take
   about 0.45 s, rises and slides about 0.7 s, staggers 0.2 to 0.3 s, draw-ons 0.4 to 1.4 s.
   A line is drawn on before anything travels along it.
6. **Many things move, but with one focus.** At any moment one main action is happening and
   several small things are alive around it: counters ticking, dots travelling along wires and
   turning from coral to green at the far end, ticks landing in slots, a stamp popping with `back`,
   rings bursting, waveform bars, typing dots, a camera's recording light blinking, a progress ring.
   Dense and busy is wanted. Chaotic is not: the eye should always know where to look.
7. **The world never freezes.** After the timeline ends, ambient loops on `now` keep running,
   low-amplitude and continuous.
8. **No dead air.** Something meaningful starts at least every 1.5 s. The first object is on
   screen within 0.5 s. Nothing important happens in the last second.
9. **Round geometry, thin strokes.** 1.5 to 2.2 px strokes, round caps, generous corner radii,
   pill labels, line icons on a 24 grid (`K.icon`, `K.tile`).
10. **Readable on a phone.** The stage is shown about 1000 px wide on a laptop and about 350 px
    wide on a phone. Any text meant to be read is at least 22 px in scene units (use classes `l`,
    `xl`, `num`, or set font-size); key numbers 40 px or more. Prefer 6 strong labels to 20 tiny
    ones. Keep all readable text at least 40 px inside the stage edges at the moment it is shown,
    and never under the bottom-right 60x60 corner (a replay button sits there).

## 3. Content rules (these are hard rules)

- Use only the facts and figures given in your brief. Do not invent numbers, percentages, client
  names, testimonials or dates. Counters may only count up to a figure from the brief.
- No real organisation names, no exam-body names, no emblems or logos, no employer name, no real
  people's names or faces. Say "an exam body", "the helpline", "a candidate".
- Third-party tech names from the brief's stack (YOLO, Whisper, FastAPI, Gemini) are fine as labels.
- Plain words, sentence case, no slogans.

## 4. three.js pieces

Same philosophy, different contract. See the header of `src/gl.js`. One file `src/gl/<id>.js`:

```js
PF.gl({ id: '<id>', dur: 30, init(ctx) { const { THREE, K, renderer, host, canvas, mobile } = ctx;
  /* build scene + camera */ return { frame(t, now) { /* update, then renderer.render(scene, camera) */ }, resize(w, h) { /* camera.aspect etc. */ } }; } });
```
Only `vendor/three.min.js` (r160, global `THREE`) is available: no addons, no post-processing, no
loaders, no textures from files. `frame` must be a pure function of `t` and `now` like the SVG
scenes. Test with:
```
node tools/shot.mjs page "gl.html?gl=<id>&t=8" 1440x900 <id>-t8
node tools/shot.mjs page "gl.html?gl=<id>&t=8" 390x844 <id>-m-t8
```
