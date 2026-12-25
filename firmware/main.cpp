// ParcelTouch controller for the Synthux Simple Touch with a Daisy Seed.
// Sends every pad, knob, fader and switch over USB MIDI. Makes no sound yet.
//
// Channel 1:
//   notes 36 to 47   pads P00 to P11, on and off
//   CC 20 to 27      knobs S30 to S35, faders S36 and S37, 0 to 127
//   CC 28            left switch, S09/S10: 0 left, 64 centre, 127 right
//   CC 29            right switch, S07/S08: 0 up, 64 centre, 127 down
//   CC 119 received  the game asks for all positions
//
// LED: on while a pad is touched, 2 blinks when the touch chip does not answer.

#include "daisy_seed.h"
#include "dev/mpr121.h"
#include <algorithm>
#include <cmath>

using namespace daisy;
using namespace daisy::seed;

constexpr int     kPads = 12, kPots = 8, kSwitches = 2;
constexpr uint8_t kFirstNote = 36, kFirstPot = 20, kFirstSwitch = 28, kAskAll = 119;
constexpr uint8_t kUnsent = 0xFF; // no MIDI value, so the next pass sends the real one

DaisySeed      hw;
Mpr121I2C      touch;
MidiUsbHandler midi;
GPIO           pin_a[kSwitches], pin_b[kSwitches];

uint8_t pad_now[kPads], pad_sent[kPads];
uint8_t cc_now[kPots + kSwitches], cc_sent[kPots + kSwitches];
float   smooth[kPots];

bool StartTouch()
{
    return touch.Init(Mpr121I2C::Config()) == Mpr121I2C::OK;
}

// The chip forgets its settings after a power dip and then reports no touches, so read one back.
// 0x5D is CONFIG2, which the driver sets to 0x20.
bool TouchAnswers()
{
    return touch.ReadRegister8(0x5D) == 0x20;
}

void ReadPots()
{
    for(int i = 0; i < kPots; i++)
    {
        smooth[i] += 0.08f * (hw.adc.GetFloat(i) - smooth[i]);
        // Pots rarely reach the very ends, so stretch the range by 1 % on both sides.
        const float v = std::clamp((smooth[i] - 0.01f) / 0.98f, 0.f, 1.f) * 127.f;
        // Moves only after 0.7 steps, or noise would flip between two values all the time.
        if(fabsf(v - cc_now[i]) > 0.7f)
            cc_now[i] = static_cast<uint8_t>(v + 0.5f);
    }
}

void ReadSwitches()
{
    // The switches pull one pin to ground at each end and none in the middle.
    for(int i = 0; i < kSwitches; i++)
        cc_now[kPots + i] = !pin_a[i].Read() ? 0 : !pin_b[i].Read() ? 127 : 64;
}

// Sends one change per call. Messages sent back to back can get lost while USB is busy.
void SendNext()
{
    for(int i = 0; i < kPads; i++)
    {
        if(pad_now[i] == pad_sent[i])
            continue;
        uint8_t msg[3] = {static_cast<uint8_t>(pad_now[i] ? 0x90 : 0x80),
                          static_cast<uint8_t>(kFirstNote + i),
                          static_cast<uint8_t>(pad_now[i] ? 100 : 0)};
        midi.SendMessage(msg, 3);
        pad_sent[i] = pad_now[i];
        return;
    }
    for(int i = 0; i < kPots + kSwitches; i++)
    {
        if(cc_now[i] == cc_sent[i])
            continue;
        uint8_t msg[3] = {0xB0,
                          static_cast<uint8_t>(i < kPots ? kFirstPot + i : kFirstSwitch + i - kPots),
                          cc_now[i]};
        midi.SendMessage(msg, 3);
        cc_sent[i] = cc_now[i];
        return;
    }
}

int main()
{
    hw.Init();

    // S30 to S37 are A0 to A7.
    const Pin        pots[kPots] = {A0, A1, A2, A3, A4, A5, A6, A7};
    AdcChannelConfig adc[kPots];
    for(int i = 0; i < kPots; i++)
        adc[i].InitSingle(pots[i]);
    hw.adc.Init(adc, kPots);
    hw.adc.Start();

    pin_a[0].Init(D8, GPIO::Mode::INPUT, GPIO::Pull::PULLUP); // S09, closed when left
    pin_b[0].Init(D9, GPIO::Mode::INPUT, GPIO::Pull::PULLUP); // S10, closed when right
    pin_a[1].Init(D7, GPIO::Mode::INPUT, GPIO::Pull::PULLUP); // S08, closed when up
    pin_b[1].Init(D6, GPIO::Mode::INPUT, GPIO::Pull::PULLUP); // S07, closed when down

    System::Delay(20);
    for(int i = 0; i < kPots; i++)
    {
        smooth[i]  = hw.adc.GetFloat(i);
        cc_sent[i] = kUnsent;
    }
    cc_sent[kPots] = cc_sent[kPots + 1] = kUnsent;

    bool touch_ok = StartTouch();

    MidiUsbHandler::Config config; // the Daisy's own USB port
    midi.Init(config);
    midi.StartReceive();

    uint32_t last_touch = 0, last_check = 0;
    while(true)
    {
        const uint32_t now = System::GetNow(); // ms

        midi.Listen();
        while(midi.HasEvents())
        {
            MidiEvent e = midi.PopEvent();
            if(e.type == ControlChange && e.AsControlChange().control_number == kAskAll)
                for(auto &v : cc_sent)
                    v = kUnsent;
        }

        if(touch_ok && now - last_touch >= 4)
        {
            last_touch           = now;
            const uint16_t state = touch.Touched();
            for(int i = 0; i < kPads; i++)
                pad_now[i] = state >> i & 1;
            hw.SetLed(state);
        }
        if(now - last_check >= 1200)
        {
            last_check = now;
            touch_ok   = touch_ok ? TouchAnswers() : StartTouch();
            if(!touch_ok)
                std::fill(pad_now, pad_now + kPads, 0);
        }
        if(!touch_ok)
        {
            const uint32_t t = now % 1200;
            hw.SetLed(t < 120 || (t > 240 && t < 360));
        }

        ReadPots();
        ReadSwitches();
        SendNext();
        System::Delay(1);
    }
}
