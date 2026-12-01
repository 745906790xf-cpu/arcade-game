# arcade-game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/745906790xf-cpu/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/745906790xf-cpu/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Starlight Salvage — an original arcade game for make.fun's best arcade game bounty. Pilot a salvage skiff through a drifting debris field: tractor-beam glowing salvage orbs, chain pickups into a combo up to x8, dodge spiked mines and hunter drones, and clear wave after wave. Purple volatile orbs pay 5x — but they drift right next to the mines. Graze a mine without touching it for a near-miss bonus. Three hulls, shield cells and rare repair kits keep you flying.

## How to play

- **Fly:** WASD / arrow keys, or steer with the mouse
- **Tractor surge:** SPACE or click — yanks nearby orbs toward the skiff
- **P** pause · **M** mute · **R** instant restart
- Collect the wave's salvage quota to advance; each wave adds more and faster mines, and hunter drones join from wave 3.
- Score: orbs 10 x combo, volatile orbs 50 x combo, near miss 25 x wave, wave clear 100 x wave. Best score is saved locally.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network, no libraries. All art is drawn on canvas and all sounds are synthesised with WebAudio.

## Files

- `game/index.html` + `game/src/`: `config.js` (tuning + palette), `random.js` (seeded RNG), `audio.js` (synth sounds), `input.js` (keyboard + mouse), `world.js` (rules, waves, autopilot), `render.js` (drawing + HUD + panels), `shots.js` (`?shot=` staging), `main.js` (loop)
- `screenshots/`: 4 renders of the game's own code in headless Chromium
- `main.ts`: hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=zcyayerd&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
