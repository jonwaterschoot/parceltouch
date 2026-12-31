# Update checklist

## Every change

- [ ] Pull `main` first. More than one person or session may be working on it.
- [ ] Run `npm test`.
- [ ] Play the changed part with `npm run dev`, also at phone width.
- [ ] Add a line to **Unreleased** in the [changelog](../CHANGELOG.md): Added, Changed, Fixed or Removed, then what the player notices.
- [ ] Take finished items off the [roadmap](../ROADMAP.md).
- [ ] Update the README where it describes the old behaviour.
- [ ] When the game or the standalone page looks different, run `npm run pictures` and look at the result.
- [ ] After the merge, delete the branch. Never delete `simple-touch-web`: the Simple Touch library loads its builds from there.

A push to `main` publishes the game right away, with or without a new version number.

## Controls or MIDI numbers

- [ ] Change these together: `simple-touch-labels.json`, the controls table in the README, `firmware/config.h`, `js/midi.js`. What each pad does is in `js/device.js`.
- [ ] Update the Simple Touch line in the text below the game, in `index.html`.
- [ ] After a change to play without a game, check the labels and keys in `js/standalone.js` and the text in `standalone.html`.
- [ ] After a change to the drawn Simple Touch in `js/board.js`, run `npm run panel`, so the picture in the library matches.
- [ ] After a change to what a control does, change its label in `tools/pictures.html` and run `npm run pictures guide-game guide-standalone`.

## Leaderboard

- [ ] For a new game, go through [new-game.md](new-game.md).
- [ ] After a change to `js/rules.js`, `js/deal.js`, `js/levels.js`, `js/score.js`, `js/best.js`, `js/card.js`, `js/bugs.js`, `js/throw.js`, `js/duel.js`, `js/shifts.js`, `js/pinball.js`, `js/hop.js`, `wrangler.toml` or `server/`, run `npm run board:deploy` right after the merge. Until then the server refuses orders and pull requests played by the new rules.

- [ ] After a change to what the server or the browser keeps, update `privacy.html` and its date.

## Sound engine

- [ ] After a change in `engine/`, run `npm run engine`, then go through **Firmware** below. `npm test` finds an old browser engine, but not an old `.bin`.

## Firmware

- [ ] Run `make release` in `firmware/`, so that `parceltouch-controller.bin` matches the source.
- [ ] Flash it on a board. Try all pads, knobs, faders and both switches.
- [ ] Write **Flash again** in the changelog, with what goes wrong on the old firmware.
- [ ] After the merge, open **Actions** › **Browser build** and play the new build from its summary. When it is good, copy its `wasm` and `sha256` to `emulator` in `simple-touch-labels.json`. Until then the Simple Touch library and the standalone page play the build named there. The 20 newest builds are kept.

## Other people's work

- [ ] Add new code, fonts, sounds or drawings to the README credits, with their licence.
- [ ] Mark changes to TouchMIDI code in the header of the file.
- [ ] Check that nothing reads as an official Synthux product.

## Version numbers

The game and the firmware share one number, `major.minor.patch`.

| Part | Goes up when | Example |
|---|---|---|
| Patch | Something is fixed, and nothing new is added | 0.1.0 to 0.1.1 |
| Minor | Something is added or works differently, or the firmware must be flashed again | 0.1.1 to 0.2.0 |
| Major | 1.0.0 is the first version that is no longer a prototype. After that, when saved games stop working | 0.9.0 to 1.0.0 |

## New version

- [ ] Rename **Unreleased** in the changelog to the number and date, and add an empty **Unreleased** above it.
- [ ] Set the same number in `package.json` and `simple-touch-labels.json`.
- [ ] Merge to `main` and check the [live game](https://jonwaterschoot.github.io/parceltouch/).
- [ ] Make a GitHub release with the tag `v` and the number, such as `v0.2.0`. Paste the changelog part and attach `parceltouch-controller.bin`.
