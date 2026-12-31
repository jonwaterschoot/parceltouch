#include "controller_ui.h"
#include "display/intro.h"

#include <algorithm>
#include <cmath>
#include <cstring>

using namespace daisy;
using namespace parceltouch;

static constexpr uint8_t kUnsent = 0xFF; // no MIDI value, so the next pass sends the real one
static constexpr uint32_t kFrameMs = 8; // between two parts of the screen, so all of it takes 64 ms
static constexpr uint8_t kChannelBits = kMidiChannel - 1;

void ControllerUI::Init(DaisySeed& hw, Sound& sound) {
    _sound = &sound;
    _touch.Init(hw);
    _oled.Init(_touch.pads().Bus());

    auto& k = _touch.knobs();
    AnalogControl* pots[kPots] = { &k.s30(), &k.s31(), &k.s32(), &k.s33(), &k.s34(), &k.s35(), &k.s36(), &k.s37() };
    std::copy(pots, pots + kPots, _pot);

    // Start at the real positions, or every pot would sweep up from 0.
    System::Delay(20);
    for (uint8_t i = 0; i < kPots; i++) _smooth[i] = _pot[i]->GetRawFloat();
    _resend_all();

    MidiUsbHandler::Config config; // the Daisy's own USB port
    _midi.Init(config);
    _midi.StartReceive();
    _start = System::GetNow();
    _alone.Init(sound, _screen);
    _alone.Enter();
}

void ControllerUI::Process(DaisySeed& hw) {
    const uint32_t now = System::GetNow();
    _receive();
    if (_followed && static_cast<int32_t>(now - _follow_until) > 0) { _followed = false; _oled.Mirror(false); }
    if (now - _last_scan >= kPadScanMs) {
        _last_scan = now;
        _oled.WaitIdle(); // the touch chip needs the bus
        _touch.Process();
        // Not the driver's touch callback: it waits up to 4 scans to measure velocity. A game gets no velocity.
        for (uint8_t i = 0; i < kPads; i++) _pad_now[i] = _touch.pads().IsTouched(i);
        if (!_game && now - _start > 100) { // the pots have settled
            float velocity[kPads];
            for (uint8_t i = 0; i < kPads; i++) velocity[i] = _touch.pads().Velocity(i);
            _alone.Process(_pad_now, velocity, _cc_now, now);
        }
        _show_moves(now);
        if (_touch.pads().HasTouch()) _intro = false;
        // Also without a screen, or the intro would still wait for a page that follows the board later.
        if (_intro) _intro = DrawIntro(_oled, now - _start);
        if (_oled.Drawing()) {
            if (!_intro) _screen.Draw(_oled, now);
            _oled.Service();
        }
    }
    _read_pots();
    _read_switches();
    _send_next(now);
    _show_led(hw, now);
}

void ControllerUI::_receive() {
    _midi.Listen();
    while (_midi.HasEvents()) {
        MidiEvent e = _midi.PopEvent();
        if (e.type == SystemCommon) {
            if (e.sc_type == SystemExclusive && e.sysex_message_len == sizeof(kFollow) && !std::memcmp(e.sysex_data, kFollow, sizeof(kFollow)))
                _follow(System::GetNow());
        } else if (e.type == ControlChange && e.data[0] == kAskAll) _resend_all();
        else if (e.type == ControlChange && e.data[0] == kBye) {
            if (_game) _alone.Enter();
            _game = false;
        } else if (e.type == ControlChange && e.data[0] >= kShowSlots && e.data[0] <= kShowDesk) _screen.Message(e.data[0], e.data[1]);
        else if (e.type == ControlChange) {
            if (e.data[0] == kParts) { // only a game sends this, as soon as it connects
                if (!_game) _alone.Leave(System::GetNow());
                _game = true;
                _sound->Volume(1.f);
            }
            if (e.data[0] == kVolume) {
                const float x = e.data[1] / 127.f;
                _sound->Volume(x * (1.5f - 0.5f * x)); // as in standalone.cpp
            } else _sound->Post(kControl, e.data[0], e.data[1]);
            if (e.data[0] == kCue && e.data[1] == kWrong) _screen.Wrong(System::GetNow());
        } else if (e.type == ProgramChange) {
            _sound->Post(kScale, e.data[0], 0);
            _screen.Scale(e.data[0]);
        } else if (e.type == NoteOn || e.type == NoteOff) { // the keys. libDaisy calls a note with octave 0 a NoteOff, and a game sends no real ones
            _sound->Post(kKey, e.data[0], e.type == NoteOn ? e.data[1] : 0);
        } else if (e.type == ChannelPressure) {
            _sound->Post(kHold, e.data[0] & 63, e.data[0] >> 6);
        } else if (e.type == PolyphonicKeyPressure && e.channel >= kPictureChannel - 1) {
            const uint8_t row = e.channel - (kPictureChannel - 1);
            _screen.Column(row & 3, e.data[0], e.data[1] | (row >> 2) << 7);
        } else if (e.type == PolyphonicKeyPressure) {
            _sound->Post(kLength, e.data[0], e.data[1]);
        } else if (e.type == PitchBend) {
            _sound->Post(kTempo, e.data[0], e.data[1]);
            _screen.Tempo(e.data[0] | e.data[1] << 7);
        }
    }
}

void ControllerUI::_resend_all() {
    std::fill(_cc_sent, _cc_sent + kControls, kUnsent);
}

// Every request gets everything again, because a message that is lost over USB is not reported.
void ControllerUI::_follow(uint32_t now) {
    _followed = true;
    _follow_until = now + kFollowMs;
    _oled.Mirror(true);
    _pad_again = (1 << kPads) - 1;
    _resend_all();
}

void ControllerUI::_read_pots() {
    for (uint8_t i = 0; i < kPots; i++) {
        // AnalogControl's own smoothing does nothing at this rate, so it happens here.
        _smooth[i] += 0.08f * (_pot[i]->GetRawFloat() - _smooth[i]);
        // Pots rarely reach the very ends, so stretch the range by 1 % on both sides.
        const float v = std::clamp((_smooth[i] - 0.01f) / 0.98f, 0.f, 1.f) * 127.f;
        // Moves only after 0.7 steps, or noise would flip between two values all the time.
        if (fabsf(v - _cc_now[i]) > 0.7f) _cc_now[i] = static_cast<uint8_t>(v + 0.5f);
    }
}

void ControllerUI::_read_switches() {
    // B is the left switch. It lies flat: the driver's "up" is right.
    const int left = _touch.switches().B(), right = _touch.switches().A();
    _cc_now[kPots]     = left == Switch3::POS_DOWN ? 0 : left == Switch3::POS_UP ? 127 : 64;
    _cc_now[kPots + 1] = right == Switch3::POS_UP ? 0 : right == Switch3::POS_DOWN ? 127 : 64;
    _cc_now[kPots + 2] = kSoundVersion;
    _cc_now[kPots + 3] = _alone.Instrument();
}

// Names the control that moved last on the OLED. A pot counts as moved after 2 of 127 steps.
void ControllerUI::_show_moves(uint32_t now) {
    if (now - _start < 1000) { std::copy(_cc_now, _cc_now + kControls, _cc_seen); return; } // the start is not a move
    for (uint8_t i = 0; i < kPots; i++) {
        if (abs(_cc_now[i] - _cc_seen[i]) < 2) continue;
        _cc_seen[i] = _cc_now[i];
        _intro = false;
        _screen.Pot(i, _cc_now[i], now);
    }
    for (uint8_t i = 0; i < 2; i++) {
        const uint8_t c = kPots + i;
        if (_cc_now[c] == _cc_seen[c]) continue;
        _cc_seen[c] = _cc_now[c];
        _intro = false;
        _screen.Switch(i, _cc_now[c] / 63, now);
    }
}

// Sends one change per call. Messages sent back to back can get lost while USB is busy.
// A part of the screen is long, so the next message waits a little more, and it goes only when nothing else does.
void ControllerUI::_send_next(uint32_t now) {
    static constexpr uint8_t others[4] = { kLeftSwitch, kRightSwitch, kHasSound, kInstrument };
    if (_followed && now - _frame_at < 3) return;
    for (uint8_t i = 0; i < kPads; i++) {
        if (_pad_now[i] == _pad_sent[i] && !(_pad_again & (1 << i))) continue;
        _pad_again &= ~(1 << i);
        uint8_t msg[3] = { static_cast<uint8_t>((_pad_now[i] ? 0x90 : 0x80) | kChannelBits),
                           static_cast<uint8_t>(kFirstNote + i),
                           _pad_now[i] ? kVelocity : uint8_t(0) };
        _midi.SendMessage(msg, 3);
        _pad_sent[i] = _pad_now[i];
        return;
    }
    for (uint8_t i = 0; i < kControls; i++) {
        if (_cc_now[i] == _cc_sent[i]) continue;
        uint8_t msg[3] = { static_cast<uint8_t>(0xB0 | kChannelBits),
                           i < kPots ? static_cast<uint8_t>(kFirstPot + i) : others[i - kPots],
                           _cc_now[i] };
        _midi.SendMessage(msg, 3);
        _cc_sent[i] = _cc_now[i];
        return;
    }
    if (!_followed || now - _frame_at < kFrameMs) return;
    uint8_t frame[synthux::Oled::kFrameBytes];
    const int size = _oled.Frame(frame);
    if (!size) return;
    _midi.SendMessage(frame, size);
    _frame_at = now;
}

// On while a pad is touched, 2 blinks when the touch chip does not answer. Flashes when autoplay goes on or off.
void ControllerUI::_show_led(DaisySeed& hw, uint32_t now) {
    const uint32_t t = now % 1200;
    const int light = _game ? -1 : _alone.Light(now);
    if (light >= 0) { hw.SetLed(light); return; }
    hw.SetLed(_touch.pads().Answers() ? _touch.pads().HasTouch() : t < 120 || (t > 240 && t < 360));
}
