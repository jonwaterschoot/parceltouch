#pragma once

#include <cstdint>

// USB MIDI messages. js/midi.js, simple-touch-labels.json and the README use the same numbers.
constexpr uint8_t kMidiChannel = 1; // 1 to 16

// Pads P00 to P11 send notes 36 to 47, on and off.
constexpr uint8_t kPads = 12, kFirstNote = 36;
// Every pad sends the same velocity. The game only looks at on and off.
constexpr uint8_t kVelocity = 100;

// Knobs S30 to S35 and faders S36 and S37 send CC 20 to 27, 0 to 127.
constexpr uint8_t kPots = 8, kFirstPot = 20;

constexpr uint8_t kLeftSwitch  = 28; // S09/S10: 0 left, 64 centre, 127 right
constexpr uint8_t kRightSwitch = 29; // S07/S08: 0 up, 64 centre, 127 down

// Tells the game that this firmware has the sound engine, value 1. Older ones do not send it.
constexpr uint8_t kHasSound = 30;

// What the game sends for the sound is in ../engine/messages.h.
// Level of the engine at the audio output, 1 is as loud as in the browser. The output of the
// Daisy is much hotter than headphones and most mixers need, and the Simple Touch has no volume knob.
constexpr float kOutputLevel = 0.35f;

// Received: the game asks for all positions.
constexpr uint8_t kAskAll = 119;

// The pad driver counts scans for its debounce and recovery, and is tuned for this time.
constexpr uint32_t kPadScanMs = 4;
