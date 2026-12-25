# ParcelTouch controller firmware

Turns a Synthux Simple Touch with a Daisy Seed into a USB MIDI controller for ParcelTouch. It makes no sound yet.

## Flash

1. Connect the Daisy by USB with a data cable.
2. Hold BOOT, press RESET, release BOOT.
3. Open https://flash.daisy.audio in Chrome or Edge, connect, and choose `parceltouch-controller.bin` as a file.
4. Press RESET, open https://jonwaterschoot.github.io/parceltouch/ and press **Connect by USB**.

## Controls

| Control | In the game |
|---|---|
| P00 to P09 | Racks and vehicles 1 to 10 |
| P10 | Undo |
| P11 | Next stage, send a mixed load, or hint |
| S31, S32, S33, S34 | Tone of tree, drop, brain, pad |
| S30 | Echo |
| S35 | Scale, out of the ones you own |
| S36, S37 | Tempo, loop level |
| S09/S10 | Pads play, push over, or listen |
| S07/S08 | Where the sound comes from. Has no effect until the device makes sound |

## LED

| LED | Meaning |
|---|---|
| On | A pad is touched |
| 2 blinks | Touch chip does not answer (I2C). Check the MPR121 connection and power-cycle |

## Build

Needs `arm-none-eabi-gcc` and a built copy of [libDaisy](https://github.com/electro-smith/libDaisy).

```
make LIBDAISY_DIR=/path/to/libDaisy
```

MIDI message numbers are at the top of `main.cpp`. `js/midi.js` uses the same numbers.

`parceltouch-controller.bin` contains libDaisy, which is under the MIT license, and the STM32 libraries it includes.
