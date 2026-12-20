# Emberwing — Canyon Mail Run

[![make.fun bounty](https://img.shields.io/badge/make.fun-best--flight--game-ff8c42)](https://make.fun/c/best-flight-game-20261220-1200)

A chase-view mail-flight game in plain Canvas 2D — no build step, no
dependencies, no network requests. You pilot the Emberwing, a little red
mail biplane, down three routes (a dawn canyon, a green river valley and a
lantern-lit twilight coast), threading glowing rings, collecting mail
stars, and dodging rock spires and mail balloons before daylight runs out.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD / mouse / touch drag | Steer, climb and dive |
| Q / E or mouse wheel | Throttle |
| Shift | Boost |
| Space | Barrel roll (briefly untouchable) |
| 1 / 2 / 3 on the title screen | Pick a route |
| P / Esc | Pause |
| M | Mute |
| R | Restart route |

## How it works

- `game/src/world.js` — three routes, seeded course generation, flight
  physics, ring/hazard/pickup resolution and scoring.
- `game/src/scene.js` — layered pseudo-3D renderer: sky, ridges, mesas,
  perspective ground bands, a winding river, canyon walls, projected
  rings/hazards/clouds and the biplane with wingtip trails.
- `game/src/hud.js` — lit airspeed/altitude gauges, compass tape with
  heading, route strip, title/briefing and the delivery-report card.
- `game/src/audio.js` — procedural WebAudio engine, wind and chimes.
- `main.ts` hands the entry in for make.fun: it copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the kit's
  vendored `vendor/makefun-game.ts`, unchanged.
- Screenshots are real renders of the game via its deterministic
  `?shot=canyon|title|twilight|result&seed=7` scenes (see `shots.json`).

MIT licensed. Built for the make.fun "Make the best flight game" bounty:
https://make.fun/c/best-flight-game-20261220-1200
