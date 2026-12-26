# Roadmap

Plans for ParcelTouch, without dates. Finished work moves to the [changelog](CHANGELOG.md). The longer notes behind this list are in [doc/notes.md](doc/notes.md).

## In progress

- **Pixel panels:** find a way to use the pixel art Simple Touch in the [label designer](https://jonwaterschoot.github.io/simple-touch-labels/editor.html).

## Next

- GitHub release 0.1.0 with the controller `.bin`.
- Entry in the community directory, so the firmware shows up in the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/), playable in the browser.

## Later

- The whole game as firmware, without a computer.

## Open questions

- Audio over USB: libDaisy brings ST's USB audio code but does not use it. It would have to run beside MIDI.
- Flash space: the firmware with sound and the OLED leaves about 9 % free, which limits the whole game as firmware.

## Stays as it is

- Calm sorting, without a clock or a race.
- The game works in a browser without a Simple Touch.
- A community project, not an official Synthux product.
