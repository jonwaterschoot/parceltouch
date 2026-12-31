# ParcelTouch sound engine

Makes all sounds of the game, in the browser and on the Simple Touch, from the same C++.

| Where | Runs as | Built with |
|---|---|---|
| Browser | WebAssembly on the audio thread, in `js/engine-wasm.js` | `npm run engine` |
| Simple Touch | Part of the firmware, in `firmware/sound.cpp` | `make release` in `firmware/` |

Build both after a change here. `npm test` fails when the browser build is older than these files.

## Build for the browser

Needs clang with WebAssembly. [wasi-sdk](https://github.com/WebAssembly/wasi-sdk/releases) has it, unpacked into `~/.wasi-sdk` as for [simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web#building-a-firmware). Elsewhere, set `WASI_SDK_PATH` to its folder, or `CLANG` to a clang++.

```
npm run engine
npm test
```

## Files

| File | Holds |
|---|---|
| `messages.h` | What the game can tell the engine, as MIDI messages |
| `engine.*` | Voices, taps, loops, rewards, tone, echo, compressor |
| `fastmath.h` | Sine and powers of 2, without a C library |
| `web.cpp` | Functions the browser calls |

## How it works

- Every voice is calculated once, at three pitches, into 4.8 MB of memory. A note only plays that back.
- The Audrey III is a plucked string in a feedback loop, [described below](#audrey-iii). It hums first and climbs to a scream after 1 to 2 seconds. How long a note lasts decides how far it gets. There is a gentle and a wild one, both started by every key: the harder the tap, the more of the wild one is heard.
- The browser and the Simple Touch get the same messages. Message 40 says which parts each of them plays: taps, loops, audio input.
- Both engines follow the same bars. The browser sends message 43 on every bar, and the Simple Touch shifts by up to a few ms to match.
- Without a game and in the friend's studio, four knobs work on all instruments: tone, length, drift and grit, [described below](#knobs-without-a-game). Message 40 sets them back, so a game always gets the clean sound.
- The studio in the game plays the same keys as the firmware without a game, for you and for the band. `js/band.js` writes the band's notes. The arp of the friend's studio runs in the worklet in `js/sound.js`.
- Loops pick their notes at random, so two engines do not play the same phrases.

## Recipes

The names are loose inspiration. The sounds are written for this game, not recordings or emulations of the real instruments.

### Voices

`f` is the pitch of the note. Attack and decay are time constants: after that time an attack has reached 63 %, and a decay has dropped to 37 %. The formulas are in `_render()` in `engine.cpp`.

| Voice | Root | Oscillators | Attack | Decay |
|---|---|---|---|---|
| Tree | D4 | Sines at `f` (1), `2f` (0.32), `3f` (0.2), `5f` (0.06) | 4 ms, then a swell of 90 ms from 55 % to full | 0.42 s |
| Drop | D5 | Sine at `f` (1), and at `2.76f` (0.22) with its own decay of 33 ms | 1.5 ms | 0.1 s |
| Brain | D4 | Sine at `f` with phase modulation by a sine at `f`, plus a sine at `1.0035f` (0.6) | 5 ms | 0.48 s |
| Pad | D3 | Sines at `f` (1), `2f` (0.5), `3f` (0.18) | 3 ms | 0.28 s |
| Glitch | Fixed | Square at 110, 104, 147, rest, 98, rest Hz, 70 ms each | None | 62 ms, in each piece |

What gives each its character:

- **Tree:** 4.5 Hz vibrato that grows to about 12 cents in 0.6 s. White noise at 0.12, gone with a decay of 71 ms.
- **Drop:** starts 28 % sharp and falls to its note with a decay of 14 ms.
- **Brain:** the modulation starts at 0.55 radians and fades with a decay of 0.2 s, so the note gets purer. The second sine is 6 cents sharp, which makes it beat slowly.
- **Pad:** starts about 11 Hz sharp and settles with a decay of 22 ms. That is the thump.

### Audrey III

A string in a loop with feedback, in `_render_scream()`. Its numbers are in `kScreams`, for the gentle and the wild one.

1. **String:** a delay line, one period long, filled with a triangle that peaks at a quarter of its length, like a plucked string.
2. **Damping:** each round averages three neighbouring samples and loses a little level, so the string dulls and dies out.
3. **Room:** two narrow band-pass filters listen to the string, each tuned to one overtone. What they hear goes back into the string, up to a limit, so the loop cannot run away.
4. **Climb:** the lower overtone comes in first. Later the higher one takes over. Gentle goes from the note to its octave, wild from the octave to a fifth above that.
5. **Wobble:** the delay length sways at 5.2 Hz.
6. **Wall:** soft distortion, then two low-pass filters in a row, so it sounds like it comes from the next room.

A key starts both versions. Its length sets the mix: gentle only up to about a third of the range, then more and more wild.

**Holding:** each table lasts 4 seconds. After that the last second or so repeats, five turns of the wobble long. `_close_loop()` finds the length where the waves line up best and blends the end into the start of that part. A key held past its length turns fully wild in up to 6 seconds, and fades out over 0.9 seconds when it is let go.

**Limit:** at most four keys at once, `kScreamKeys` in `engine.h`. The next one fades out the oldest, also when it is still held.

### Spotykach

A loop of slices, after the slice and drift modes of the real one. Nothing is recorded: the tape is calculated at startup, like the other voices.

1. **Tape:** four slices of 0.45 s on the same pitch, in `_render()`. A struck key, a bowed note that opens up, a bell an octave higher, a tone in puffs. A fifth slice holds air: dull noise that lies over the puffs. Its level (10 to 45 %), attack (40 to 160 ms) and release (100 to 350 ms) are different each time.
2. **Loop:** `_run_decks()` plays one slice every two sixteenth notes, in order, until the length of the key is over or a held key is let go.
3. **Backwards:** every second slice. It starts late enough to swell up to its loud end just before the next one.
4. **Chance:** `_slice()` rolls for another slice and direction, for an octave up or down, and for 2 to 4 short grains from random places. Drift sets the odds: at full every slice is random, 40 % jump an octave and 60 % become grains. The first slice always stays plain, so a tap answers at once.

### Knobs without a game

| Message | Knob | Works on | How |
|---|---|---|---|
| 30 | Tone | Lower half: all filters. Upper half: each note | A low-pass closes to the left. To the right each note goes through a sine folder, which adds overtones, and a high shelf of up to 5 dB. The level stays about even |
| 31 | Length | Each note | Changes the decay of the level, and makes the length of a key up to four times shorter or longer |
| 32 | Drift | Each note | Detunes by up to 35 cents, and sways by up to 50 cents at 2.5 to 5.5 Hz. More for some: drums change pitch, the second beep of the DIY kit picks another note, a strum gets looser, the Spotykach cuts at random |
| 33 | Grit | The sum of all notes, before the echo | Lower half: saturation at an even level. Upper half: also down to 3.4 kHz and 5 bits |

Two more work over everything, after the loops and the echo. The bug hunt uses them for the aim:

| Message | Knob | Works on | Range |
|---|---|---|---|
| 37 | Filter | Everything | Lower half: low-pass from 18 kHz down to 245 Hz. Upper half: high-pass from 30 Hz up to 2.9 kHz. Resonance grows to 4 dB. 64 is off |
| 38 | Dirt | Everything, before the filter | As grit, with more drive because loops are quieter than taps |

The glitch has no filter in the game. In an instrument it goes through that of the brain, so the knobs reach it too.

### Sound from outside

Only the firmware passes it to `Process()`, and only without a game. The game's engine has the code too, but no input.

**Input**, message 34, in `_outside()`:

1. **Level:** up to 3 times, without what is below 20 Hz.
2. **Tone:** a low-pass and high shelf of its own.
3. **Length:** follows how far the sound has died down since its last peak. Short lets it die down faster, long lifts the tail by up to 14 dB.
4. **Drift:** the last 0.7 s stay in memory. The pitch sways, and pieces of up to 0.25 s come back: backwards, at half or double speed, or late.
5. **Grit, echo and compressor:** together with the instruments.

**Exciter**, message 35, in `_shake_strings()`: up to four strings, one for each of the last keys. Each is a delay line as long as its note, and rings for 2 seconds, or 6 with the Audrey III, which also saturates. The input is all that drives them. They are damped when the key ends. The loudness of the input also mixes in more of the wild scream.

### Instruments

What one key plays is in `_key_down()`. The phrases are in `_phrase()` (studio in the game) and `_riff()` (Room on the Simple Touch). Levels are before the level of the voice.

| Instrument | Key |
|---|---|
| Audrey III | Gentle and wild string together |
| Simple Touch | Pad (0.55), drop on the same step (0.2) |
| Spotykach | Slices of tape (0.65), 2 sixteenth notes apart |
| DIY kit | Drop (1.5), again after 70 ms (0.7) |
| Guitar | Pad, then trees 2, 4 and 7 scale steps up, in the tree's own octave, 22 ms apart (0.4 each) |
| Rhythm box | Pad 7 semitones below the root (0.7), pad on the root (0.65), glitch, brain an octave up, drops at 0, 7 and 14 semitones |
| Drum machine | One drum per key, see below. The scale does not change it |

### Drums

`RenderDrums()` renders seven drums once, 0.4 seconds each. Noise is low-passed twice, for what the snare and the clap need. A closed hi-hat stops an open one. `_drum()` plays them, and message 58 does from the game: the drum times 16, plus how hard from 1 to 15.

| Drum | Number | Made of |
|---|---|---|
| Kick | 0 | A sine that falls from 238 to 48 Hz, with a click |
| Snare | 1 | A sine from 270 to 180 Hz, and noise |
| Rimshot | 2 | Sines at 1720 and 486 Hz, 12 ms |
| Clap | 3 | Three bursts of noise, and a tail |
| Hi-hat, closed and open | 4, 5 | Six square waves without a common scale, and thin noise |
| Cowbell | 6 | Two square waves |

### After the voices

1. **Tone, per voice:** a resonant low-pass for the lower half of the knob, a high shelf of up to 13 dB for the upper half. The Audrey III shares the one of the tree, the Spotykach that of the brain, the glitch has none.
2. **Echo:** 1.5 sixteenth notes long, alternating left and right, with a low-pass at 1800 Hz. The glitch skips it.
3. **Compressors:** one for loops and echo, then one for everything, about 3 to 1. It hears a sound 3 ms before you do, so it is down in time. A soft clip catches what is left.

### Use them in your own firmware

- **One voice:** copy its line from `_render()`. It needs `fastmath.h`, the small `Attack()` above it and, for the noise of the tree, `_chance()` from `engine.h`.
- **The whole engine:** give `Init()` the sample rate, room for `kTableSamples` 16-bit samples and two cleared echo buffers. On a Daisy Seed the samples have to go in SDRAM. Call `Process()` in the audio callback and send it the messages from `messages.h`. `firmware/sound.cpp` is a working example.
- **Another sound:** change `_render()` and build again. The tables are calculated at startup, so a heavier formula makes starting slower, not playing.
- **Licence:** MIT. Keep the copyright notice from [LICENSE](../LICENSE).
