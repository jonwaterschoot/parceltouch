# Roadmap

Plans for ParcelTouch, without dates. Finished work moves to the [changelog](CHANGELOG.md).

## Next

- **Community directory:** an entry, so the firmware shows up in the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/), playable in the browser.
- **Audrey III:** a held pad keeps the feedback going instead of fading out. A limit on the notes that sound together keeps many held pads under control.
- **Standalone mode in the browser:** a switch that swaps the whole game page for one with the virtual Simple Touch in the centre. It plays as the device does without a game, as in the library. ParcelTouch then has its own web player, like other firmwares, so the web app download from the label designer is not needed.
- **Images**, in `img/`:
  - The game and its mood, for the README.
  - Two label guides for the README: one for the game, one for standalone mode.
  - A social preview, to be set by hand in the GitHub settings.

## Open questions

- Audio over USB: libDaisy brings ST's USB audio code but does not use it. It would have to run beside MIDI.

## Stays as it is

- Calm sorting, without a clock or a race.
- The game works in a browser without a Simple Touch.
- A community project, not an official Synthux product.
