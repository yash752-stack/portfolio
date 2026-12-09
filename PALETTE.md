# Palette: "Ink, pearl, gold, mint"  (chosen 10 Dec 2026; replaces the indigo/violet/coral set everywhere)

Why: the old set put violet objects on an indigo floor under violet light, so nothing separated and coral fought it.
The new set is a near-black cool ground, neutral graphite-to-pearl structure, and exactly two lights with fixed meaning.
A warm light on a cool neutral ground is the most restful strong contrast there is; neutrals carry the detail.

| Role | Name | Hex | Use |
|---|---|---|---|
| Ground | ink | #08090D | page, 3D background, fog |
| Surface | coal | #11131A | panels, film cards, platform bodies |
| Surface 2 | slate | #1A1D27 | raised parts, tints, dark object bodies |
| Hairline | seam | #2A2F3D | hairlines, grid, inactive strokes |
| Structure dark | graphite | #3A4152 | mid-tone object faces |
| Structure mid | steel | #8A93A6 | secondary strokes, secondary text, idle edge lines |
| Muted text | fog | #707A8E | captions |
| Structure light | pearl | #E8ECF4 | primary text, primary strokes, lit faces |
| LIVE | gold | #6FC3FF | the thing flowing / being worked on / in focus / the call to action. Highlight #C9E8FF, deep #2F7FBF |
| DONE | mint | #E8ECF4 | verified, finished, visited. Only ever at the end of a beat |
| Skin (films only) | | #E3B38F / #CF9B78 | people in the SVG films |

Rules
- No other hue anywhere: no indigo, violet, blue, coral, red. Darker or lighter steps of the neutrals are fine if they stay on the same cool-grey axis.
- Gold and mint are lights, not paint: small areas, edges, dots, beams, one key part. An object is mostly neutral.
- Text on gold or mint or pearl fills is ink (#08090D), never white. Text on ink/coal/slate is pearl.
- Old name -> new value, for code that keeps the old constant names:
  night #0F1030 -> #08090D | card #FFFFFF -> #11131A | ground #EEF0F6 -> #08090D | tint #E3E6F4 -> #1A1D27 | line #CED3E4 -> #2A2F3D | grey #A9AFC8 -> #5D6679
  ink #16163A -> #E8ECF4 | ink2 #5A5E82 -> #A9B1C2 | ink3 #8B90AE -> #707A8E
  agent / IND #3D3BD9 #4B49E0 -> pearl-steel #C9D0DE in films, graphite #3A4152 for 3D faces | agent2 / VIO #8E8CF0 -> steel #8A93A6 | PALE #C9C8F8 -> pearl #E8ECF4 | DARK #2B2C78 -> slate #1A1D27
  live #FF4D6D -> gold #6FC3FF | done #12A677 -> mint #E8ECF4
