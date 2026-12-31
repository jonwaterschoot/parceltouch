# ParcelTouch firmware

Turns a Synthux Simple Touch with a Daisy Seed into a USB MIDI controller for ParcelTouch that also makes the game's sound. Without a game it is an instrument by itself.

Install steps and the controls are in the [main README](../README.md#play-on-a-simple-touch).

## LED

| LED | Meaning |
|---|---|
| On | A pad is touched |
| 5 quick flashes | Autoplay without a game is on. Hold P10 and P11 for 2 seconds to switch it |
| 2 slow flashes | Autoplay is off |
| 2 blinks | Touch chip does not answer (I2C). Check the MPR121 connection and power-cycle |

## OLED (optional)

A 128 × 32 SSD1306 on I2C, wired as for [TouchSpore](https://github.com/jonwaterschoot/TouchSpore): SCL to D11, SDA to D12, power from 3V3, address 0x3C. It shares the bus with the touch chip. It is found at startup. Without one, the firmware works as before.

At startup the owl pulls a parcel across, and the name appears behind it. This takes 4 seconds. The pads play from the start, and touching a pad or moving a control ends it.

| Part | Shows |
|---|---|
| Top row, left | Stage, or `+` and the parcels in stock. A hint for 4 seconds. Which pad goes on |
| Top row, right | Cones and days late |
| Top row, after a move | The knob, fader or switch and its value, for 1.5 seconds |
| Shapes | Triangle: tree. Small diamond: drop. Two lobes: brain. Striped box: pad |
| Dots beside a shape | Label. 1: heart, 2: star, 3: moon |
| Line below | Full: rack. Dashed: vehicle. Dotted: next house |
| Faint shape | What the vehicle takes, or what the next house waits for |
| Blinking | The parcel in your hand |
| Inverted | A packed rack |
| Rows that slip | That parcel does not go there |

At the pinball table the OLED is the LED panel of the game. The game sends the picture itself, one column of 8 dots per message, as polyphonic key pressure on channels 2 to 9 (`kPictureChannel` in `config.h`).

Without a game: the instrument and mode on top, the pads as boxes, and a bar for how hard the last tap was. In Arp, a line under a note means it is in the set, and a square at the top right means Hold is on.

### The screen on a phone or computer

The [standalone page](../README.md#your-phone-as-the-screen) shows the same picture, with or without an OLED fitted.

| Message | Direction | Bytes |
|---|---|---|
| Request | Page to board, every second | `F0 7D 50 54 01 7E F7` |
| Screen | Board to page, on change | `F0 7D 53 4F 01 <page> <column> <data> F7`, 64 columns of 8 rows. The format of [simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web#live-link) |
| Instrument | Board to page, on change | CC 31, 0 to 6: the one that Play and Arp use |

A request also brings back all pads, knobs and switches, as the usual notes and CCs. Ten seconds after the last request, the board stops sending its screen. A request does not end play without a game.

## Build

Needs the [Daisy toolchain](https://github.com/electro-smith/DaisyToolchain). On Windows, run these in Git Bash, inside `firmware/`:

```
git submodule update --init --recursive
make libs
make release
```

`make libs` is needed once. `make` only builds. `make release` also replaces `parceltouch-controller.bin`, the file that `npm run flash` writes.

## Limits

- **Flash:** 128 KB, 94 % used. The voices are calculated at startup, so they take no flash. `stubs.cpp` keeps out libDaisy's code for SPI, UART and USB host, which saves 24 KB.
- **SDRAM:** 5.1 MB for the voices, the echo and the audio input.
- **Startup:** the voices are calculated first, and only then does the board show up over USB.
- **USB audio:** not included. It needs no other bootloader, but libDaisy runs one USB function at a time. Audio next to MIDI needs its own USB descriptors and code that keeps both clocks together.

## Run it in a browser

[simple-touch-web](https://github.com/jonwaterschoot/simple-touch-web) runs this firmware without a board. From its folder: `node scripts/build.mjs ../parceltouch/firmware`. A push to `main` that changes `firmware/` or `engine/` publishes that build on the `simple-touch-web` branch. The [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/player.html?repo=https://github.com/jonwaterschoot/parceltouch) plays the one named under `emulator` in `simple-touch-labels.json`.

## Files

| File | Holds |
|---|---|
| `config.h` | MIDI numbers, the same as in `js/midi.js` |
| `controller_ui.*` | Reads the controls and sends them over MIDI |
| `sound.*` | Runs the sound engine from [`../engine`](../engine/README.md) and mixes in the audio input |
| `standalone.*` | Room, Play and Arp, while no game is connected |
| `owl.*` | Autoplay without a game: what the owl plays and turns |
| `display/screen.*` | What the OLED shows |
| `display/intro.*` | The owl at startup |
| `display/oled.*` | Sends it to the OLED, from [TouchSpore](https://github.com/jonwaterschoot/TouchSpore) |
| `stubs.cpp` | Leaves out libDaisy's code for SPI, UART and USB host |
| `main.cpp` | USB name and main loop |
| `touch/` | Pads, knobs and switches, from [TouchMIDI](https://github.com/Synthux-Academy/TouchMIDI) |
| `lib/libDaisy` | [Synthux fork of libDaisy](https://github.com/Synthux-Academy/libDaisy), at the commit TouchMIDI uses |
| `lib/DaisySP` | [DaisySP](https://github.com/electro-smith/DaisySP), needed by the pad driver |

Changes to the TouchMIDI code are listed at the top of `touch/pads.h`, those to the TouchSpore code at the top of `display/oled.h`.

## Licences

`touch/` and `nocopy.h` are MIT, copyright Synthux Academy, see [touch/LICENSE.md](touch/LICENSE.md). `display/oled.*` and `spi_stub.cpp` are MIT, copyright Jon Waterschoot. `parceltouch-controller.bin` also contains libDaisy and DaisySP (MIT) and the STM32 libraries that come with libDaisy.
