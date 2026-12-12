# mountain-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/1oNd/mountain-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/1oNd/mountain-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

Owner: 1oNd
Repo: mountain-roguelike

**When the Mountain Calls** — an original desktop-browser ASCII roguelike. A seeded
mountain pass of nine connected regions holds one adventurer (`@`) on keyboard turns.
Each seed sets exactly one quest — recover the Sun Relic, break the summit curse, or
drive out the Pass Beast — and a clue stone somewhere in the low regions always tells
the truth about it. Gear found in the pass gates the danger: crampons for the summit
ice, a storm cloak for the Wind Col, an iron pick for boulders and armoured foes.
Ordinary encounters are a real choice — bump-attack, throw a staggering stone, guard
to halve the blow, eat a herb while the foe still acts, or retreat. Finish the quest
and the pass changes under you on the way home: avalanche rubble seals a pass,
meltwater floods the low ground, new wolves den in regions you cleared. Death ends
the run and reports its outcome. Original ASCII art and code; no asset pack, no
library, no network.

## Run it

Play locally (Node 22):

```sh
node serve.ts
# open http://localhost:8080  (add ?seed=7 for a chosen pass)
```

Hand in / verify the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
via `buildDossier` from the vendored `vendor/makefun-game.ts`, unchanged.

## Controls

Move / bump-attack: arrows, WASD or hjkl · `.` wait and mend · `F` throw stone ·
`E` eat herb · `G` guard stance · `X` use the cursed altar. On the end screen,
Enter retries the seed and `R` rolls a new one.

---

Built for [make.fun](https://make.fun/?ref=nw0cdpft) — referral code `nw0cdpft`.
