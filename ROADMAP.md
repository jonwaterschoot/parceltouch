# Roadmap

Plans for ParcelTouch, without dates. Finished work moves to the [changelog](CHANGELOG.md).

## Next

- Entry in the community directory, so the firmware shows up in the [Simple Touch library](https://jonwaterschoot.github.io/simple-touch-labels/), playable in the browser.

- additional tweak to the Audrey voice, instead of letting it fade out, when held keep the feedback looping, we could cap the polyphony to ensure many held notes cannot get too much
- In the game we should put an option to switch to the standalone playmode in browser emultating the device in actual standalone mode (the mode we're using in the library as well)
  - this way the game can serve as the webversion like with other firmwares that hold their own webplayer. 
  - the designer in simple touch label maker is allowing a download for a webapp, but we won't use that.

Images in an img folder:
- add images to the readme
  - both of the general vibe and game
    - the 'official' labels guide images; we'll have multiple: 
      - one for the game mode 
      - and one for the standalone mode, 
- an image for the social preview. (to be copied in github settings manually)


## Open questions

- Audio over USB: libDaisy brings ST's USB audio code but does not use it. It would have to run beside MIDI.

## Stays as it is

- Calm sorting, without a clock or a race.
- The game works in a browser without a Simple Touch.
- A community project, not an official Synthux product.
