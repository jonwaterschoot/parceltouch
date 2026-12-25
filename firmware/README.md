# ParcelTouch controller firmware

Turns a Synthux Simple Touch with a Daisy Seed into a USB MIDI controller for ParcelTouch. It makes no sound yet.

Install steps and the controls are in the [main README](../README.md#play-on-a-simple-touch).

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
