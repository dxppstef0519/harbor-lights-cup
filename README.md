# Harbor Lights Cup — 5-a-Side Street Soccer: Pass, Sprint, Charged Shot, Beat the Clock in 2 Minutes

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dxppstef0519/harbor-lights-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dxppstef0519/harbor-lights-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A fast 5-a-side street-soccer cup under the harbor lights — pass, sprint and shoot before the two-minute clock runs out.

## How to play

Harbor Lights (amber) take on North Pier (teal) in a 2-minute, 5-a-side match — goalkeepers included. Score more goals than the other side before the clock hits 0:00. After every goal the conceding team kicks off again; a goal triggers a celebration with confetti and a crowd reaction.

Open `game/index.html` in a desktop browser (or serve the `game/` folder with any static server — no build step, no network needed, everything is drawn and synthesized locally).

## Controls

| Input | Action |
|---|---|
| WASD / Arrow keys | Move the circled player (auto-switches to the player nearest the ball) |
| SPACE (tap) | Pass to a team-mate |
| SPACE (hold + release) | Charged shot at goal (watch the power meter) |
| SHIFT | Sprint — drains the stamina bar, which refills when you ease off |
| Mouse click | Shoot toward the cursor (or pass to the team-mate nearest the click) |
| ENTER | Kick off |
| R | Play again after full time |

## Features

- Full marked pitch: touchlines, halfway line, centre circle, penalty boxes, penalty spots and arcs, corner arcs, goals with nets
- 5v5 with goalkeepers, distinct amber vs teal kits, numbered players
- Passing, charged shooting, tackling, sprint stamina
- Opponent AI that presses, dribbles, passes and shoots; goalkeeper AI that holds its line, rushes out and distributes
- Kickoffs after goals, goal celebrations with confetti and crowd lines, live scoreboard and 2:00 match clock, full-time result screen with restart
- All art is canvas-drawn and all sounds are synthesized with WebAudio — no external files

## Screenshot scenes

Append a query to the URL for a deterministic scene (used for the competition screenshots):

- `?shot=start&seed=1` — title screen with both teams lined up
- `?shot=play&seed=1` — mid-match action, 1–0, clock at 1:24
- `?shot=end&seed=1` — full-time screen, final score 2–1

## License

MIT — see `LICENSE`.
