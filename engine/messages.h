#pragma once

#include <stdint.h>

// What the game tells the sound engine. All are 3-byte MIDI messages, so the browser's own engine
// and a Simple Touch over USB get the same ones. js/sound.js uses the same numbers.
namespace parceltouch {

enum Status : uint8_t {
    kControl = 0xB0, // a Msg below, then its value
    kScale   = 0xC0, // scale number, as in js/scales.js
    kTempo   = 0xE0, // beats per minute: low 7 bits, high 7 bits
    // The instruments of the studio as keys. The firmware without a game, and the studio in the game.
    kKey     = 0x90, // instrument * 8 + step of the scale 0 to 6, then octave 0 to 2. Rings until its length comes
    kHold    = 0xD0, // the same key, then 1: a scream or loop goes on after its length, until 0. The others die out by themselves.
                     // Over USB this message has one byte of data: the key, plus 64 for 1
    kLength  = 0xA0, // the same key, then how long it sounds, 0 to 127: 0.06 to 2.7 s
};

enum Msg : uint8_t {
    // The knobs, with the numbers of the pots in firmware/config.h. 64 is the sound as designed.
    kEcho  = 20,
    kTone  = 21, // 21 to 24: tree, drop, brain, pad
    kLoops = 27,
    // The same four knobs without a game, and in the friend's studio: one job each, on every instrument. kParts sets them back.
    kBright = 30, // all voices from dark to bright, at an even level. 64 is the sound as designed
    kLong   = 31, // notes die out sooner or later. 64 as designed
    kDrift  = 32, // 0 is steady. Then pitch sways and wanders, and slices come at random
    kGrit   = 33, // 0 is clean. The lower half warms, the upper half crushes
    // Sound from outside, 0 is off. Only without a game and in the friend's studio: kParts turns both off.
    kLineIn = 34, // it goes through the same knobs and the echo
    kExcite = 35, // it shakes strings that are tuned to the keys, and drives the screams

    // Volume of the Simple Touch in the friend's studio. Firmware only: the browser has its own, and the engine ignores it.
    kVolume = 36,
    // Over everything, also the loops and the echo. For the aim in the bug hunt. kParts sets them back.
    kFilter = 37, // 64 is open. Lower: a low-pass closes. Higher: a high-pass takes the bass away. Both with resonance
    kDirt   = 38, // as kGrit

    kParts = 40, // which parts sound here, see Part. The rest stays silent
    kFade  = 41, // the running loops fade out, value in tenths of a second
    kSong  = 42, // 0 to 15: loops, one bit for each kind. 16 and up: reward 0, 1, 2...
    kBar   = 43, // a bar starts now on the other side, its number

    kPick   = 50, // a parcel: kind * 3 + label
    kPlace  = 51, // the same
    kListen = 52, // the same, plus 12 * its turn in the rack
    kCue    = 53, // see Cue
    kTry    = 54, // plays a scale, its number
    kUnwrap = 55, // the last parcel opens. 0 to 6: the kind of instrument in it, which then plays. Others: no phrase
    kJam    = 56, // an instrument in the studio plays its phrase, its kind 0 to 6
    kRiff   = 57, // the same in time with the tempo, for as many notes as asked: kind * 16 + 1 to 15
    kDrum   = 58, // one drum: 0 kick, 1 snare, 2 rimshot, 3 clap, 4 closed hi-hat, 5 open hi-hat, 6 cowbell. Times 16, plus how hard: 1 to 15
};

enum Part : uint8_t { kTaps = 1, kSongs = 2, kInput = 4 }; // kInput: firmware only

enum Cue : uint8_t { kBack, kNothing, kWrong, kPush, kThrow, kSend, kPacked, kBankrupt, kNewScale, kArrived, kVisit, kLeave };

};
