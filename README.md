# Emberfall Vale — The Lantern Road

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/feralberry6216-design/open-world-live-bot/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/feralberry6216-design/open-world-live-bot/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An original open-world adventure in the browser, built for the
[make.fun best open world game bounty](https://make.fun/c/best-open-world-game-20261224-0000).
One island, no walls: cross Emberfall Vale on foot or on Bramble the horse,
follow the Lantern Road through Ember Village, Pinewood Deep, Mirror Lake,
the Mirage Dunes, Frostpeak and the Lantern Lighthouse, gather the lantern
shards, kindle the three beacons, and face the Thorn Warden at Sunspire.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/index.html` is plain static files.

| Input | Action |
| --- | --- |
| WASD / arrows | Walk (Shift to sprint) |
| Mouse click | Set a route marker; click near foes to swing |
| Space / J | Sword swing |
| E | Talk, open chests, kindle beacons |
| F | Ride / dismount Bramble |
| M | Map of the vale |
| Q | Drink a potion |
| P / N | Pause / mute |

## What's in the world

- A 2600×2600 island with six biomes (meadow, pinewood, lake, dunes, snow,
  coast), a road network, minimap, full map, compass and quest tracker
- A four-stage quest chain with six villagers, dialogue and discovery XP
- Thorn wolves, a charging Thorn Warden boss, levels, coins, chests, potions
- Day–night cycle with lantern glow, rain and petal weather, synthesized
  WebAudio music and effects — zero external assets

## Layout

- `game/` — the static game (ES modules split by job: config, world,
  entities, render, ui, input, audio, main)
- `screenshots/` — four real renders of the game
- `main.ts` — hands `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed; see `LICENSE`.
