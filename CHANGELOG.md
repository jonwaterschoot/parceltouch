# Changelog

Newest first. The game and the controller firmware share one version number, explained in the [update checklist](doc/updating.md#version-numbers). A version that needs new firmware on the Daisy says **Flash again**.

## Unreleased

**Flash again** for the drum machine on P09 and the silent change of instrument on P00 without a game, and to hear the pinball table from the Simple Touch. With older firmware P09 does nothing in Room and P00 nothing in Play, and the drums sound from the computer. Everything else works as before with older firmware.

### Game

- Added **Show Simple Touch** at the right edge of the game after you hide the drawn Simple Touch. Before, only the Menu brought it back.
- Added a shop, with its own page in the header and the Menu. The scales moved there from the Menu, each with a picture of its notes. Hearing them is free, and the game plays in the one you trade for. The Menu still switches between the scales you own.
- Added things for your studio to the shop: speakers, a subwoofer, a fridge, soundproofing and three colours of paint, for 5 to 10 cones. The pictures show them in your own room. Once yours, they go away and come back for free.
- Added a **Pinball table** to the shop, for 40 cones. It stands in your studio, and a tap on it asks before it opens the game. Your friend already has one. The playground keeps its table, for free.
- Added four carpets to the shop, for 6 cones each: moss, brain, piano and checkered. One lies in front of the workbench at a time.
- Added a world outside the studio windows, also at your friend's: day and night in 4 minutes, cars and vans, an owl with a parcel, and creatures that stop to look in. With reduced motion set on the device it stands still.
- Fixed the moon that hung in every window of the studio. There is one now, and it moves from window to window.
- Added a bigger studio: three times 4 metres more, for 12, 16 and 20 cones. The first adds places for 9 instruments, the next two for 6 each. Instruments that went to a friend because the room was full come back.
- Added a reel-to-reel **tape recorder** to both studios, also on a phone. Tap it beside the rug, or press `T`. It records up to 4 minutes of what you play, with the band and the sound input. Record goes on where the tape stopped. While it records, only a small **Stop** with the time is left on screen. Save makes a WAV file, and a phone can share it too.
- Added **Edit** to the tape recorder: trim the start and end, and fade in or out. The tape itself stays whole. **Open in the WAV Builder** opens it there for more, without saving it first.
- Added the room in full height, in both studios: the arrows in the corner of the room, or `V`. While the tape runs, **Stop** stays in view.
- Changed picking an instrument in the studio: it makes no sound, so you can do it while you record. **Tone when you choose an instrument** in the Menu turns the sound on. At your friend's, Room still plays a phrase for every tap.
- Fixed the texts below the studio after an order on a phone: long ones ran under the room and over the pads.
- Added **Studio** to the header. Both studios now have the whole page, without the stages, days and cones, and their own address.
- Removed **Back to stage** from the studios. The steel door, **Parcels** in the header or Menu, and `D` lead back.
- Added zoom to both studios on touch screens: pinch with two fingers, or press + and −, up to 4 times. One finger moves the room around.
- Fixed the numbers of the waiting stages: they were cut off in red above the line.
- Added a steel door to both studios, **Go to work**. It leads to the parcels: the stage that waits, or a new order once your parcel is open.
- Changed the computer in the studio: it asks before it opens the bug hunt. The new door asks too, and says when your last score is not on the leaderboard yet.
- Changed the place of the modular synth in the studio. It is smaller now, with the keyboard on top, to make room for the door.
- Removed **Play bug hunt** above the studio. The computer in the room, the header and the Menu open the bug hunt.
- Added why there is only one scale at first: next to the Simple Touch when you turn the Scale knob, in the Menu and in the shop.
- Added who is signed in with Discord, at the top of the Menu on every page. Without signing in it says that your game is only in this browser.
- Changed **Your game online** to **Discord and online copy**, in the Menu and in its window.
- Added **Challenge a player** to the Menu. When it is your turn in an online duel, the Menu button shows a number on every page.
- Changed **Menu**: it is now the same on every page. **My studio**, **Friend's studio**, **How far you are**, **Leaderboard**, **Sign in with Discord** and **About this game** were only in the Menu of the parcel game. **Scales, game file and reset** on the other pages opens that part of the Menu there.
- Fixed high scores on the leaderboard: a pinball score above 99,999 ran out of its row.
- Fixed the score after a pinball game and the points of an order: they are in clearer digits, because a 5 looked like an 8.
- Fixed new versions that arrived in parts: for 10 minutes after an update, a reload could show the new page with old scripts, with an empty box above the studio and buttons that did nothing. A reload now brings all of it.
- Changed the name of **Game** in the header to **Parcels**, now that it is not the only game.
- Changed the order of the pages in the header and the Menu: the games first, then the shop and Standalone, a little apart.
- Added the **Drum machine**, the seventh instrument: kick, snare, rimshot, clap, two hi-hats and a cowbell. It is in the seventh parcel, at your friend's and on P09 of a Simple Touch without a game.
- Changed the instruments after the sixth parcel: the drum machine comes first, and everything after it moves one place. A studio with seven or more shows the drum machine as the seventh.
- Changed the names of the instruments on the OLED in Room to two letters, so that seven fit. Below them is the full name of the last one you tapped.
- Changed the line that there is nothing to buy, now that there is a shop: nothing costs real money.
- Added **Loops** to the sound input, in your friend's studio and on the standalone page: drums, chords, drums with chords, a melody, electro, techno and a texture to play through the instruments, without a file of your own. They need an internet connection.
- Fixed the sound input when you quickly chose two things after each other: both could go on playing.
- Added **−** and **+** beside the tempo slider, in the parcel game, both studios and the bug hunt: a tap is one beat per minute, and holding goes on. The slider now stops at every number, not every fourth.
- Fixed the racks on a big screen: they stand in one row where they fit, and the parcels, vehicles and houses grow with the window. Before, they stood in a small block in the middle.

### Simple Touch

- Added **P00** in Play without a game: the next instrument, without a sound. Before, only Room changed the instrument, always with a phrase. Notes you hold go on. The standalone page has it too, as **Next** or the key `N`.

### Playground

- Added the **Warehouse duel**, a first version: two employees take turns throwing a rubber duck at each other, on one wide screen. For two players, or against a bot. Three hits win.
- Added racks and pallets that break in the duel: parcels fall, gaps open up to throw through, and a rack that has lost too much goes over. Every parcel adds to the delay of who threw, and at 21 days the owl sends them home. The faders of a Simple Touch aim, and P08 or P09 throws.
- Added more in the way in the duel: a roof where a duck can get stuck, lamps that swing with their light when you hit them, and a sky crane that rides around and takes parcels away.
- Changed where the two stand in the duel: somewhere else after every hit, so the same aim does not hit twice in a row. This also works with the faders of a Simple Touch, which stay where they are.
- Changed the outer walls in the duel: a duck drops down along them, and no longer bounces onto somebody.
- Changed the bot in the duel: its hand is steadier.
- Added the **Day and night shift** to the duel, a first version, for two who are not there at the same time. You stack your own warehouse and leave three cardboard copies of yourself behind. The other throws five ducks at them, stacks theirs, and sends a link back. Their throws are on a video tape, which you can play, pause and wind before your own turn. It can also be played on one screen, or against the bot.
- Changed the start of the duel to three choices: **Against the bot**, **Two players** on this screen, and **Challenge a player** online. The day and night shift is how you play a challenge, and you can try it against the bot there. New matches by link without Discord are gone. Links that were already sent still work.
- Added **Anyone may join** to **Challenge a player**: your duel is then at the top of the playground, with your nickname, until somebody joins. Everybody can see it there. Joining needs Discord. Duels that are going on stay between the two players.
- Added your online duels at the top of the playground: one tap opens the one where it is your turn.
- Changed the cards of the duel on a phone: they get the whole page, below the picture, and Throw stays away until there is something to throw.
- Added **Parcel pinball**: two flippers, a ramp, three heads that bounce and three labels to hit. Arrow keys, a tap on a half of the table, or P08 and P09.
- Added the parcel run on the LED panel above the table: three ramps start it, also with other shots in between. A catch over the ramp holds the ball, the right flipper makes the owl jump, and the left one makes it crouch. Sixteen things stand or hang in the way, and it gets faster. After every parcel you deliver, the next run is a bit faster too.
- Added the **Delivery round**, a second minigame on the LED panel that takes turns with the parcel run: steer a van through a street with three lanes, seen from above. Left is up, right is down, and it stays in its lane.
- Added the LED panel of the pinball table to the OLED of a Simple Touch: score, messages, the owl with the package and the parcel run. With firmware 0.6.0 or older it says Bug hunt.
- Added a pocket at the end of a small ramp: three balls in it start multiball, with three balls on the table until one is left. In multiball every ball in the pocket is a bonus, and the fourth sends one more onto the table.
- Added extra balls: in multiball the owl pushes a package one stage further for every ramp, and at the fourth it bursts into an extra ball. At most three per game.
- Added a ball save: a ball you lose in its first 10 seconds comes back by itself, while the green light between the flippers is on.
- Added a **precision launch** to pinball: one of five pads along the top is lit, and a ball that drops right there gets 2,500 points. The arrows in the lane show how hard you shoot.
- Added a **magnet** in the middle of the pinball table: turn the three pads at the right wall gold to switch it on. It bends the way of a ball and holds one that rolls over its centre.
- Added a **Heavy parcel** to pinball: catch a ball with one upper flipper, keep holding, and tap the other side fast to hold it longer. At 6 seconds it is lifted, for 10,000 points. The owl on the LED panel lifts along.
- Added tired arms to the upper flippers: they stay up for 2 seconds at most, and turn red before they let go.
- Added a small kicking post to each side exit of the pinball table. Gates shut the exits only while the magnet is gold or holds a ball.
- Added a fourth head to the pinball table, a log under the ramp. Heads squeeze when they are hit, and stand so that a ball can stay between them for a while.
- Changed the ball save in pinball: once per light, 6 seconds after a launch and 8 after all three labels. Two balls in multiball, and none while both balls roll for the jackpot.
- Changed the pinball table: the labels and the right wall pads are higher, the orange ramp is shorter with room to shoot past it, and a lip keeps shots from the lower flippers out of overtime.
- Added a goal for two balls: while the magnet holds one, launch the second and hit the four heads and the three labels to free it. Then one ball on the ramp and one in the stock is the jackpot, 15,000 points each time. The ramp keeps its ball, marked **HOLD**, and a second one bumps into it and rolls back. It needs a new deploy of the server.
- Added a second pair of flippers, a back pocket and a second ramp to the upper half of the pinball table. The pair moves with the lower flippers. The heads moved up. A ball can also pass at the left of the pink pocket and come down over the heads.
- Added **Overtime**: every trip over the green ramp adds 2,500 points to a pot, paid when you lose the ball. The ramp lands on the orange one.
- Added **Toilet break**, the back pocket. The third break brings management with three chores: both ramps and the stock. Done, the pot pays double and 12,000 points on top. Lose the ball first, and it is the doctor and no overtime pay.
- Added a pipe from the pink pocket to the toilet, while the magnet is on. That also counts as a break.
- Changed the name of the pink pocket to **Stock**.
- Changed the pink pocket and the orange ramp: both are narrower, so harder to hit.
- Added a choice of sounds to pinball, also during a game: **Music**, **Minimal** with only the table and its drums, or **Off**. The page remembers it.
- Added **Beat my score** after a game of pinball: a link and a picture with your best score, ramps, parcels, multiballs and extra balls. Whoever opens the link sees the score to beat, and the LED panel tells when it is beaten.
- Added shaking the table, with every other pad except P01, or `A`, `W` and `D`. Each shake crushes the sound for a moment. Four quick ones tilt the table until the next ball, and in multiball it takes seven.
- Added **Shifts online** to the duel: sign in with Discord and challenge another player by nickname, or anyone with a link. Play your visit when you have time. If you tick the box, a message in the Discord channel tags you when it is your turn.

### Leaderboard

- Added points for an order, at most 1000: 500 for being on time, 300 for few moves and 200 for clean loads. Time does not count.
- Added the lists **Best order** and **Best round**, for the parcel game and the bug hunt, with a title of the week each. Only your best one counts. Orders and rounds from before this version are not on them.
- Added the list **Pinball**, for the highest score on the pinball table, with a title of the week. It needs a new deploy of the server.
- Added **Ask the customer**: a survey after the order that adds or takes up to 50 points. Once per order, and there is no way back.
- Added an offer to submit your score, by itself after you open the parcel. Nothing is sent until you press **Submit**.
- Added a scoreboard to your studio: a display with the three best orders of the week, which opens the leaderboard.
- Added **Sign in with Discord** to the intro, to go on with your game on a new phone, and to the leaderboard after you submit a score. It works from the bug hunt too, and brings you back there. Playing without it stays as it was.
- Added **Everybody together** at the bottom of the leaderboard, in both games: the players, orders, parcels and pull requests of this week and all time. It adds up submitted scores, without names. Just playing still sends nothing.
- Added **Count my visits**: a box in the intro, in the Menu and below every page, to help Jon see how many people play. It is empty until you tick it. A visit, a finished stage or a bug hunt round then adds 1 to the totals below the leaderboard, without who you are. Untick it to stop.

### Bug hunt

- Added a score for each round, at most 1000: 400 for leaving features alone, 200 when no bug gets away, 200 for quick hits and 200 for first ducks. The tempo does not count in it. The points for Nerd of the week stay as they were.
- Added **Ask for a review**, before you submit: a developer adds or takes up to 50 points of that score. Also `R`, and P10 on the Simple Touch.
- Added a timer line above the creatures: it shows how long they stay, and turns red just before they leave. They stay shorter towards the end of a commit and in later releases. A bug that gets away costs no points, and the card at the end of the round counts them. The rubber ducks have no time limit.

## 0.6.0 (2026-12-30)

**Flash again** for autoplay without a game, and for the names of S31 to S34 on the owl's desk. With older firmware P10 and P11 together only open the audio input, and the OLED names S31 "Tone" in endless autoplay. Everything else works as before with older firmware.

### Game

- Changed the track at the top: it shows all nine steps of an order, with the rubber ducks between the stages. The green line and the owl follow what you did, and the owl reaches a number only when that stage begins. The button below it names the step, such as **Step 4 of 9**.
- Added where your game is kept: in this browser after every move, and also online when you signed in with Discord. **How far you are** tells it, with a button to sign in. The intro and the end of each stage mention it too.
- Changed the layouts: they get trickier with each order you finish, up to the fifth. Before, a stage could be very easy or very hard by chance. The first order stays the gentlest.
- Changed the loading dock: two docks, each with a line of vehicles. The one in front shows the load it wants, and the ones behind it show what comes next. There are 20 parcels instead of 15. An order in progress keeps the dock it had.
- Added **Endless autoplay** to the parcel game and the bug hunt: it plays on by itself, as music, also behind another tab. The creatures sort an order, and the cones they earn hire a developer for three or four rounds of the bug hunt. Then they sort again. It has its own cones, and your own game waits as you left it. **Autoplay** for one stage and hiring a developer stay as they were.
- Added the owl's desk to **Endless autoplay**, in both games: the owl turns filter, length, drift and grit, and plays instruments of the studio. Drag a knob or tap the notes to play along. The owl leaves only that to you, and takes it back after four bars.
- Added the Simple Touch to the owl's desk: P03 to P09 are its notes, P00 the other instrument, and S31 to S34 filter, length, drift and grit. P10 takes over the sorting.
- Fixed the tempo slider of the parcel game after a reload: it stood at 100 when the tempo was higher.
- Fixed the playground saying that autoplay pays half: there are no cones to earn there.
- Changed the end of the ducks between two stages: a card says that all bugs are caught, with a large button to the next stage.

### Simple Touch

- Added autoplay without a game: hold P10 and P11 together for 2 seconds. The LED flashes five times, a short tune sounds, and the owl plays loops, phrases and its four knobs. Play along on any pad or knob. Hold both again to stop: two slow flashes and the tune downwards. A game that connects also stops it.
- Added the same autoplay to the standalone page: hold Input and Exciter for 2 seconds, or the keys `I` and `E`.

### Bug hunt

- Changed the end of a round: the card says whether your points are on the leaderboard, under which nickname, and with which total and place this week. Before, they were sent without a word. When sending fails it says so, and **Submit again** is there.
- Added the two creatures of the parcel game to rounds by a hired developer: they throw parcels at the bugs.
- Added **Stop here** next to **Next round**: a last card with the rounds and points of this visit. The cards also show which of the five rounds of a release you are in.
- Fixed the blue flash over the whole playing field on Android phones when you tap a pad, a side or the ducks.

## 0.5.0 (2026-12-29)

**Flash again** for the rubber ducks and the bug hunt. With older firmware the filter and grit of the ducks are missing when the sound comes from the Simple Touch, and the OLED names S31 to S34 after the creatures. Everything else works as before with older firmware.

### Game

- Added rubber ducks between two stages, so an order is not only sorting: three bugs sit on the boxes, and the owl throws ducks at them. It costs and earns nothing, and **Skip the ducks** goes on. Before the delivery route it is windy.
- Added aiming with the faders of the Simple Touch: S36 for direction, S37 for force, and P08 or P09 to throw. On a phone, drag to aim and press **Throw**. The arrow keys and the space bar work too. A dotted line shows only the start of the way. Aiming also changes the sound: direction is a filter, force is grit and echo.
- Added stacking packed boxes: move a packed box onto another one, and its rack is free to use again. A rack holds two boxes, of any kind. Before, a packed box kept its rack until the end of the stage. A game in progress goes on.
- Added a new layout for each order: the parcels start in other places and the delivery route changes. Every layout can be finished without delay or costs. **Restart stage** and undo keep the layout, and a saved game keeps the stages it had already opened.
- Added **How far you are**: the button above the racks shows about how many minutes of sorting are left. It opens a summary of the stages, the instruments in your studio and the bug hunt, and is in the Menu too. The minutes come from the moves that are left. There is still no clock.
- Fixed the way out of your studio after you open the parcel: **Friend's studio** is there too. **Back to your studio** brings you back, with **Order again** as you left it.

### Bug hunt

- Added a first version of the bug hunt, on its own page. Open it with **Play bug hunt** in the Menu or above the studio, or with the computer in both studios. Find the bug among the features and hit its place, with a pad, a tap or the keys `3` to `9`.
- Each round is one pretend pull request with four commits: left or right on P08 and P09, then rubber ducks, then a crowd of look-alikes where the bug has one small detail wrong, then all pads from P03 to P09. Five pull requests make a release. From the second release on, the ducks fly in the wind.
- A pull request gives 4 points, up to twice as many at a higher tempo. A real Simple Touch adds 1, and so does hitting at least 3 bugs with the first duck. Each feature hit by mistake glitches and takes 1 off.
- Added a developer for hire: for 4 cones earned in the parcel game, the round plays by itself. It gives no points and counts as a donation to open source. The first 15 cones stay with the depot.
- Added effects: S31 to S34 set the tone, length, drift and grit of all sounds.

### Playground

- Added a playground: a room where you pick one small level and play it right away. It has the five parcel stages, three parts of the bug hunt, and the ducks with and without wind. Open it with **Playground** in the header or **Pick one level** in the Menu. Your own game stays as it is, and the playground gives no cones, points or place on the leaderboard.

### Leaderboard and saved games

- Added a leaderboard, with lists for this week and all time in the Menu. **Submit score** after you open the parcel adds your order. Whoever sorts the most parcels in clean loads, in orders with a profit, is Employee of the week. An order that began before this version cannot be submitted.
- Added two lists for the bug hunt: Nerd of the week for the most points, and Patron of the week for the most cones donated to open source. Donated cones count up to the profit of the orders you submitted.
- Added a share card: a pixel picture of your title or your parcels, to save or share. The titles of the week can also be posted to Discord every Monday, in one message with one picture.
- Added **Save my game** and **Open my game** to the Menu: one file with your runs and nickname, to go on in another browser. Opening it replaces the game there.
- Added **Sign in with Discord** to the Menu: your game, nickname and scores are kept online, so you can go on in another browser. Without it everything works as before. **Delete my online data** removes all of it. What is kept is on the new [privacy page](https://jonwaterschoot.github.io/parceltouch/privacy.html).

### All pages

- Changed **Menu**: it is now at the top right of every page and stays there, also in the studio. It starts with what you can play. On a phone that replaces the switch in the header. `M` opens it.
- Changed the header: it is as wide as the page, with the Simple Touch below it, and its buttons stay in the same place when you switch pages.
- Added **Install firmware** to the Menu, to the text below the game and beside the drawn Simple Touch: it opens ParcelTouch in the Simple Touch library, where **Upload to device** installs the latest release.

### Simple Touch

- Added a filter and grit over everything to the sound engine, also over the loops and the echo. The ducks use them.
- Added screens for the bug hunt and the ducks to the OLED, with the direction and force of your throw.

### Working on the code

- Added a second way to run the sound engine, for pages where the browser does not allow the first.

## 0.4.0 (2026-12-28)

**Flash again** to hear the studio's notes from the Simple Touch, for the cone sign on the OLED, and for the owl at startup. With older firmware the notes sound from the computer, and the OLED still shows a euro sign. Your friend's studio needs it too, for the volume and the names on the OLED.

### Game

- Changed the money from euros to cones, with their own sign. They only exist in the game, and the intro, the Menu and the text below the game say that there is nothing to buy. Prices and saved games stay the same.
- Changed the story: you help out at the depot while your own order is stuck there.
- Added your friend's studio, to play all instruments without playing the game first. Your friend has an unlimited budget and every toy, delivered before yours. Get in with **Skip the game** in the intro, the Menu, `F`, or the red door while you have no instruments yet.
- Added a switch above the room, **My studio** and **Friend's studio**, to walk from one to the other, also while yours is still empty. `F` does the same.
- Added the controls of the standalone mode there: Room, Play and Arp, hold and order, echo, tone, length, drift, grit, volume, a sound input with exciter, and every scale for free. They stay in that room: your game keeps its own scale and sound.
- Added playing the instruments in the studio: pick one and play its seven notes in three octaves, with the sounds of the standalone mode. Hold a note of the Audrey III or the Spotykach and it goes on.
- Added a band in the studio: the other instruments take turns playing along, in your tempo and scale. **Band** turns them off, so that only you play.
- Changed `1` to `7` and the pads P03 to P09 in the studio: they play notes. `←` and `→`, or P00, pick another instrument.
- Changed the music in the studio: the band replaces the loops of the stage, which come back when you leave.
- Fixed Autoplay finishing the whole stage in a blink when no loop was playing yet. The creatures now keep your tempo from the first parcel.
- Added a full screen button on Android, in the game and on the standalone page. iPhones do not allow it.
- Added the owl as the icon in the browser tab, for the game and the standalone page.

### Standalone

- Changed the page on a phone that shows a real Simple Touch: the big screen and the whole Simple Touch fit in one view, with the instrument between the knobs. The names of the faders stay inside the frame.
- Changed the firmware on the page to the newest build: the screen starts with the owl and its parcel.

### Simple Touch

- Added a start for the OLED: the owl pulls a parcel across the screen and reveals the name ParcelTouch. Touch a pad or move a control to skip it.

### Simple Touch library

- Added ParcelTouch to the [Synthux community directory](https://synthux-academy.github.io/community-instruments/), and so to the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/). A listing, not an endorsement by Synthux.

## 0.3.0 (2026-12-27)

**Flash again** to use your phone as the screen, to hold notes of the Audrey III, and for the new Spotykach and the knobs S31 to S34 without a game. On older firmware held notes fade out, and those knobs each change one voice only. The new audio input and faders need it too.

### Standalone

- Added a standalone page: **Standalone** at the top swaps the game for a playable Simple Touch in the middle of the screen, with the real firmware, the OLED and the instruments. Your game waits as you left it.
- Added a light vibration when you touch a pad on an Android phone. Fixed the whole Simple Touch turning blue and the phone's own vibration when you hold a pad.
- Added a sound input to the standalone page: the microphone, or a sound file that goes round.
- Added your phone or computer as the screen of a real Simple Touch: connect it by USB and press **My Simple Touch**. The page shows what an OLED would show, full screen if you like, and follows the pads, knobs and switches. The Simple Touch keeps playing by itself, and does not need an OLED.
- Added a hint for iPhones and iPads, which cannot connect: use Chrome on a PC or Mac.

### Simple Touch

- Added holding notes of the Audrey III, in Play without a game: the feedback goes on until you let go, and slowly turns wilder. At most four notes sound together, a fifth makes the oldest fade out.
- Changed S31 to S34 without a game: Tone, Length, Drift and Grit, the same on every instrument. With the game they still set the tone of one voice each.
- Added the audio input without a game: outside sound goes through Echo, Tone, Length, Drift and Grit. Hold P10 and move the left fader for its level.
- Added an exciter: outside sound shakes strings tuned to the notes you play, and drives the Audrey III wilder. Hold P11 and move the left fader.
- Changed the faders without a game: left is the volume, right the tempo. With the game they stay tempo and loops.
- Changed P10 and P11 without a game: they no longer pick the instrument. Room does.
- Changed the Spotykach: a loop of slices in the tempo, some backwards, that goes on while you hold a pad. Drift adds random slices, octaves and grains. Its noise is soft, and different each time.
- Fixed the Simple Touch instrument being too loud and distorting when notes overlap. The guitar and the low drums are softer too, and the compressor reacts before a peak instead of after it.
- Added the name ParcelTouch, the owl and a tree creature to the pixel art Simple Touch in the Simple Touch library, and an outline around it.
- Changed the labels in the Simple Touch library: pixel font, new places on the phone layout, and a card with a picture, tags and links to the game and the standalone page.

### README

- Added pictures of the game, the studio and the standalone page, and two label guides for the Simple Touch: one with the game, one without.

## 0.2.0 (2026-12-26)

**Flash again** for sound from the Simple Touch, for play without a game and for the OLED. Older firmware still works as a controller, and the sound then stays on the computer.

### Game

- Added a studio behind the last door. Open the parcel there and an instrument walks out: Audrey III, Simple Touch, Spotykach or a DIY kit, one per run.
- Added playing the instruments in the studio: tap one, press `1` to `8`, or use the rack pads. Reset full game empties the studio.
- Added visits to the studio at any time: tap the red door, press `D` or use the Menu. The stage waits as you left it.
- Added a growing collection: a guitar, a rhythm box and doubles of every instrument. They fill three tables, stack up and hang on the wall, up to 20.
- Changed the boxes, labels and houses in stages 3 to 5: more pixels, so the drop, tree, brain and pad keep their shape at the same size.
- Added a compressor over all sounds, so many at once no longer get loud or distort.
- Changed the stage buttons: a stage waits until the one before it has delivered. Tap a waiting stage to read what it needs. Finished stages stay open until you order again.
- Added an intro on the first visit: what the game is, and where its trees, brains and drops come from. Read it again with About this game in the Menu.
- Changed the sound of the Audrey III: a plucked string that feedback slowly takes over, like a scream from the next room. Without a game, soft taps hum and hard ones turn wilder.
- Fixed a slight crackle in the Audrey III when several long notes sound together.

### Simple Touch

- Added sound from the device. Right switch up: device. Centre: taps from the device, loops from the computer. Down: computer.
- Added play without a game: the instruments of the studio as phrases, as seven notes, or as an arp. Harder taps last longer, and the Audrey III goes from a hum to a wild scream.
- Added an optional OLED, 128 × 32: racks, parcels, stage, money, days, hints and the control you moved last.
- Added a browser build of the firmware, so the Simple Touch library can play it without a board.
- Added the pixel art Simple Touch to the label file: the library shows it in Moss colours in the Dark theme.
- Added the audio input: sound from the computer is mixed in while the right switch is in the centre or down.

### Working on the code

- Added how every sound is built, for use in your own firmware: an overview in the README, the numbers in `engine/README.md`.
- Changed the sound to one C++ engine in `engine/` for the browser and the firmware. Run `npm run engine` after a change there.

## 0.1.0 (2026-12-26)

First numbered version. It covers everything since the start on 2026-12-25.

**Flash again** if your firmware is from 2026-12-25.

### Game

- Added five stages: two depots, a loading dock, a sorting centre and a delivery route.
- Added days late and money. Push over, Send mixed and Throw out cost one or the other. Below €0 you are bankrupt.
- Added hints, undo, and Listen to hear a rack top to bottom.
- Added seven scales. Major pentatonic is free, the others cost €5 to €12 once.
- Added a reward piece for each finished stage and a travel scene to the next one. Tap or press a key to skip it.
- Added autoplay: the creatures finish the stage, and clean loads then earn half.
- Added a tempo slider, 40 to 200 beats per minute.
- Added Reset full game in the Menu. It asks before it erases.
- Changed the loading dock: 4 racks and 6 loads, so no stage has more than 8 racks and vehicles.
- Added the parcel world to the README and the text below the game.

### Simple Touch

- Added a drawn Simple Touch beside the game on screens of 1180 pixels and wider.
- Added play over USB MIDI, with controller firmware for the Daisy Seed. The device makes no sound yet.
- Added a label file for the Simple Touch library.
- Changed the pads: racks and vehicles 1 to 7 on P03 to P09, number 8 on P00. P02 is Undo, P10 Hint, P11 Next or Send. P01 does nothing. This needs no new firmware.
- Changed the firmware to the Synthux libDaisy fork and TouchMIDI's touch code. The board shows up as ParcelTouch over USB. MIDI numbers stay the same.
- Changed the touch chip handling: it is set up again after a power dip or lost connection.
- Fixed the right switch: up and down were swapped.
- Fixed unplugging the device: pads go back to play, so taps no longer push racks over.

### Working on the code

- Added `npm run dev` and `npm run flash`, which work offline.
- Added this changelog, a roadmap and an update checklist.
