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

// Tells the game that this firmware has the sound engine. Older ones do not send it.
// 1: the messages of the game. 2: also the keys of the instruments, for the studio.
// 3: also the volume and the screen of the friend's studio.
// 4: also the filter and the grit over everything, and the screens of the bug hunt.
// 5: also the drums, the seventh instrument, and the LED panel of the pinball table.
constexpr uint8_t kHasSound = 30, kSoundVersion = 5;
constexpr uint8_t kInstrument = 31; // the one that Play and Arp use, 0 to 6 as in js/collection.js

// What the game sends for the sound is in ../engine/messages.h.
// Level of the engine at the audio output, 1 is as loud as in the browser. The output of the
// Daisy is much hotter than headphones and most mixers need, and in a game the Simple Touch has no volume knob.
constexpr float kOutputLevel = 0.35f;

// Received for the optional OLED, see display/screen.h and js/oled.js. A slot is sent whole: kShowSlot
// empties it, then come its type and parcels. A parcel is one number, as in js/rules.js.
enum Show : uint8_t {
    kShowSlots = 70, // how many there are. In the studio: the notes, 7
    kShowSlot,       // 0 to 7: the next three are about this one
    kShowType,       // 0 rack, 1 vehicle, 2 the next house, plus 4 when packed
    kShowWants,      // the parcel it takes, label 3 for any label. 127 for a rack
    kShowParcel,     // one more parcel on top
    kShowHeld,       // the slot of the parcel in hand, 127 for none
    kShowStage,      // from 1
    kShowMoney,      // cones, in steps of 0.5
    kShowDays,
    kShowState,      // see ShowState
    kShowStock,      // parcels in stock
    kShowHint,       // from * 8 + to. The same slot twice: push it over
    kShowDesk,       // 1: endless autoplay, where S31 to S34 are the knobs of the owl's desk
};
enum ShowState : uint8_t { kSorting, kDone, kBankrupt, kAtDoor, kStudio, kFriend, kHunt, kThrow, kPinball };
// kFriend: the studio where the controls are those without a game. kHunt: the bug hunt. kThrow: its duck throw, where the faders aim.
// kPinball: the pinball table, where the pads are flippers and shake it. The game sends its LED panel, see kPictureChannel

// Received while the state is kPinball: one column of 8 dots, as polyphonic key pressure with the column and its upper
// 7 dots. The channel tells the rest: from kPictureChannel on, the four rows of 8 dots, then the same four with the
// lowest dot on. Not SysEx, because a browser asks a stricter question for that.
constexpr uint8_t kPictureChannel = 2; // 2 to 9

// Received: the game asks for all positions.
constexpr uint8_t kAskAll = 119;
// Received: the page with the game closes. The Simple Touch then plays by itself again.
constexpr uint8_t kBye = 118;

// Received as SysEx, without F0 and F7: a page wants to see the screen and the controls. It asks again
// every second. The frames that come back are in display/oled.h. The game may be connected or not.
constexpr uint8_t kFollow[5] = { 0x7D, 0x50, 0x54, 0x01, 0x7E };
constexpr uint32_t kFollowMs = 10000; // without a new request, it stops after this time

// The pad driver counts scans for its debounce and recovery, and is tuned for this time.
constexpr uint32_t kPadScanMs = 4;
