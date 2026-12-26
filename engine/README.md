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

- Every voice is calculated once, at three pitches, into 4.5 MB of memory. A note only plays that back.
- The Audrey III is a plucked string in a feedback loop, `_render_scream()` in `engine.cpp`. It hums first and climbs to a scream after 1 to 2 seconds. How long a note lasts decides how far it gets. There is a gentle and a wild one, both started by every key: the harder the tap, the more of the wild one is heard.
- The browser and the Simple Touch get the same messages. Message 40 says which parts each of them plays: taps, loops, audio input.
- Both engines follow the same bars. The browser sends message 43 on every bar, and the Simple Touch shifts by up to a few ms to match.
- Loops pick their notes at random, so two engines do not play the same phrases.
