# ParcelTouch

Parcel sorting puzzle for the browser, without a build step or dependencies. Controls, rules and the file list are in [README.md](README.md).

## Commands

- `npm run dev`: serves the game at http://localhost:8080.
- `npm test`: run after every change to the game code.
- `npm run engine`: run after every change in `engine/`, and rebuild the firmware.
- `npm run panel`: run after every change to `js/board.js` or the colours, owl or walkers in `js/art.js`. It writes `img/drawing.svg`.
- `npm run icon`: run after a change to `tools/build-icon.js` or the colours in `js/art.js`. It writes `favicon.ico`.
- `npm run pictures`: run after a visible change to the game, the standalone page or a control. It takes the README pictures and the social preview, set up in `tools/pictures.html`. Look at them before committing.
- `npm run board`: the leaderboard server on this computer, for the game at localhost.
- A push to `main` publishes the live site, but not the leaderboard server: `npm run board:deploy` does, with Jon's Cloudflare account.
- Before merging, go through [doc/updating.md](doc/updating.md). It covers the changelog and version numbers.

## Keep

- Calm sorting. No clock, countdown or race in the parcel game. Only the bug hunt has a time limit, on the bugs.
- A community project. Never present it as an official Synthux product.
- Web app first, and simple. The Simple Touch is a controller while a game is connected, and an instrument by itself without one (`firmware/standalone.cpp`).
- The money is cones: pretend, and never written with a real currency sign. The player helps out at the depot and does not own it.
- Look: dark pixel art in the Moss colours, quirky animations, glitches on errors.

## Code

- Every page has the same header from `js/places.js`: the switch between the pages and Menu, always at the right end. It is as wide as the page, outside `.desk`, and its buttons are at the same place on every page: check that after a change. A new page goes in `PLACES` there, and its files in `.github/workflows/pages.yml`.
- All input goes through `game.send()`: pointer, keyboard, MIDI and autoplay.
- `rules.js`, `solver.js`, `deal.js`, `levels.js`, `score.js`, `best.js`, `card.js`, `scales.js`, `collection.js`, `progress.js`, `band.js`, `bugs.js`, `throw.js`, `duel.js`, `pinball.js`, `hop.js` and `game.js` make no browser calls, so they can be ported to C++.
- Saves keep the layout of each stage as a number for `js/deal.js`. A change to `random()` or `layout()` there, or to the parcels in `levels.js`, breaks games in progress. So does a change to what an action in `rules.js` does: give it a mark, like the `2` in `['push', 0, 2]`, and keep the old way for actions without it.
- `PT.deal` picks layouts by `ease` in `levels.js`: how often a simulated player who does not plan ahead finishes. A stage that changes keeps its old self in `was`, and its new layouts have numbers from 2^32 on, so old saves and orders still play. The stage being played is `g.stage`, not `levels[g.level]`.
- The minutes in How far you are come from the moves per stage, `moves` in `js/levels.js`, never from a clock. After a change to `levels.js` or `deal.js`, the test says when those moves are off.
- The leaderboard server (`server/worker.mjs`) plays every order again with `rules.js`, `deal.js`, `levels.js` and `score.js`, and every pull request with `bugs.js` and `throw.js`. After a change there it needs a new deploy, or it refuses them. `HIRE` there is `PT.HIRE` in `js/game.js`. `js/best.js` has the best runs of every game: points, lists, and the answers of customers and developers. A new game goes there, with the steps in `doc/new-game.md`. No played time in the points, because a browser can say anything about that. A change in the order of `answers` changes the answers of runs that wait. The scoreboard in the studio is `scoreboard()` in `js/studio.js`, filled by `js/ranks.js`. The titles are `PT.TITLES` in `js/score.js`, one post to Discord per minute of the cron. The Discord webhook is a Cloudflare secret: never write it in a file.
- Visitors are only counted after a yes: `js/count.js`, on every page. Belgian law asks for that, also without cookies. Never tick the box by itself, never store or send anything before it, and never send something that says who it is. When what it sends changes, change its text and `privacy.html` too. A new game calls `PT.counted()` when a round is finished. The address of the server is `PT.BOARD` in `js/places.js`.
- Discord login: `js/login.js` and the server. `PT.DISCORD` in `js/score.js` is the public Client ID, the secret `DISCORD_SECRET` lives at Cloudflare: never write it in a file. The addresses in `HOMES` in `server/worker.mjs` are also in the Discord Developer Portal. A new entry in localStorage that belongs to the game goes in `KEYS` in `js/transfer.js`. After a change to what the server keeps, update `privacy.html`.
- The owl and colours in `js/card.js` are those of `js/art.js`: change them together.
- At most 8 slots per stage: pads P03 to P09 are slots 1 to 7, P00 is slot 8. P02 is Undo, P10 Hint, P11 Next. P01 is hard to touch and stays unused. In the studio P03 to P09 are notes, P00 is the next instrument, P02 the band.
- Change these together: `simple-touch-labels.json`, the controls table in `README.md`, `firmware/config.h`, `js/midi.js`. What a pad does is in `js/device.js`: the firmware only sends pad numbers. What it does without a game is in `firmware/standalone.cpp`.
- Firmware builds on the Synthux libDaisy fork, a submodule at the commit TouchMIDI uses. `firmware/touch/` comes from TouchMIDI: mark every change in its header comment.
- The standalone page runs the build named under `emulator` in `simple-touch-labels.json`, so a firmware change reaches it only when that build is approved. It must send every pad release: some notes last as long as their pad.
- Pads are read with `IsTouched()`. The touch callback in `firmware/touch/` waits up to 16 ms to measure velocity. Without a game, a note starts at once and gets its length when the velocity is known.
- Sound must stay smooth on Android phones. Voices are rendered once into buffers, never built per note.
- All sound is made in `engine/`: C++ without heap or C library, for both the browser and the Daisy. `js/sound.js` only sends it messages.
- The band in the studio is timed in the worklet in `js/sound.js`, on the engine's beats. Its chords in `js/band.js` are `kChords` in `engine/engine.cpp`: change them together.
- CC 30 tells the game what the firmware can play (`kSoundVersion` in `firmware/config.h`): 2 is the keys of the studio. With 1, the studio sounds from the computer. 3 is also the volume and the screen of the friend's studio. 4 is also the filter and the grit over everything, and the screens of the bug hunt. 5 is also the drums, the seventh instrument and the pinball screen: with less, the pinball table sounds from the computer.
- The friend's studio (`g.friend`) copies the standalone mode on the game's engine: `js/friend.js`, `friendPots` in `js/device.js`, `PT.KNOBS` in `js/game.js`, the arp in `js/sound.js`. Change it together with `firmware/standalone.cpp`. Nothing there is saved or paid, and leaving it gives the game its scale, echo and tones back.
- Change these together: `engine/messages.h` and `js/sound.js`. The scales in `engine/engine.cpp` and `js/scales.js`. The knob numbers in `engine/messages.h` and `firmware/config.h`. The names of S31 to S34 without a game are in `firmware/display/screen.cpp`, `js/standalone.js`, `simple-touch-labels.json`, `tools/pictures.html` and the README.
- Change these together: the cone sign in `js/art.js` and `firmware/display/screen.cpp`. The owl in `js/art.js` and `firmware/display/intro.cpp`.
- Change these together: the `Show` numbers in `firmware/config.h` and `js/oled.js`. The scale names in `firmware/display/screen.cpp` and `js/scales.js`.
- A page can follow the board (`kFollow` in `firmware/config.h`, `FOLLOW` in `js/oled.js`): the firmware then sends its screen, also without an OLED. This must never end play without a game. Only a game sends `kParts`.
- The OLED is optional and shares I2C1 with the touch chip: call `WaitIdle()` before any other transfer. `display/screen.cpp` only draws what it is told and knows no rules.
- The firmware has 128 KB of flash, 94 % used. `firmware/stubs.cpp` leaves out libDaisy's SPI, UART and USB host: remove a stub before you use that part.
- The bug hunt is its own page: rules in `js/bugs.js` (no browser calls), page and pads in `js/hunt.js`. A round has four commits, `KINDS` in `js/bugs.js`: left or right, ducks, look-alikes, pads. It is a seed plus its hits and throws in one list, and `PT.replayHunt()` checks it. How long the creatures stay is `stay()` in `js/bugs.js`, in beats, and the timer line shows it. A pull request with the mark `timed` plays by those times, and one without by the older ones. The pads on that page are drawn from `js/board.js`. It uses `js/sound.js` and `js/oled.js` through a small copy of the game's state, `music` in `js/hunt.js`: a new field they read from the game belongs there too. A hired developer is paid through `hire` in `js/game.js`, which spends cones from the save of the parcel game. Its rounds end with the event `donated`, never `merged`: they must not count for Nerd of the week.
- The rubber ducks: `js/throw.js` knows how a duck flies and what stands on the boxes, `js/yard.js` draws it, with `yard.css`. They are in every round of the bug hunt (`js/hunt.js`) and between two stages of the parcel game: `g.ducks` in `js/game.js`, wired by `js/ducks.js`. That one is a part of a hunt without pay, score or save. The server has about 10 ms of processor time for a check, so keep `fair()` in `js/throw.js` quick. The faders are the aim there, and `effects()` in `js/yard.js` turns the aim into sound. Afterwards `PT.createMeet` in `js/panel.js` keeps real faders from changing the tempo at once. The OLED shows its throw screen: `music.state.hunt` in `js/hunt.js`, `g.ducks` in `js/oled.js`. A class name in `js/yard.js` must not be one of `style.css`.
- The shop (`shop.html`, `js/shop.js`) keeps nothing itself: it trades with the rules in `js/game.js` on the save of the parcel game, as hiring a developer does, and sets `hired` so that an open game reads its save again. Something new to trade for gets its own shelf there. The Menu only lists the scales that are owned.
- The playground (`playground.html`) opens one level of another page with `?play=` and its number: `PT.trial` in `js/places.js`. That page must then keep nothing, pay nothing and send nothing to the leaderboard. A new small level goes in `LEVELS` in `js/playground.js`. In the game itself, the stages keep waiting for each other.
- The warehouse duel (`duel.html`) is only in the playground so far: rules and bot in `js/duel.js`, drawing in `js/warehouse.js`, page in `js/play-duel.js`. It keeps, pays and sends nothing, and is not on the leaderboard. Its delay comes only from what a duck knocks over, never from a clock. The page plays the events of a flight one by one, each with the stacks after it, so the rules are always ahead of the picture until `settle`.
- The pinball table (`pinball.html`) is only in the playground: rules in `js/pinball.js`, 120 steps per second, and its minigame in `js/hop.js`. `js/cabinet.js` draws the table and `js/dots.js` the LED panel, also for the playground. It keeps, pays and sends nothing. After a change to a wall or a speed, check with `test/pinball.test.js` that the bot still gets three ramps in a row. A shake is a short burst of the knob `dirt`, in `js/play-pinball.js`.
- Change these together: the order of the drums in `RenderDrums()` in `engine/engine.cpp`, the names in `js/play-pinball.js` and `firmware/display/screen.cpp`, and `DRUM_BEAT` in `js/band.js`.
- Endless autoplay is `?play=music`: `PT.music` in `js/places.js`, and `PT.loop` in `js/music.js`. The parcel game opens the bug hunt in a frame and pays for its rounds with the cones of the loop. Like the playground it keeps nothing and sends nothing, and never touches the player's own cones. It is the only thing that sounds while the page is hidden. The owl's desk there is `js/desk.js`, one on each page: its knobs go through `sound.desk` in `js/sound.js`, and `loop.desk` in `js/music.js` carries them to the other page. On a Simple Touch the desk has S31 to S34 and the pads: `deskPots` in `js/device.js`, `pots` in `js/hunt.js`.
- Autoplay without a game is `firmware/owl.cpp`, held on P10 and P11. Its gestures are those of the owl's desk in `js/desk.js`: change them together. `kShowDesk` in `firmware/config.h` is `DESK` in `js/oled.js`. It is a hidden feature: the README and changelog tell it, the panel labels do not.
- Firefox for Android and iPhones have no Web MIDI.

## Related repos

- [simple-touch-labels](https://github.com/jonwaterschoot/simple-touch-labels): panel outlines and the label format.
- [simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web): switch pins, and runs firmware in a browser.
