# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/zhliu2878-cell/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/zhliu2878-cell/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Apex Drift GP** — a pseudo-3D arcade racing game in the browser: 8 cars on the grid, 3 laps, 3 original tracks (sunset seaside Ember Coast, mountain Pine Ridge, night-city Neon Loop) and 3 cars that play differently — the balanced Comet S, the top-speed Falcon GT and the grippy Mantis R. Corners reward braking early, drifting builds boost, boost pads refill it, and the rubber-banded field stays close for the whole race. Lap timer, personal best per track and car, live position, speed readout, minimap and a 3-2-1-GO start. All art is drawn in code and all sound is synthesized with WebAudio — no files, no network, no libraries.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, plain static files under `game/`.

## Controls

| Action | Keys |
|---|---|
| Accelerate / brake | ↑ / ↓ or W / S |
| Reverse (when stopped) | ↓ or S |
| Steer | ← / → or A / D |
| Boost (uses the boost meter) | Space |
| Pause / resume | P |
| Back to garage | Esc from pause or results |
| Restart race | R |
| Mute | M |
| Menus | mouse click, or Enter / 1-2-3 / ← → |

On the title screen pick a track (click or ← →) and a car (click or 1/2/3), then press Enter or click START RACE. Drift hard through corners to refill boost; hitting a glowing boost pad refills it faster. Finish 3 laps. Results show each lap, the best lap, your finishing position and the latest position of rivals still on track. When the browser loses focus, the race or countdown pauses.

## Test locally

Run `node --test tests/race.test.mjs` to replay all 3 × 3 combinations and check results, reverse lap crossing and boost pickup.

For a browser smoke test, add `?autoplay=1&track=neon-loop&car=falcon` to the local URL. Autoplay does not write personal records. The four screenshots show live runs on the three courses and a real result screen.

---

<sub>Built for [make.fun](https://make.fun/?ref=zhliu2878-cell&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
