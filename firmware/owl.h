#pragma once

#include <cstdint>
#include "nocopy.h"
#include "sound.h"

namespace parceltouch {

// Autoplay without a game: the loops join one by one, and the owl turns four knobs and plays phrases over them.
// js/desk.js does the same in the browser. The player goes first: a turned knob is theirs until they rest.
class Owl {
public:
    Owl() {}

    void Init(Sound& sound) { _sound = &sound; }
    // length, drift: where those knobs are, 0 to 127. The owl comes back to them.
    void Start(uint8_t length, uint8_t drift, uint32_t now);
    // quiet: something else takes over the sound, so nothing is sent.
    void Stop(uint32_t now, bool quiet = false);
    bool On() const { return _on; }
    // Once per pad scan.
    void Process(uint32_t now);
    // S31 to S34 as 0 to 3, from was to v. The sound moves along with the knob, and the two meet at the ends.
    // False when that was too little to be a hand.
    bool Turn(uint8_t knob, uint8_t was, uint8_t v);
    void Touched() { _played = _beat; } // the player plays, so the owl leaves the instruments alone
    // The instrument of its phrase, or -1.
    int Phrase(uint32_t now) const { return _on && static_cast<int32_t>(_phrase_until - now) > 0 ? _instrument : -1; }
    // Confirms on and off: 0 or 1 for the LED, or -1 when it has nothing to say.
    int Light(uint32_t now) const;

private:
    NOCOPY(Owl)

    static constexpr uint8_t kKnobs = 4;
    struct Knob { float at, to, middle; uint8_t sent, user; }; // user: beats that it stays with the player

    void _step(uint32_t now);
    uint32_t _random() { return (_seed = _seed * 1664525 + 1013904223) >> 16; }

    Sound* _sound = nullptr;
    Knob _knobs[kKnobs] = {};
    bool _on = false;
    uint8_t _song = 0, _instrument = 0, _last = kKnobs;
    uint32_t _from = 0, _beat = 0, _seed = 1, _then = 0;
    int32_t _played = 0;
    uint32_t _phrase_until = 0, _light_at = 0;
    bool _light = false;
};

};
