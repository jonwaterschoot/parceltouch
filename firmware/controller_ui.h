#pragma once

#include "config.h"
#include "daisy_seed.h"
#include "display/oled.h"
#include "display/screen.h"
#include "nocopy.h"
#include "sound.h"
#include "standalone.h"
#include "touch/touch.h"

namespace parceltouch {

// Sends every pad, knob, fader and switch over USB MIDI. Hands what the game sends to the
// sound and to the optional OLED. Without a game, the pads play instruments, see standalone.h.
// A page can also show what is on the OLED, fitted or not: see kFollow in config.h.
class ControllerUI {
public:
    ControllerUI() {}

    void Init(daisy::DaisySeed& hw, Sound& sound);
    // Call every ms: the knob smoothing and the one message per call depend on it.
    void Process(daisy::DaisySeed& hw);

private:
    NOCOPY(ControllerUI)

    static constexpr uint8_t kControls = kPots + 4; // pots, the left and right switch, kHasSound, kInstrument

    void _receive();
    void _read_pots();
    void _read_switches();
    void _send_next(uint32_t now);
    void _show_led(daisy::DaisySeed& hw, uint32_t now);
    void _resend_all();
    void _follow(uint32_t now);
    void _show_moves(uint32_t now);

    Sound* _sound = nullptr;
    synthux::Touch _touch;
    synthux::Oled _oled;
    Screen _screen;
    Standalone _alone;
    bool _game = false; // connected, so it decides what the pads do
    daisy::MidiUsbHandler _midi;
    daisy::AnalogControl* _pot[kPots] = {};

    float _smooth[kPots] = {};
    bool _pad_now[kPads] = {}, _pad_sent[kPads] = {};
    uint8_t _cc_now[kControls] = {}, _cc_sent[kControls] = {};
    uint8_t _cc_seen[kControls] = {}; // what the OLED has shown
    uint16_t _pad_again = 0; // one bit per pad: send it, changed or not
    bool _followed = false;
    uint32_t _follow_until = 0, _frame_at = 0;
    bool _intro = true; // the owl on the OLED at startup, until it is done or you touch something
    uint32_t _start = 0, _last_scan = 0;
};

};
