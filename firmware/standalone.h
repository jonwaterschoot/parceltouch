#pragma once

#include <cstdint>
#include "config.h"
#include "display/screen.h"
#include "nocopy.h"
#include "owl.h"
#include "sound.h"

namespace parceltouch {

// The Simple Touch by itself, while no game is connected: the instruments of the studio.
// Right switch up: Room, a pad plays a phrase, longer when hit harder. Centre: Play, 7 pads are the notes of
// one instrument, also longer when hit harder, and P00 takes the next instrument without a sound. Down: Arp, the held pads play in turn.
// P10 and P11 held together for two seconds: autoplay on or off, see owl.h. The pads go on as before.
class Standalone {
public:
    Standalone() {}

    void Init(Sound& sound, Screen& screen) { _sound = &sound; _screen = &screen; _owl.Init(sound); }
    // Takes over at startup, and when the game leaves.
    void Enter();
    void Leave(uint32_t now) { _owl.Stop(now, true); } // a game connects
    int Light(uint32_t now) const { return _owl.Light(now); } // see owl.h
    // Once per pad scan. pads: touched or not. velocity: 0 to 1, right from the 5th scan of a touch on.
    // controls: 8 pots, then the left and right switch, all 0 to 127.
    void Process(const bool* pads, const float* velocity, const uint8_t* controls, uint32_t now);
    uint8_t Instrument() const { return _instrument; }

private:
    NOCOPY(Standalone)

    enum Mode : uint8_t { kRoom, kPlay, kArp };
    enum Pattern : uint8_t { kUp, kDown, kUpDown, kRandom, kPatterns };
    static constexpr uint8_t kKeys = 7, kInstruments = 7, kOff = 255;

    void _pots(const uint8_t* controls, uint32_t now);
    void _press(uint8_t pad);
    void _measured(uint8_t pad, uint8_t length);
    void _release_all();
    void _let_go(uint8_t key);
    void _fader(uint8_t v, uint32_t now);
    void _mod(uint8_t layer, bool down, uint32_t now);
    void _arp(uint32_t now);
    void _both(bool held, uint32_t now);
    uint8_t _next_key();
    void _show(uint32_t now);

    Sound* _sound = nullptr;
    Screen* _screen = nullptr;
    Owl _owl;
    uint32_t _both_at = 0;           // since when P10 and P11 are held together
    bool _both_held = false, _both_done = false;

    Mode _mode = kRoom;
    uint8_t _instrument = 0, _octave = 1, _scale = 0;
    uint16_t _tempo = 72;
    uint8_t _pot[kPots] = {};
    // What the left fader sets: the volume, or while a mod pad is held the input or the exciter. 0 to 127.
    enum Layer : uint8_t { kVolumeLayer, kInputLayer, kExciteLayer, kLayers };
    float _level[kLayers] = {};
    uint8_t _layer = kVolumeLayer;
    bool _tapped = false;            // the mod stays on without a finger, until _mod_until
    uint32_t _mod_at = 0, _mod_until = 0;
    bool _was[kPads] = {};
    uint8_t _scans[kPads] = {};      // since the touch, until its velocity is known
    uint8_t _length[kKeys] = {};     // of each key, from its last velocity
    uint8_t _held[kKeys] = { kOff, kOff, kOff, kOff, kOff, kOff, kOff }; // the engine's key that a pad holds
    uint8_t _strength = 0;           // the last one, for the bar on the OLED

    uint8_t _down = 0, _set = 0;     // one bit per key: touched, and played by the arp
    bool _latch = false;
    Pattern _pattern = kUp;
    uint8_t _at = kOff;
    bool _rising = true;
    uint32_t _due = 0, _seed = 1;
    uint32_t _lit_until[kPads] = {};
};

};
