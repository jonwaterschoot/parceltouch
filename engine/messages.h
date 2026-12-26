#pragma once

#include <stdint.h>

// What the game tells the sound engine. All are 3-byte MIDI messages, so the browser's own engine
// and a Simple Touch over USB get the same ones. js/sound.js uses the same numbers.
namespace parceltouch {

enum Status : uint8_t {
    kControl = 0xB0, // a Msg below, then its value
    kScale   = 0xC0, // scale number, as in js/scales.js
    kTempo   = 0xE0, // beats per minute: low 7 bits, high 7 bits
};

enum Msg : uint8_t {
    // The knobs, with the numbers of the pots in firmware/config.h. 64 is the sound as designed.
    kEcho  = 20,
    kTone  = 21, // 21 to 24: tree, drop, brain, pad
    kLoops = 27,

    kParts = 40, // which parts sound here, see Part. The rest stays silent
    kFade  = 41, // the running loops fade out, value in tenths of a second
    kSong  = 42, // 0 to 15: loops, one bit for each kind. 16 and up: reward 0, 1, 2...
    kBar   = 43, // a bar starts now on the other side, its number

    kPick   = 50, // a parcel: kind * 3 + label
    kPlace  = 51, // the same
    kListen = 52, // the same, plus 12 * its turn in the rack
    kCue    = 53, // see Cue
    kTry    = 54, // plays a scale, its number
    kUnwrap = 55, // the last parcel opens. 0 to 5: the kind of instrument in it, which then plays. Others: no phrase
    kJam    = 56, // an instrument in the studio plays its phrase, its kind 0 to 5
};

enum Part : uint8_t { kTaps = 1, kSongs = 2, kInput = 4 }; // kInput: firmware only

enum Cue : uint8_t { kBack, kNothing, kWrong, kPush, kThrow, kSend, kPacked, kBankrupt, kNewScale, kArrived, kVisit, kLeave };

};
