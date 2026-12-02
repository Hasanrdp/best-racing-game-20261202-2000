# Harborlight Grand Prix

![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Hasanrdp/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Hasanrdp/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A night race around a harbour circuit: 3 laps, 8 cars, one finish line.
Drive the coral-red #7 car around the Harborlight Circuit — a waterfront
straight, a lighthouse hairpin, S-curves through the container yard, and a
bridge chicane — against seven AI rivals who brake for corners, lift to
pass, and rubber-band to keep the fight close.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8080). No network, no build step.

- **Arrows / WASD** — steer, accelerate, brake / reverse
- **Space** — drift (builds nitro)
- **Shift** — nitro boost (pick up the glowing orbs to refill)
- **P** — pause, **M** — mute, **R** — restart, **Enter** — race

## What is in the race

- A recognisable circuit you can read from one screenshot: neon-edged
  asphalt, red/white kerbs on the corners, a checkered start/finish line,
  the lighthouse sweeping its beam over the hairpin.
- A real race: 3 laps with checkpoint-validated lap counting, live
  positions (P1–P8), lap and best-lap times, a race timer, a position
  tower and a minimap.
- A finish line that means something: crossing it after lap 3 ends the
  race and shows the full standings with total and best-lap times.
- Arcade handling with drift, off-track slowdown, wall runoff, nitro
  pickups, car-to-car contact, and a countdown start (3–2–1–GO).
- Synthesized sound only — engine, skid, pickup chimes, countdown beeps,
  a finish jingle and a bass loop — no audio files.

## The entry

- `game/` — the playable game as static files (`index.html` + ES modules
  under `game/src/`), no libraries, no network requests.
- `screenshots/` — four real renders of the game's own code.
- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Built for the [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000)
bounty on make.fun.
