#pragma once

#include "config.h"
#include "daisy_seed.h"
#include "nocopy.h"
#include "touch/touch.h"

namespace parceltouch {

// Sends every pad, knob, fader and switch over USB MIDI.
class ControllerUI {
public:
    ControllerUI() {}

    void Init(daisy::DaisySeed& hw);
    // Call every ms: the knob smoothing and the one message per call depend on it.
    void Process(daisy::DaisySeed& hw);

private:
    NOCOPY(ControllerUI)

    static constexpr uint8_t kControls = kPots + 2; // pots, then the left and right switch

    void _receive();
    void _read_pots();
    void _read_switches();
    void _send_next();
    void _show_led(daisy::DaisySeed& hw, uint32_t now);
    void _resend_all();

    synthux::Touch _touch;
    daisy::MidiUsbHandler _midi;
    daisy::AnalogControl* _pot[kPots] = {};

    float _smooth[kPots] = {};
    bool _pad_now[kPads] = {}, _pad_sent[kPads] = {};
    uint8_t _cc_now[kControls] = {}, _cc_sent[kControls] = {};
    uint32_t _last_scan = 0;
};

};
