# Roadmap

Plans for ParcelTouch, without dates. Finished work moves to the [changelog](CHANGELOG.md). The longer notes behind this list are in [doc/notes.md](doc/notes.md).

## In progress

- **Icons in stages 3 to 5:** keep the shapes of parcels and vehicles readable at small sizes.
- **Ending:** decide what is behind the door after the last delivery.
- **Pads:** racks on P00 and P03 to P09, Undo on P02. P01 is hard to reach and stays free. This lowers the limit per stage from 10 to 8 slots.
- **Sound engine:** one engine in C++ for the Daisy and, as WebAssembly, for the browser.
- **Pixel panels:** find a way to use the pixel art Simple Touch in the [label designer](https://jonwaterschoot.github.io/simple-touch-labels/editor.html).

## Next

- GitHub release with the controller `.bin`.
- Entry in the community directory, so the game shows up in the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/).

## Later

- Sound from the Simple Touch itself, with the right switch choosing device, computer or both.
- Computer sound mixed in on the device, first with a cable into the audio input.
- The whole game as firmware, without a computer.

## Open questions

- Audio over USB: libDaisy does not seem to include it, so it would have to be written and run beside MIDI.
- Flash space: the controller firmware leaves about 30 % free, so a sound engine has to stay small.

## Stays as it is

- Calm sorting, without a clock or a race.
- The game works in a browser without a Simple Touch.
- A community project, not an official Synthux product.
