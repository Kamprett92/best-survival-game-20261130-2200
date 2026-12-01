[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Kamprett92/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Kamprett92/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberwild — Survive the Hollow

Built for the [make.fun best-survival-game bounty](https://make.fun/bounty/best-survival-game-20261130-2200) ($100 in USDC).

A 2D top-down survival game that runs entirely from static files — no build
step, no network requests, no libraries. You wake in a wild clearing with an
axe, an empty pack and a whole day ahead of you. Gather wood, stone and
berries, raise a campfire and a shelter before the light goes, and hold your
ground when the grey wolves come hunting after dark. Each dawn is a day
survived — how many can you last?

## The game

- **A living clearing** — trees to chop, rocks to mine, berry bushes to pick
  (they grow their fruit back), grass and wildflowers under a sky that moves
  from morning blue through amber dusk to deep night.
- **A day-night cycle** — 90 seconds of daylight, a short dusk, then a night
  lit only by your campfire and the red eyes in the dark. The clock bar under
  your health tells you how much day is left.
- **Health and hunger** — hunger drains as you work; starving hurts. Berries
  fill you up, a campfire mends you, and resting in a shelter mends you faster.
- **Gathering and building** — click a tree, a rock or a bush (or press F
  near one) to work it. Five wood and three stone raise a campfire; eight
  wood and four stone raise a shelter. Wolves will not cross a fire's light
  or a shelter's yard.
- **The threat** — a pack of grey wolves hunts each night, one more wolf
  every day. Three axe swings send one yelping back into the trees, and dawn
  sends the rest home.
- **Sound, synthesised** — chops, picks, building knocks, wolf howls and a
  dawn chime, all made with plain WebAudio. No audio files.
- **Title, pause, game over and restart** — with your best survival (days)
  kept between visits.

## Controls

- **WASD / arrow keys** — walk
- **Mouse click** — gather what you click, or swing your axe at a wolf
- **F or Space near a resource** — gather it
- **1** — build a campfire (5 wood, 3 stone)
- **2** — build a shelter (8 wood, 4 stone)
- **E** — eat a berry (+25 hunger)
- **P / Esc** — pause

## Play it

Open `game/index.html` in a desktop browser, or serve the folder with any
static server (`npx serve game`, `python3 -m http.server` inside `game/`).

## Screenshots

Four real renders of the game's own code, under `screenshots/`, in name
order: the night cover (campfire lit, shelter up, a wolf circling), a morning
of gathering, the shelter going up, and a second night with the pack closing
in, on a fresh clearing. They are taken headlessly with `?shot=cover|day|
build|night`, which plays the real rules forward with an autopilot — no staged
or edited frames.

## How it is built

Plain ES modules under `game/src/`, one file per job: `config.js` holds the
tuning, `random.js` the seeded generator, `world.js` the rules and the
day-night clock, `player.js` the survivor's state, `creatures.js` the wolf
pack, `hud.js` the bars and buttons, `audio.js` the synthesised sound, and
`render.js` the canvas painting. `shots.js` stages the four screenshot scenes
by playing the real rules forward with an autopilot. `main.ts` hands the game
in with the vendored `vendor/makefun-game.ts`.

Everything here — the name Emberwild, the clearing, the wolves, the art and
the sounds — is original work made for this bounty.
