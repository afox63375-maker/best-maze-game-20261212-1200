[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/afox63375-maker/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/afox63375-maker/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# The Ninth Lantern

A maze escape in nine flooded vaults, built for the make.fun
[best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty.

Nine lanterns burned in the vaults beneath the harbour. Eight have drowned.
Yours is the ninth — carry it out.

## How to play

- **Move** with WASD / arrow keys, or click a corridor and the keeper walks the
  open route there. P pauses, R restarts the vault, M mutes, H shows help.
- **Find the brass key** hidden deep in each vault, then reach the **EXIT gate**
  it opens. The gate burns amber while locked, green once the key is held.
- **Your lantern fills the map** as you explore; the exit beacon always shows,
  the key appears once seen, and ember shards glint where you have walked.
- **Ember shards** hide in dead ends (+50 each). **Wardens** patrol the corridors
  and hunt when close — a touch costs a heart and 5 seconds. Three hearts.
- Every run is **timed and counted**: time, steps, score and hearts ride the top
  bar, and each vault ends on a star card (escape ★, beat par ★★, every shard
  unhurt ★★★). Nine vaults grow bigger, darker and better guarded.

## Run it

Static files, no build step, no network: serve `game/` with any static server,
or use the bundled one (Node 22):

```sh
node serve.ts        # then open http://localhost:8080
```

Hand the entry in the way the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library. The four screenshots are real renders of the
game itself, staged deterministically through `?shot=cover|play|gate|clear`
(see `shots.json` and `game/src/shots.js`).

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as a module.
- `game/src/config.js` — stage geometry, the nine level recipes, palette.
- `game/src/maze.js` — seeded maze carving (depth-first + braiding), BFS routes.
- `game/src/world.js` — the rules: key, gate, shards, wardens, hearts, stars.
- `game/src/render.js` — canvas art: vault, lantern light, filling map, ledger.
- `game/src/input.js` — keyboard + mouse (steer, click-to-walk, buttons).
- `game/src/audio.js` — procedural WebAudio: drone, chimes, key arpeggio, bell.
- `game/src/shots.js` — deterministic screenshot scenes played through the rules.
- `main.ts` — copies `game/` + `screenshots/` to the output, writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

All art is drawn in canvas and all sound is synthesised: the game ships no
image, font or audio files and makes no network request.

## License

MIT — see `LICENSE`.
