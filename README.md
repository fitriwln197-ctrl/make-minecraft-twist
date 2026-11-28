# Skyfall Quarry

A 2D voxel sandbox in plain HTML canvas: mine, build and climb through a night-time quarry, then
press **G** and fall *up* to the upside-down sky island that floats overhead. Collect six gems —
three embergems in the deep granite, three frostgems in the sky — before the cinder vents take all
three of your hearts.

No libraries, no network requests, no build step. Everything on screen is painted procedurally and
every sound is a WebAudio bleep.

## Play

```
node serve.ts
```

Open <http://localhost:8080> in desktop Chrome.

| Input | Action |
| --- | --- |
| `A` / `D` or arrow keys | walk |
| `W`, `↑`, or `Space` | jump against gravity |
| Left click / hold | mine the block under the cursor |
| Right click / hold | build with the selected block |
| `1`–`7` | pick soil, granite, dust, timber, canopy, cloudstone, skyrock |
| `G` | flip gravity between the quarry and the sky island |
| `P` | plant a seed that grows into a tree, away from its ground |
| `Esc` | pause |

Mining turf gives soil back; every block you carry has a stock shown in the hotbar. Dust is loose:
it falls whichever way gravity points, so a flip sends sand climbing onto the sky island's belly.
Cinder vents glow in the deep and cost a heart to touch — lose all three and the run ends.
After a win or a fall, `Space` starts a fresh world.

## The twist

Gravity is a sign, not a constant. The digger, dust and every loose block obey it. Flipping turns
the camera's lean, the lamp's depth and the world's "down" over too. The sky island has a flat
belly to land against, upside-down gems buried in it, and cloudstone to build with out in the open.

## Files

```
game/index.html          the canvas and its one module script
game/src/constants.js    screen, world shape, block table, body and timings
game/src/rng.js          seeded random for repeatable islands
game/src/block-art.js    16 px procedural face for every block
game/src/world.js        island generation, digging, building, seeds, loose-block settling
game/src/player.js       the box body and its two-direction collisions
game/src/input.js        keyboard and pointer state
game/src/audio.js        WebAudio mining, building, gem, flip, hurt and win tones
game/src/game.js         run state, gems, hearts, camera, particles, gravity
game/src/render.js       sky, blocks, glow, digger, aim and lamplight
game/src/hud.js          gem pips, hearts, clock, hotbar, title/pause/win/fall cards
game/src/scenes.js       ?shot=start|play|sky|end staged frames
game/src/main.js         boot, fixed-step loop, screenshot staging
serve.ts                 development static server for game/
main.ts                  copies game/ and screenshots/ to /output and writes dossier.json
vendor/makefun-game.ts   make.fun's dossier library, unchanged
screenshots/             four real browser frames; 1-start.jpg is the cover
shots.json               the URL query behind each screenshot
tools/capture.mjs        headless-Chrome screenshot driver (development only)
tools/playtest.mjs       real keyboard/mouse smoke test (development only)
```

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

Screenshots were captured from the live game with `node tools/capture.mjs` after
`node serve.ts`; each one is a real render of `?shot=…&seed=12`. The play checks run with
`node tools/playtest.mjs`.

## License

MIT. See `LICENSE`.
