# ParcelTouch firmware

Turns a Synthux Simple Touch with a Daisy Seed into a USB MIDI controller for ParcelTouch that also makes the game's sound.

Install steps and the controls are in the [main README](../README.md#play-on-a-simple-touch).

## LED

| LED | Meaning |
|---|---|
| On | A pad is touched |
| 2 blinks | Touch chip does not answer (I2C). Check the MPR121 connection and power-cycle |

## Build

Needs the [Daisy toolchain](https://github.com/electro-smith/DaisyToolchain). On Windows, run these in Git Bash, inside `firmware/`:

```
git submodule update --init --recursive
make libs
make release
```

`make libs` is needed once. `make` only builds. `make release` also replaces `parceltouch-controller.bin`, the file that `npm run flash` writes.

## Limits

- **Flash:** 128 KB, 85 % used. The voices are calculated at startup, so they take no flash.
- **SDRAM:** 2 MB for the voices and the echo.
- **Startup:** the voices are calculated first, and only then does the board show up over USB.
- **USB audio:** not included. It needs no other bootloader, but libDaisy runs one USB function at a time. Audio next to MIDI needs its own USB descriptors and code that keeps both clocks together.

## Run it in a browser

[simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web) runs this firmware without a board. From its folder: `node scripts/build.mjs ../parceltouch/firmware`. It plays only what a game sends over MIDI.

## Files

| File | Holds |
|---|---|
| `config.h` | MIDI numbers, the same as in `js/midi.js` |
| `controller_ui.*` | Reads the controls and sends them over MIDI |
| `sound.*` | Runs the sound engine from [`../engine`](../engine/README.md) and mixes in the audio input |
| `main.cpp` | USB name and main loop |
| `touch/` | Pads, knobs and switches, from [TouchMIDI](https://github.com/Synthux-Academy/TouchMIDI) |
| `lib/libDaisy` | [Synthux fork of libDaisy](https://github.com/Synthux-Academy/libDaisy), at the commit TouchMIDI uses |
| `lib/DaisySP` | [DaisySP](https://github.com/electro-smith/DaisySP), needed by the pad driver |

Changes to the TouchMIDI code are listed at the top of `touch/pads.h`.

## Licences

`touch/` and `nocopy.h` are MIT, copyright Synthux Academy, see [touch/LICENSE.md](touch/LICENSE.md). `parceltouch-controller.bin` also contains libDaisy and DaisySP (MIT) and the STM32 libraries that come with libDaisy.
