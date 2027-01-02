# ParcelTouch

A calm parcel sorting puzzle for the browser, played while you wait for an order.

![Stage 3, the loading dock: racks with trees, drops, brains and pads, two docks with vehicles above them, and a drawn Simple Touch on the right](img/game.png)

I'm Jon, aka **jonwtr** on socials and on Discord. ParcelTouch is my own community project, not an official Synthux product.

Play it at https://jonwaterschoot.github.io/parceltouch/, or open `index.html` in a browser. There is nothing to install or build. On an Android phone, the button with four corners at the top hides the browser's bars. **Standalone** at the top swaps the game for a [playable Simple Touch](#standalone-in-the-browser). The pixel fonts load from Google Fonts and fall back to a monospace font offline.

Curious about one level? The [playground](https://jonwaterschoot.github.io/parceltouch/playground.html) has every parcel stage, every part of the bug hunt and the ducks to play by itself. It also has a first version of the [warehouse duel](https://jonwaterschoot.github.io/parceltouch/duel.html): two players on one screen, or one against a bot, throw ducks at each other over racks that can fall. In its day and night shift you stack your own warehouse, and the other plays when they have time, online, when both sign in with Discord. And there is a [pinball table](https://jonwaterschoot.github.io/parceltouch/pinball.html): three ramps start a run of the owl on the LED panel, and three balls in the pocket start multiball. Nothing there counts, except a high score at pinball, and your own game stays as it is.

Only here for the instruments? Go straight to [your friend's studio](https://jonwaterschoot.github.io/parceltouch/#friend). It has them all.

## The parcel world

Your own order is stuck somewhere in the depot, so you help sort until it turns up. It starts out a day late.

It is normal to look forward to a parcel. It is also fine if it takes a while. Nobody has to work on a Sunday to bring it, so the game has no clock. Only mixed loads and pushed racks add days.

At the other end is a small shop that makes synths. You can pay other companies to do much of the work, but everything costs money. Parcels go missing, parts come back faulty and customers get unhappy. Then there are new packaging laws and emission rules. I think it is hard to be a maker in a logical, practical world, so throwing a parcel out costs the depot too.

The depot runs on cones. They only exist in the game, and nothing costs real money.

Most parcels still arrive. To me that is a small miracle, and it is what you play for.

I made the shop up. It does not stand for a real one.

## Where the shapes come from

The trees and brains are my own quirky visual vocabulary, not a Synthux thing. My trees were already the knob caps on my custom Audrey. When the Synthux team launched the Audrey III, I 3D printed its drop as knobs too. The game brings them together, and the intro shows that panel. It opens on the first visit, and later from **About this game** in the Menu.

## Controls

| Action | Pointer or touch | Keyboard |
|---|---|---|
| Pick up or place a parcel | Tap a rack or vehicle, or drag | `1` to `8`, or arrows and `Enter` |
| Put it back | Tap the same rack | `Esc` |
| Undo a move | Undo | `Z` |
| Push a rack or vehicle over | Push over, then tap it | `P`, then a number |
| Throw out the parcel in hand | Throw out | `T` |
| Take the new one | Stock | `K` |
| Send a mixed load | Send | `S` |
| Show the next step | Hint | `H` |
| Hear a rack top to bottom | Listen, then a rack | `L`, then a number, or `Shift` + number |
| Between two stages: aim the duck | Drag in the picture | Arrow keys, faster with `Shift` |
| Between two stages: throw it, or go on | Throw, Skip the ducks | `Space`, `N` |
| Let the creatures play, or take over | Autoplay, or tap a rack to take over | `A` |
| Tempo, 40 to 200 beats per minute | Tempo slider. − and + beside it: 1 at a time, or hold | `-`, `+`: 8 at a time |
| Visit the studio | Studio in the header, the red door at the end of the line, or Menu | `D` |
| Switch between your studio and your friend's | My studio, Friend's studio, above the room | `F` |
| In the studio: pick an instrument | Tap it | `←`, `→` |
| In the studio: play it | Tap or hold a pad. Higher on the pad is a harder tap | `1` to `7`, with `Shift` for a hard tap |
| In the studio: zoom in or out, on a touch screen | Two fingers, or + and − in the corner of the room | |
| In the studio: the room in full height | The arrows in the corner of the room | `V`, or `Esc` to leave |
| In the studio: octave | Low, Middle, High | `↑`, `↓` |
| In the studio: the others play along or not | Band | `B` |
| In the studio: open or close the tape recorder | The recorder on the trolley, left of the rug | `T` |
| Play one small level | Playground, in the header or Menu | |
| Pinball: both pairs of flippers. In the parcel run, crouch and jump | Left and right half of the table | `←`, `→` |
| Pinball: launch the ball. Longer is further, to the lit pad | Launch: hold, let go | `Space`: hold, let go |
| Pinball: sounds | Music, Minimal or Off | |
| Pinball: shake the table | Shake ←, ↑, → | `A`, `W`, `D` |
| Open the bug hunt | Header or Menu. In the studio, the computer, which asks first | |
| Go from the studio to the parcels | Steel door in the room, which asks first. Or Parcels in the header or Menu | `D` |
| Play pinball | The playground. In the studio, the pinball table, which asks first | |
| Visit your friend's studio from a stage | Skip the game in the intro, or Menu | `F` |
| At your friend's: what the pads do | Room, Play, Arp | `R`, `P`, `A` |
| At your friend's, in Arp: keep the notes, change their order | Hold, Order | `H`, `O` |
| At your friend's: sound, scale and sound input | Sliders and buttons below the pads | Arrow keys on a slider |
| See how far you are | Button above the racks, or Menu | |
| Restart stage, next stage | Restart stage, Next stage | `R`, `N` |
| Trade cones for a scale or something for the studio | Shop, in the header or Menu | |
| Other pages, both studios, leaderboard, sound, the scales you own, full reset | Menu, at the top right of every page | `M` |

## Play on a Simple Touch

A Synthux Simple Touch with a Daisy Seed plays the game over USB MIDI. It makes the game's sound too, with the same engine as the browser. On screens of 1180 pixels and wider, a drawn one stands beside the game and works with the mouse. **Hide** folds it into a narrow strip at the right edge, and **Show Simple Touch** there brings it back.

### Install

1. Press **Install firmware** in the game or on the standalone page, or open [ParcelTouch in the Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/player.html?repo=https://github.com/jonwaterschoot/parceltouch). Use Chrome or Edge on a computer.
2. Press **Upload to device**. It has the latest release ready.
3. Connect the Daisy with a USB data cable. Hold BOOT, press RESET, release BOOT.
4. Press **Connect and flash** and choose the DFU device. It replaces the Daisy bootloader, if there is one.
5. Press RESET, open the game and press **Connect by USB**. After the first permission the game reconnects by itself.

If the upload fails, flash [parceltouch-controller.bin](https://github.com/jonwaterschoot/parceltouch/raw/main/firmware/parceltouch-controller.bin) with the [Daisy Web Programmer](https://flash.daisy.audio/) in step 4. On Windows the first upload can need the WinUSB driver, linked in the library.

Web MIDI needs Chrome or Edge on a computer or Android, or Firefox on a computer. iPhones and iPads do not support it: use Chrome on a PC or Mac.

### Simple Touch controls

![The Simple Touch with the name of every control while a game is connected. The table below says the same](img/guide-game.png)

| Control | Function | Detail | MIDI |
|---|---|---|---|
| S30 | Echo | Off to twice the usual level | CC 20 |
| S31 | Tree tone | Dark to bright | CC 21 |
| S32 | Drop tone | Dark to bright | CC 22 |
| S33 | Brain tone | Dark to bright | CC 23 |
| S34 | Pad tone | Dark to bright | CC 24 |
| S35 | Scale | Out of the ones you own. With one, it changes nothing | CC 25 |
| S36 | Tempo | 40 to 200 beats per minute | CC 26 |
| S37 | Loop level | Silent to twice the usual level | CC 27 |
| Left switch | What the pads do | Left: play. Centre: push over. Right: listen | CC 28: 0, 64, 127 |
| Right switch | Sound | Up: device. Centre: taps from the device, loops from the computer. Down: computer | CC 29: 0, 64, 127 |
| P03–P09 | Racks and vehicles 1 to 7 | Tap one to pick up, another to place | Notes 39 to 45 |
| P00 | Rack or vehicle 8 | Same | Note 36 |
| P01 | None | Hard to touch, so not used | Note 37 |
| P02 | Undo | One move back | Note 38 |
| P10 | Hint | Shows the next step | Note 46 |
| P11 | Next | Next stage, or send a mixed load | Note 47 |

In the studio some controls do something else:

| Control | In the studio |
|---|---|
| P03–P09 | Notes 1 to 7 of the instrument in hand |
| P00 | Next instrument |
| P02 | Band on or off |
| P11 | Back to the stage, or order again |
| Left switch | Octave: low, middle, high |

Notes from the pads all have the same length, because the Simple Touch sends no velocity to the game. With firmware 0.3.0 or older they sound from the computer.

At the [pinball table](https://jonwaterschoot.github.io/parceltouch/pinball.html) P08 and P09 are the flippers, and in the parcel run crouch and jump. Hold P11 and let go to launch. The other pads shake the table and crush the sound for a moment. P01 stays unused. With firmware 0.6.0 or older the table sounds from the computer.

In [your friend's studio](#your-friends-studio) the pads, knobs, faders and switches do the same as [without the game](#without-the-game), with three differences. The right switch picks Room, Play or Arp, so the sound stays where it was set before. In Room and Play, P00 picks the next instrument and P02 is the band. The stage is a button on the screen, because P11 is the exciter.

### Without the game

While no game is connected, the Simple Touch plays the instruments of the studio by itself. The right switch picks how. It goes back to choosing the sound when a game connects.

![The Simple Touch with the name of every control while no game is connected. The table below says the same](img/guide-standalone.png)

| Control | Up: Room | Centre: Play | Down: Arp |
|---|---|---|---|
| P03–P09 | Seven instruments, one phrase each. P09 is the drum machine | Notes 1 to 7 of the scale | The same. Held pads play in turn |
| P10 + left fader | Level of the audio input | Same | Same |
| P11 + left fader | Level of the exciter | Same | Same |
| P02 | None | None | Order: up, down, up and down, random |
| S36, left fader | Volume | Same | Same |
| S37, right fader | Tempo of the phrases | Tempo of the Spotykach | Tempo: two notes to a beat |
| P00 | None | Next instrument, without a sound | Hold: goes on after you let go. Again to stop |
| Left switch | None | Octave: low, middle, high | Same |
| S30 | Echo | Same | Same |
| S31 | Tone: dark to bright. As designed in the middle | Same | Same |
| S32 | Length: notes die out sooner or later. As designed in the middle | Same | Same |
| S33 | Drift: steady to random. Fully left is off | Same | Same |
| S34 | Grit: clean, then warm, then crushed. Fully left is off | Same | Same |
| S35 | Scale: all seven | Same | Same |

- **Harder taps last longer:** 2 to 15 notes of a phrase in the room, 0.06 to 2.7 seconds for a note. They do not get louder.
- **The Audrey III goes on while you hold a pad**, in Play. After its length it slowly turns wilder, until you let go. At most four of its notes sound together: a fifth makes the oldest fade out.
- **The Spotykach loops while you hold a pad**, in Play: slices of sound, every second one backwards. Drift brings in chance: another slice, another direction, an octave off, or cut into grains.
- **S31 to S34 do the same on every instrument.** With the game they go back to the tone of one voice each.
- **Audio input:** connect anything with a line output. It goes through Echo, Tone, Length, Drift and Grit, like the instruments. Drift also throws in pieces of what just came in, backwards or an octave off. The input is off at the start.
- **Exciter:** what comes in shakes strings that are tuned to the notes you play. Hold a pad and a drum or a voice makes it ring. The Audrey III also turns wilder when the input is loud. It works without the input itself being heard.
- **P10 and P11** work while you hold them. A short tap keeps one on until 4 seconds after the fader last moved, or until you tap it again.
- **Autoplay:** hold P10 and P11 together for 2 seconds. The LED flashes five times, a short tune sounds, and the owl plays by itself: loops that join one by one, a phrase now and then, and slow turns of S31 to S34. During autoplay S31 is the filter and S34 grit over everything. The pads play along, and a knob you turn stays yours for four bars. Hold both again to stop: two slow flashes and the tune downwards.
- **The left fader does not jump** when you change what it sets: each level moves along with it, and they meet at the ends.
- **Room picks the instrument:** the last one you tapped is the one that Play and Arp use. In Play, P00 goes to the next one without a sound, so you can change while you record. Notes you hold go on.
- **After the game:** close the page and the device plays by itself again. If it stays silent, press RESET.

### Standalone in the browser

![The standalone page: a playable Simple Touch in the middle, a Spotykach that plays on the left, the modes and keys on the right](img/standalone.png)

[The standalone page](https://jonwaterschoot.github.io/parceltouch/standalone.html) does the same without a board: it runs the real firmware. **Parcels** and **Standalone** at the top swap the pages, and your game is kept.

| Action | Pointer or touch | Keyboard |
|---|---|---|
| Play | Tap or hold a pad. Higher on the pad is a harder tap | `1` to `7`, with `Shift` for a hard tap |
| Room, Play, Arp | Buttons, or the right switch | `R`, `P`, `A` |
| Octave | Buttons, or the left switch | `↑`, `↓` |
| Input, exciter | Hold or tap Input or Exciter, then move the left fader | `I`, `E`, held |
| Sound for the input | Microphone, File or one of the Loops, under Sound input | None |
| Next instrument, in Play | Next | `N` |
| Hold and order of the arp | Hold, Order | `H`, `O` |

The page needs an internet connection. In the browser it plays the same build as the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/player.html?repo=https://github.com/jonwaterschoot/parceltouch): the one under `emulator` in `simple-touch-labels.json`.

### Your phone as the screen

Few boards have an OLED. An Android phone, a tablet or a computer can show the same.

1. Connect the Simple Touch with a USB data cable. The phone also powers it.
2. Open [the standalone page](https://jonwaterschoot.github.io/parceltouch/standalone.html) in Chrome.
3. Press **My Simple Touch** and allow MIDI. After that the page connects by itself.

- The Simple Touch keeps playing by itself, and the sound comes out of the Simple Touch. The page follows its pads, knobs and switches.
- Tap the screen on the page to see only that, as large as it goes. The phone stays awake while it is connected.
- **Browser** goes back to playing on the page. Without a cable that happens by itself.
- iPhones and iPads cannot connect. Use Chrome on a PC or Mac.
- If the page says that no screen arrives, [install](#install) the newest firmware.
- On Windows, close other programs that use the Simple Touch over MIDI, such as a DAW.

### OLED

Optional: a 128 × 32 SSD1306 screen on D11 (SCL) and D12 (SDA). It shows the racks, stage, cones and days, and names the control you move. At the pinball table it is the LED panel. [Wiring and what the shapes mean](firmware/README.md#oled-optional).

### Mix the computer's sound in

1. Connect the headphone output of the computer, tablet or phone to the audio input of the Simple Touch with a stereo cable.
2. Listen to the output of the Simple Touch.
3. Put the right switch in the centre. Start with the computer at half volume: its full volume can clip the audio input. S37 sets the level of the loops.

The audio input is on in the centre and lower positions, also for other sound from the computer. It is off in the upper position. If you hear a hum, power the Simple Touch from another USB source than the computer, or try a ground loop isolator. A phone needs a USB-C adapter with both data and audio.

Sound off in the Menu silences the game on both sides.

Between two stages and in the bug hunt you throw rubber ducks: S36 is then the direction, S37 the force, and P08 or P09 throws. Afterwards both faders take over again once they pass the tempo and the loop level that are set.

The game sends CC 119 to ask for all positions. Tone, echo and loop level are not saved: a connected device sends its own.

## Rules

| Stage | Stack by | Done when |
|---|---|---|
| 1 Depot, 2 Busy depot | Kind | Every full rack is packed |
| 3 Loading dock | Kind | Every vehicle in both lines left with the load it wants |
| 4 Sorting centre | Label | Every full rack is packed |
| 5 Delivery route | Kind | Every house got its parcel, in order |

- **Stages:** a stage waits until the one before it has delivered. Tap it to read what it needs. Earlier stages stay open. A new order or a bankruptcy starts again at the depot.
- **Ducks:** between two stages, three bugs sit on the boxes. Throw a rubber duck at each one. The line above the picture says what a bug looks like, and the dots show only the start of the way. A miss is free, and a hit feature adds one bug. The last ones, before the delivery route, are in the wind. It costs and earns nothing, and you can skip it.
- **The track** at the top has nine steps: five stages, with rubber ducks between them, and then the red door. The owl and the green line move with every rack, load, stop and bug. The button below it says which step you are at.
- **How far you are:** the button opens a list of all steps, your instruments and the bug hunt, tells where your game is kept, and about how many minutes the rest takes. The minutes come from the moves that are left, at 6 seconds per move, and half a minute for the ducks between two stages. Both are a guess. They only go down when a load is done, and nothing times you.
- **Layout:** every order puts the parcels in other places, and changes the delivery route. Each layout is checked: it can be finished without delay or costs. The first order is the easiest, and they get trickier up to the fifth. Restart stage, undo and going back to an earlier stage keep the layout.
- **Docks:** the vehicle in front wants one kind with one label, and shows which. Cars take 2 pads, planes 2 brains, trucks 3 trees and boats 3 drops. The ones that wait are below it. A full vehicle leaves, and the next one comes.
- **Full rack:** is packed into one box, which keeps the rack closed. Move the box onto another packed box to free its rack. A rack holds two boxes, of any kind.
- **Clean load:** same kind and same label. It is packed or leaves by itself and earns 1 cone.
- **Mixed load:** goes only with Send. Adds 1 day per odd parcel.
- **Push over:** the parcels roll onto the other racks, in turn. Adds 1 day. The pushed rack always ends up empty.
- **Throw out:** costs 6 cones. An identical new parcel waits in Stock and can go on any rack that fits.
- **Bankrupt:** below 0 cones. The run starts over with 15.
- **Undo:** stops at anything that cost days or cones.

## Autoplay

- The creatures finish the current stage. They pick up or place one parcel per beat, in the tempo you set.
- Clean loads earn half a cone instead of 1 in that stage, from the moment they start. Taking over does not bring full pay back. Restart stage does.
- They follow the hints, so they may push a rack over or send a mixed load. That adds days as usual.
- The tempo also sets the speed of the loops.

### Endless autoplay

Plays on by itself, as music. Press **Endless autoplay** in the parcel game or the bug hunt.

- **Sorting first:** the creatures go from stage to stage at half pay. They skip the ducks and the studio. Tap a rack to take over, and **Autoplay** to let them go on.
- **Then bugs:** after an order, the cones they earned hire a developer, for 4 cones a round. That is three rounds, sometimes four. With too few left, they sort a new order.
- **The owl's desk:** every two bars the owl makes one gesture and puts it back. It opens or closes the filter, makes notes longer, adds drift or grit, or plays a phrase. The further the work, the further it turns. Drag a knob, or tap an instrument and its seven notes, and the owl leaves only that to you. After four bars of rest it takes it back. While the creatures work, keys `1` to `7` are the notes, and the arrow keys are filter and grit.
- **On a Simple Touch:** P03 to P09 play the notes and P00 changes to the other instrument. S31 to S34 are filter, length, drift and grit, in both games. A knob you turn moves the sound from where the owl left it. P10 takes over the sorting, and gives it back. After you take over, the pads are the racks again. Filter and grit need firmware 0.5.0 when the sound comes from the Simple Touch.
- **Cones:** the loop starts with 15 and has its own cones. The first 15 stay with the depot, so it never goes bankrupt by itself. Nothing is saved, and nothing goes to the leaderboard.
- **Your own game:** waits as it was. **Back to your game** or **Back to your bug hunt** returns to it.
- **Sound:** goes on when you open another tab. The screen stays on where the browser allows it. Locking a phone can stop the sound.

## Sound

- Each kind has its own voice and range. A star label answers upwards, a moon downwards.
- Taps walk through the chosen scale and land on the chord of the loop. Loops write new phrases every 8 bars.
- You start with one scale, Major pentatonic. The [shop](https://jonwaterschoot.github.io/parceltouch/shop.html) has six more for 5 to 12 cones. You can hear them first, and they stay yours after a restart or bankruptcy.
- The engine is C++, in `engine/`. The browser runs it as WebAssembly, the Simple Touch as part of its firmware.
- A finished stage plays its own reward piece in the chosen scale. It fades out during the travel scene to the next stage.
- Tap the scene or press any key to skip it. With reduced motion set on the device, no scene plays.
- On Android, Bluetooth adds delay the game cannot remove. The Menu shows the delay the browser reports.

### What the sounds are

The instrument names are a loose nod, not a claim. The sounds are small synth recipes made up for this game, not recordings or emulations. The real instruments sound different and do far more.

Everything starts from five voices. The first four belong to the parcels:

| Voice | Sounds like | Built from |
|---|---|---|
| Tree | Breathy reed | Four sines (overtones 1, 2, 3, 5), slow vibrato, a puff of noise at the start |
| Drop | Drip | Sine that starts sharp and falls to its note, with a short metallic overtone at 2.76 times the pitch |
| Brain | Soft electric piano | Sine that modulates its own phase, plus a slightly sharp second sine |
| Pad | Round pluck or bass | Three sines (overtones 1, 2, 3) that start a little sharp |
| Glitch | Stuttering error | Square wave in 70 ms pieces, with gaps |

The studio instruments are combinations of those voices. Only the Audrey III and the Spotykach have a sound of their own:

| Instrument | The loose idea | One key on the Simple Touch, without a game |
|---|---|---|
| Audrey III | Feedback that takes over | A plucked string in a feedback loop. Hums first, then sings a higher overtone. Harder taps last longer and mix in a wilder version. A held pad keeps it going |
| Simple Touch | A touch that plucks | Pad, with a quiet drop two octaves higher |
| Spotykach | A loop of cut-up tape | Four slices of its own, in the tempo: a struck key, a bowed note, a bell, a tone in puffs with some soft air. Every second one plays backwards. S33 adds random slices, directions, octaves and grains. A held pad keeps it going |
| DIY kit | First beeps | Drop, twice, 70 ms apart |
| Guitar | A strum | Pad for the lowest string and three trees above it, 22 ms apart |
| Rhythm box | A first drum box | Seven hits: two low pads, the glitch, a high brain and three drops |
| Drum machine | Drums from noise and sine waves | Kick, snare, rimshot, clap, closed and open hi-hat, cowbell. The octave moves their pitch |

In the game's studio your notes and the band use the same keys. A tap on an instrument plays a short phrase, mostly on one voice.

The Audrey III comes closest to its namesake, because both build on a string with feedback. For the real thing, see Synthux Academy's code for its predecessor, the [Audrey II](https://github.com/Synthux-Academy/Audrey-II).

To build on them in your own firmware, start with the [recipes](engine/README.md#recipes): pitch, levels, attack and decay of every voice, and how to use the engine itself. The code is MIT.

## The parcel and the studio

![The studio: three tables with instruments, guitars on the wall and two creatures by a round rug](img/studio.png)

- After stage 5 the owl knocks and the door opens on an artist's studio. Open the door, open the parcel, order again: all three are the Next button, `N` or P11.
- The studio is open at any time, through **Studio** in the header, the red door or `D`. It has the whole page, and the stage waits as you left it. Without instruments of your own, **Studio** leads to your friend's.
- The steel door with the sign **Go to work** leads to the parcels, from your friend's studio too: to the stage that waits, or to a new order once the parcel is open. It asks first, and so do the computer with the bug hunt and the pinball table.
- Each run brings one instrument: Audrey III, Simple Touch, Spotykach, DIY kit, guitar, rhythm box, drum machine, and then more of each. They fill three tables, stack up and hang on the wall. The studio holds 20. After that they walk on to a friend, until you build a bigger room.
- The [shop](https://jonwaterschoot.github.io/parceltouch/shop.html) has things for the room: speakers, a subwoofer, a fridge, soundproofing, paint and carpets, for 5 to 10 cones, and a pinball table that you can play, for 40. You trade once, and put them away or back for free. They change the look, not the sound.
- A bigger room comes in three steps of 4 metres, from 11 to 23 metres wide, for 12, 16 and 20 cones. It then holds 29, 35 and 41 instruments.
- Outside the windows a day and a night take 4 minutes. Vehicles pass, an owl flies by with a parcel, and creatures stop to look in. They dance when you play.
- The room is wider than the screen. Swipe, scroll or drag it sideways.
- On a touch screen, pinch with two fingers or press **+** to zoom in, up to 4 times. One finger then moves the room in every direction.
- The arrows in the corner show the room over the full height of the window, and everything else goes away. Press them again for the pads and buttons. The pads of a Simple Touch and the keys go on playing.
- The newest instrument is ready to play. Tap another one to pick it, and play the seven pads below the room. Picking one makes no sound, so you can change instruments while you record. The Menu has a switch to hear a phrase each time. Harder taps last longer, and the Audrey III and the Spotykach go on while you hold a pad.
- The other instruments play along: the lead changes every two bars, a rhythm box and a drum machine take turns with the beat, and the tree and the brain hum below. **Band** turns them all off.
- With reduced motion set on the device, the parcel opens without the scene.
- The instruments are fan drawings. Their sounds are only loosely inspired by the real ones: [how they are made](#what-the-sounds-are).

### The tape recorder

- The reel-to-reel recorder beside the rug is in both studios. It costs nothing: it was a gift from our grandfather. Tap it, and its buttons appear above the pads. They work the same on a phone.
- **Record** takes everything you hear: your notes, the band, the knobs and the sound input. Press it again to stop. The next recording goes on where the tape stopped, so nothing is lost. A tape holds 4 minutes.
- While it records, the buttons make room for the pads, and only **Stop** with the time is left. Tap the recorder in the room to bring them back or put them away.
- **Play** lets you hear it. The band is quiet meanwhile, and you can play along.
- **Save** makes a stereo WAV file. **Share** sends it to another app, on phones that can share sound files.
- **Edit** trims the tape: drag the two handles, or press − and + for a tenth of a second. Both sides can fade, up to 5 seconds. Play and Save then keep to that part. The tape itself stays whole, and recording more on it brings its end back. For more, **Open in the WAV Builder** opens that part in the editor of the [WAV Builder](https://jonwaterschoot.github.io/spotykach_WAV_builder/#/editor), in a new tab. The sound goes there through the storage of your browser, not over the internet.
- The tape stays in this page, and nothing is sent anywhere. It is gone once the page closes, so save what you want to keep. The browser asks first when a tape is not saved.
- With a Simple Touch connected, the sound comes from the computer while you record, because the page cannot hear the device.
- The recorder pauses while you look at another tab, as all sound does, and stops when you leave the studio.

### Your friend's studio

![Your friend's studio: tables full of instruments, a wall of speakers, opened parcels, and a drop with sunglasses](img/friend.png)

No instruments yet? Visit your friend with the unlimited budget. Somehow all the toys were delivered there before yours. Luckily your friend is the best, and you are always welcome.

- All 20 instruments are there from the start. While your own studio is empty, the red door leads here. The switch above the room goes to your own studio and back, also while yours is empty.
- **Room** has an instrument on every pad, and a tap plays a phrase, always. **Play** has seven notes of the instrument in hand. **Arp** plays the pads you hold in turn, in your tempo.
- The knobs are those of the Simple Touch [without a game](#without-the-game), and all scales are free. When you leave, the game gets its own scale and sound back.
- **Sound input** takes the microphone, a sound file or one of the **Loops**: drums, chords, a melody, electro, techno or a texture, each with its tempo. Input is its level. Exciter lets it shake strings tuned to your notes. Use headphones with the microphone.
- It runs on the sound engine of the game, so it also works offline, except for the loops. [The standalone page](#standalone-in-the-browser) runs the real firmware instead.

## Leaderboard

A few seconds after you open the parcel, the game shows the points of your order and offers to put it on the leaderboard under a nickname. Close it to skip that: **Submit score** opens it again until the next order. The lists are also in the Menu and on the page of the bug hunt, for this week and all time.

- **Best order of the week:** the most points for one order. Only your best one counts, so playing more does not add up.
- **Best round of the week:** the same for one round of the bug hunt.
- **Pinball score of the week:** the highest score on the pinball table in the playground. Nobody adds or takes points.
- **Employee of the week:** whoever sorted the most parcels in clean loads. A new week starts on Monday, 00:00 UTC.
- **Nerd of the week:** most points for pull requests in the bug hunt. A tie goes to fewer pull requests.
- **Patron of the week:** most cones donated to open source, by hiring a developer in the bug hunt.
- **What counts:** orders that end with a profit. Loads by the creatures and mixed loads do not count. Donated cones count up to the profit of the orders you submitted.
- **Scoreboard:** the display on the wall of your studio shows the three best orders of the week, yours in green. Tap it to open the leaderboard. It stays empty until your first score is in.
- **Bug hunt:** pull requests and donations wait until you submit them. Once you have a nickname, they go on the lists by themselves when you press **Submit PR**, and the card after the round says so.
- **Everybody together:** below the list, how much all players did this week or in all time. It adds up submitted scores, without names.
- **Count my visits:** a box in the intro, in the Menu and below every page. Tick it, and your visits, finished stages and bug hunt rounds add 1 to totals that everybody can see, without who you are. Without it, nothing is sent.
- **Share card:** a pixel picture of your title or your parcels.
- **Your data:** your nickname and totals are public. **Remove me from the leaderboard** deletes them. The nickname belongs to the browser you made it in, or to your Discord account when you [sign in](#take-your-game-with-you). The [privacy page](https://jonwaterschoot.github.io/parceltouch/privacy.html) says what is kept.

### Points for an order

| Per stage | Points | How |
|---|---|---|
| On time | 100 | 25 off for each extra day late, and for each parcel thrown out |
| Moves | 60 | All of them up to the usual number for that stage, and none at twice that. A hint counts as a move |
| Clean loads | 40 | The share of loads with one kind and one label |

- That makes 1000 for the five stages. A stage in which the creatures helped gives nothing.
- Time does not count, and undo and restarting a stage are free.
- **Ask the customer** is a gamble: their answer adds or takes up to 50 points. You can ask once per order, before you submit it, and it stays.

### Points for a round of the bug hunt

| Per round | Points | How |
|---|---|---|
| Features left alone | 400 | 50 off for each feature you hit |
| No bugs got away | 200 | 20 off for each one that did |
| Quick hits | 200 | Fewer beats between a bug showing up and your hit. A wrong hit counts as slow |
| First ducks | 200 | 50 for each bug hit with the first duck |

- These are for the list of best rounds. Nerd of the week still adds up the points of the pull requests, with the tempo.
- **Ask for a review**, `R` or P10, before you submit: a developer adds or takes up to 50 points.

[Add a game to the leaderboard](doc/new-game.md) has the steps for the next game. How the server works and what it keeps is in [server/README.md](server/README.md). The game finds the server at the address in `js/ranks.js`.

## Take your game with you

The game is kept in your browser, on that device, after every move. It is not a cookie, but the browser's own storage. Clearing the data of the browser erases it, and Safari may do so when you stay away for a week or more. **How far you are** tells where yours is kept. There are two ways to go on in another one.

**Sign in with Discord** keeps your runs, scales, studio, nickname and scores online. The button is in the Menu, in the intro, and in the leaderboard after you submit a score. Sign in on another device and they are there. The game is saved online within a minute after a change, and when you leave the page. When two browsers both went on without the other, you choose which game stays. Scores of both are added up. **Sign out** leaves the game in the browser, and **Delete my online data** removes everything from the server.

**Save my game** in the Menu writes it to `parceltouch-save.json`, with your runs, scales, studio and nickname. **Open my game** puts it in another browser, in place of the game there. After that the two go their own way: save again to take the newest one along. Whoever has the file can play under your nickname.

## Costs

Every run starts 1 day late. Reset full game in the Menu erases stages, cones, scales, best score and the studio. Nothing depends on a clock. Prices and days are in `COST` at the top of `js/rules.js`.

## Files

| File | Holds |
|---|---|
| `js/rules.js` | Puzzle rules. Replace with `levels.js` to change the puzzle |
| `js/levels.js` | Stages as text: the parcels and rack sizes that every order shuffles |
| `js/game.js` | Commands in, events out |
| `js/solver.js` | Finds a solution, for hints and tests |
| `js/deal.js` | Lays out the parcels anew for each order, and picks how hard they are |
| `js/score.js` | What a finished order is worth on the leaderboard |
| `js/best.js` | The best runs of each game: points, lists, and what customers and developers say |
| `js/progress.js`, `js/far.js` | How far you are: the estimate, and its window |
| `js/transfer.js` | Save my game and Open my game |
| `js/login.js`, `privacy.html` | Sign in with Discord, the online copy of the game, and what is kept |
| `js/ranks.js` | The leaderboard window |
| `js/card.js` | Draws the share card, in the game and on the server |
| `server/`, `wrangler.toml` | The leaderboard server on Cloudflare, [how to put it online](server/README.md) |
| `js/art.js` | Sprites, colours, background. Replace to change the look |
| `js/studio.js` | The front door, the studio and the instruments in the parcel |
| `js/tape.js` | The tape recorder in both studios |
| `js/trim.js` | The window that trims and fades the tape |
| `js/friend.js` | The controls of your friend's studio |
| `js/collection.js` | Which instruments come, in what order, and where they stand |
| `js/band.js` | What the other instruments play along in the studio |
| `js/scales.js` | Scales and their prices |
| `shop.html`, `shop.css`, `js/shop.js` | The shop, where cones are traded for scales and things for the studio |
| `engine/` | Sound engine in C++: voices, melody, loops, echo, compressor. [How to build it](engine/README.md) |
| `js/sound.js` | Tells the engine what happens in the game |
| `js/engine-wasm.js` | The engine for the browser, built from `engine/`. Do not edit |
| `playground.html`, `playground.css`, `js/playground.js` | The playground: a room with every small level, to play one without the rest |
| `bugs.html`, `bugs.css`, `js/bugs.js`, `js/hunt.js` | The bug hunt: page, rules of a round, and its drawing and controls |
| `js/throw.js`, `js/yard.js`, `yard.css` | The rubber ducks: how they fly, and their drawing. For the bug hunt and between two stages |
| `js/shifts.js`, `js/play-shifts.js`, `js/online.js` | The day and night shift of the warehouse duel: rules, link and bot, its part of the page, and matches with other players |
| `duel.html`, `duel.css`, `js/duel.js`, `js/warehouse.js`, `js/play-duel.js` | The warehouse duel, a level of the playground: page, rules and bot, drawing, and controls |
| `pinball.html`, `pinball.css`, `js/pinball.js`, `js/hop.js` | The pinball table, a level of the playground: page, rules, and rules of the two minigames on the LED panel |
| `js/cabinet.js`, `js/dots.js`, `js/play-pinball.js` | Drawing of the table and of the LED panel, and the controls |
| `js/beat.js` | Beat my score: a pinball score as a link and as a picture |
| `js/ducks.js` | The ducks between two stages of the parcel game: texts, sounds and keys |
| `js/critters.js` | Draws the creatures of the bug hunt |
| `js/oled.js` | Tells the optional OLED of a Simple Touch what to show, and reads its screen for the standalone page |
| `js/board.js`, `js/panel.js` | Picture of the Simple Touch, and how you touch it. Used by both pages |
| `js/device.js`, `js/midi.js` | What its controls do in the game, USB MIDI |
| `standalone.html`, `standalone.css`, `js/standalone.js` | The standalone page |
| `js/firmware.js` | Loads the browser build of the firmware and passes on what you touch |
| `js/simple-touch-web.js` | Runs that build. Copied from [simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web), do not edit |
| `firmware/` | Firmware for the Daisy Seed, [how to build it](firmware/README.md) |
| `simple-touch-labels.json` | Control labels and MIDI numbers for the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/) |
| `img/drawing.svg` | The pixel art Simple Touch for that library, drawn from `js/board.js` by `npm run panel`. Do not edit |
| `favicon.ico` | The owl in the browser tab, drawn by `npm run icon`. Do not edit |
| `img/*.png` | The pictures in this README and the social preview. Taken by `npm run pictures` from `tools/pictures.html` |
| `js/count.js` | Count my visits: the box, and what it sends when it is ticked |
| `js/places.js` | The switch between the pages in the header, and the Menu, on every page |
| `js/full.js` | The full screen button on Android |
| `js/turns.js` | The online duels that wait for you: the number on the Menu button, and the row in the playground |
| `js/intro.js` | The intro. Its text is in `index.html`, its picture in `js/art.js` |
| `js/autoplay.js` | Times the creatures to the beat |
| `js/music.js` | Endless autoplay: from sorting to the bug hunt and back, and keeping the screen on |
| `js/desk.js`, `desk.css` | The owl's desk in endless autoplay |
| `js/launch.js` | The window that asks first when the computer or the steel door in the studio leads somewhere else |
| `js/view.js`, `js/menu.js`, `js/input.js`, `js/main.js` | Screen, the scales and reset in the Menu, pointer and keyboard, startup |

`rules.js`, `solver.js`, `deal.js`, `levels.js`, `scales.js`, `collection.js`, `progress.js`, `band.js`, `bugs.js`, `throw.js` and `game.js` make no browser calls. State is small integers, ready to port to C++. Cones are the exception: they move in steps of 0.5, so count half cones there.

A controller calls the same commands as the keyboard. No stage has more than 8 racks and vehicles, so each has its own pad on the Simple Touch. Try it in the browser console:

```js
PT.game.send('press', 0)   // rack 1
PT.game.send('push', 1)    // rack 2
PT.game.send('undo')
```

## Versions and plans

- [Changelog](CHANGELOG.md): what changed, and when to flash the firmware again.
- [Roadmap](ROADMAP.md): what is being worked on and what may come later.
- [Update checklist](doc/updating.md): what to check with every change and every new version.

## Links

| Link | What it is |
|---|---|
| [Synthux Academy](https://www.synthux.academy/) | Makers of the Simple Touch. Their code is on [GitHub](https://github.com/Synthux-Academy) |
| [Simple Touch labels](https://jonwaterschoot.github.io/simple-touch-labels/) | My control maps and manuals, with a designer for your own. Unofficial, [source](https://github.com/jonwaterschoot/simple-touch-labels) |
| [simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web) | My project to run Simple Touch firmware in a browser. The standalone page uses it |

## Licence and credits

MIT, see [LICENSE](LICENSE). The firmware reads the controls with code from [TouchMIDI](https://github.com/Synthux-Academy/TouchMIDI) by Synthux Academy (MIT). Its `.bin` also contains [libDaisy](https://github.com/Synthux-Academy/libDaisy) and [DaisySP](https://github.com/electro-smith/DaisySP) (MIT), and the STM32 libraries that come with libDaisy, under their own licences.

Pad outlines and control places come from my [simple-touch-labels](https://github.com/jonwaterschoot/simple-touch-labels), traced there from the panel drawing by Roey Tsemah / Synthux Academy, adapted by Fabio Bartali. All rights to the original Simple Touch panel artwork and hardware design remain with Roey Tsemah / Synthux Academy.

The loops for the sound input are my own, from [simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web/tree/main/demo/loops).

The fonts are [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [DM Mono](https://fonts.google.com/specimen/DM+Mono), both under the SIL Open Font License.

The owl and the other creatures are drawn after my own photos.

The Audrey III, Simple Touch and Spotykach in the studio are fan drawings of instruments by Synthux Academy. All rights to the originals remain with their makers.

## Made with an LLM

I made this with Claude, Anthropic's LLM. It wrote most of the code and text, and is co-author on the commits. The idea, the visual world and the choices are mine, and I test the firmware on my own Simple Touch.

## Run it locally

Needs [Node.js](https://nodejs.org/), and nothing from npm except for the leaderboard server. Works offline.

| Command | Function |
|---|---|
| `npm run dev` | Serves the game at http://localhost:8080. Reload after an edit |
| `npm test` | Runs the tests below |
| `npm run board` | Runs the leaderboard server on this computer. Downloads Wrangler, needs internet |
| `npm run board:deploy` | Puts it online, see [server/README.md](server/README.md) |
| `npm run board:test` | Posts a test of the titles to Discord. Asks for the webhook address |
| `npm run board:clean` | Deletes posts of the webhook from Discord, such as old tests. Asks for the webhook address and the links of the posts |
| `npm run engine` | Builds the sound engine for the browser. Needs clang, see [engine/README.md](engine/README.md) |
| `npm run panel` | Draws `img/drawing.svg` |
| `npm run icon` | Draws `favicon.ico` |
| `npm run pictures` | Takes the pictures in `img/`. Needs Chrome or Chromium, and internet |
| `npm run flash:check` | Lists a Daisy in DFU mode |
| `npm run flash` | Writes the firmware. Needs `dfu-util` and a Daisy in DFU mode |

`npm run flash` overwrites the program in the Daisy's internal flash, and the Daisy bootloader if there is one.

## Test

```
npm test
```

`test/levels.test.js` fails when a stage or one of its shuffled layouts cannot be finished, or when hints cannot repair a messy game. Run it after every change to `levels.js` or `rules.js`.

`test/sound.test.js` fails when a sound is missing or clips, or when `js/engine-wasm.js` is older than `engine/`.

`test/server.test.mjs` fails when the leaderboard server counts an order differently from the game, or accepts a made-up one.

Every push to `main` runs the tests and then publishes the game to GitHub Pages.
