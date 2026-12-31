#pragma once

#include <cstdint>
#include "oled.h"

namespace parceltouch {

// What the optional OLED shows: the racks with their parcels, and above them the stage, cones and days,
// or the control that moved last. Gets everything through Message(), Pot() and Switch(), and knows no rules.
class Screen {
public:
    Screen() {}

    // A kShow message from the game, see config.h.
    void Message(uint8_t a, uint8_t b);
    // Eight dots of the picture that a game sends in the state kPinball.
    void Column(uint8_t row, uint8_t x, uint8_t dots) { _picture[(row & 3) * 128 + (x & 127)] = dots; }
    void Scale(uint8_t scale) { _scale = scale; }
    void Tempo(uint16_t bpm) { _tempo = bpm; }
    void Wrong(uint32_t now) { _glitch = now + 260; }
    void Pot(uint8_t pot, uint8_t value, uint32_t now); // value: 0 to 127
    void Switch(bool right, uint8_t position, uint32_t now); // position: 0 to 2

    // For play without a game. Written by Standalone on every scan.
    struct Keys {
        bool room, latch, autoplay;
        uint8_t instrument, octave, lit, set, strength; // lit, set: one bit per key
        uint8_t layer, level; // of the left fader: 0 volume, 1 input, 2 exciter
        const char* detail;
    } keys = {};
    void Leave() { _game = _desk = false; }
    void Name() { _moved = kNothing; } // the instrument changed, so its name replaces that of a knob

    void Draw(synthux::Oled& o, uint32_t now);

private:
    NOCOPY(Screen)

    static constexpr uint8_t kSlots = 8, kHigh = 5, kNone = 127;
    enum Control : uint8_t { kLeft = 8, kRight, kNothing };
    struct Slot { uint8_t type, wants, count, parcel[kHigh]; };

    void _top(synthux::Oled& o, uint32_t now);
    void _keys(synthux::Oled& o);
    void _slot(synthux::Oled& o, const Slot& s, int x, bool lifted);
    static void _parcel(synthux::Oled& o, uint8_t parcel, int x, int y, bool faint);

    Slot _slots[kSlots] = {};
    uint8_t _count = 0, _at = 0, _held = kNone, _stage = 0, _money = 0, _days = 0, _state = 0, _stock = 0, _hint = kNone;
    uint8_t _picture[4 * 128] = {};
    bool _desk = false; // see kShowDesk
    bool _game = false; // true once a game has sent something

    uint8_t _moved = kNothing, _value = 0, _scale = 0;
    uint16_t _tempo = 0;
    uint32_t _until = 0, _glitch = 0, _hint_until = 0;
    bool _new_hint = false;
};

};
