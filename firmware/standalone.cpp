#include "standalone.h"

#include <algorithm>

using namespace parceltouch;

// Pads P03 to P09 are keys 1 to 7, as the racks in the game. In the room they are the instruments.
static constexpr uint8_t kFirstKey = 3, kLatchPad = 0, kNextPad = 0, kPatternPad = 2, kFirstMod = 10, kFader = 6;
static constexpr uint32_t kTap = 300, kStay = 4000, kBothMs = 2000; // ms: the longest tap, and how long a mod stays on after one,
                                                                       // and how long P10 and P11 are held for autoplay
static constexpr uint8_t kMeasured = 5; // scans until the pad driver knows the velocity, 20 ms

void Standalone::Enter() {
    _sound->Post(kControl, kFade, 5);
    _sound->Post(kControl, kSong, 0);
    _sound->Post(kControl, kParts, kTaps | kSongs); // the loops are only for autoplay
    std::fill(_pot, _pot + kPots, kOff); // so that all are sent
    _layer = kVolumeLayer;
    _tapped = false;
    _sound->Post(kControl, kLineIn, static_cast<uint8_t>(_level[kInputLayer] + 0.5f));
    _sound->Post(kControl, kExcite, static_cast<uint8_t>(_level[kExciteLayer] + 0.5f));
    _release_all();
    _screen->Leave();
}

void Standalone::_release_all() {
    std::fill(_was, _was + kPads, false);
    std::fill(_scans, _scans + kPads, 0);
    for (uint8_t k = 0; k < kKeys; k++) _let_go(k);
    _down = _set = 0;
    _at = kOff;
}

void Standalone::_let_go(uint8_t key) {
    if (_held[key] != kOff) _sound->Post(kHold, _held[key], 0);
    _held[key] = kOff;
}

// One fader for three levels. After a change of layer it is not where the level is, so the level does not jump
// there: it moves along with the fader, and the two meet at the ends.
void Standalone::_fader(uint8_t v, uint32_t now) {
    float& level = _level[_layer];
    const float was = _pot[kFader];
    if (_pot[kFader] == kOff) level = v; // at the start it is the volume
    else level += v > was ? (127.f - level) * (v - was) / (127.f - was) : level * (v - was) / was;
    _mod_until = now + kStay;
    if (_layer == kVolumeLayer) {
        const float x = level / 127.f;
        _sound->Volume(x * (1.5f - 0.5f * x)); // full is the level in a game, the middle a third less
    } else _sound->Post(kControl, _layer == kInputLayer ? kLineIn : kExcite, static_cast<uint8_t>(level + 0.5f));
}

// Held, the pad works for as long as it is down. A tap keeps it on for a while, for one hand or a mouse.
void Standalone::_mod(uint8_t layer, bool down, uint32_t now) {
    if (down) {
        const bool again = _tapped && _layer == layer;
        _tapped = false;
        _layer = again ? static_cast<uint8_t>(kVolumeLayer) : layer;
        _mod_at = _mod_until = now;
    } else if (_layer == layer) {
        _tapped = now - _mod_at < kTap && _mod_until == _mod_at; // not when the fader has moved
        if (!_tapped) _layer = kVolumeLayer;
        _mod_until = now + kStay;
    }
}

// Held together, the two mods do nothing by themselves.
void Standalone::_both(bool held, uint32_t now) {
    if (held) { _layer = kVolumeLayer; _tapped = false; }
    if (held && !_both_held) { _both_at = now; _both_done = false; }
    _both_held = held;
    if (!held || _both_done || now - _both_at < kBothMs) return;
    _both_done = true;
    if (_owl.On()) {
        _owl.Stop(now);
        std::fill(_pot + 1, _pot + 5, kOff); // tone, length, drift and grit are where the knobs are
    } else _owl.Start(_pot[2], _pot[3], now);
}

void Standalone::_pots(const uint8_t* controls, uint32_t now) {
    for (uint8_t i = 0; i < kPots; i++) {
        const uint8_t v = controls[i];
        if (v == _pot[i]) continue;
        if (i == kFader) _fader(v, now);
        if (_owl.On() && i > 0 && i < 5 && _pot[i] != kOff) { // those of the owl's desk
            if (_owl.Turn(i - 1, _pot[i], v)) _pot[i] = v;
            continue;
        }
        _pot[i] = v;
        if (i == 0) _sound->Post(kControl, kEcho, v);
        else if (i < 5) _sound->Post(kControl, kBright + i - 1, v); // tone, length, drift, grit
        else if (i == 5) {
            const uint8_t scale = v * 7 / 128;
            if (scale != _scale) _release_all(); // a held key would go on in the old scale
            _scale = scale;
            _sound->Post(kScale, scale, 0);
            _screen->Scale(scale);
        } else if (i == 7) {
            _tempo = 40 + (v * 160 + 63) / 127;
            _sound->Post(kTempo, _tempo & 127, _tempo >> 7);
            _screen->Tempo(_tempo);
        }
    }
}

void Standalone::_press(uint8_t pad) {
    const int key = pad - kFirstKey;
    if (_mode == kRoom) return; // a phrase waits for the velocity
    if (_mode == kPlay && pad == kNextPad) { // without a sound, so also in the middle of a recording. Held notes go on
        _instrument = (_instrument + 1) % kInstruments;
        _screen->Name();
        return;
    }
    if (_mode == kArp && pad == kPatternPad) { _pattern = static_cast<Pattern>((_pattern + 1) % kPatterns); return; }
    if (_mode == kArp && pad == kLatchPad) {
        _latch = !_latch;
        if (!_latch) _set = _down;
        return;
    }
    if (key < 0 || key >= kKeys) return;
    if (_mode == kPlay) { // sounds at once, the length follows when the velocity is known
        _held[key] = _instrument * 8 + key;
        _sound->Post(kKey, _held[key], _octave);
        _sound->Post(kHold, _held[key], 1);
        return;
    }
    if (!_down) { // the first finger starts a new set, on its own beat unless the arp runs
        if (!_set) { _due = 0; _at = kOff; }
        _set = 0;
    }
    _down |= 1 << key;
    _set |= 1 << key;
    _length[key] = 64;
}

void Standalone::_measured(uint8_t pad, uint8_t length) {
    const int key = pad - kFirstKey;
    if (key < 0 || key >= kKeys) return;
    if (_mode == kRoom) {
        if (key >= kInstruments) return;
        _strength = length;
        _instrument = key;
        _screen->Name();
        const uint8_t notes = 2 + length * 13 / 127; // 2 to 15
        _sound->Post(kControl, kRiff, key * 16 + notes);
        return;
    }
    _strength = length;
    _length[key] = length;
    if (_mode == kPlay) _sound->Post(kLength, _held[key], length); // P00 may have changed the instrument since
}

uint8_t Standalone::_next_key() {
    if (_pattern == kRandom) {
        _seed = _seed * 1664525 + 1013904223;
        int skip = (_seed >> 16) % __builtin_popcount(_set);
        for (uint8_t k = 0; k < kKeys; k++) if (_set & (1 << k) && skip-- == 0) return k;
    }
    const uint8_t low = __builtin_ctz(_set), high = 31 - __builtin_clz(_set);
    if (_at == kOff) { _rising = _pattern != kDown; return _rising ? low : high; }
    if (_pattern == kUp) _rising = true;
    if (_pattern == kDown) _rising = false;
    if (_pattern == kUpDown && (_rising ? _at >= high : _at <= low)) _rising = !_rising;
    for (int k = _at + (_rising ? 1 : -1); k >= 0 && k < kKeys; k += _rising ? 1 : -1) if (_set & (1 << k)) return k;
    return _rising ? low : high;
}

void Standalone::_arp(uint32_t now) {
    if (!_latch) _set = _down;
    if (!_set) return;
    if (_due && static_cast<int32_t>(now - _due) < 0) return;
    const uint32_t step = 30000 / _tempo; // eighth notes: two to a beat
    _due = _due && now - _due < step ? _due + step : now + step;
    _at = _next_key();
    _sound->Post(kKey, _instrument * 8 + _at, _octave);
    _sound->Post(kLength, _instrument * 8 + _at, _length[_at]);
    _lit_until[kFirstKey + _at] = now + step * 3 / 4;
}

void Standalone::Process(const bool* pads, const float* velocity, const uint8_t* controls, uint32_t now) {
    if (_tapped && static_cast<int32_t>(now - _mod_until) > 0) { _tapped = false; _layer = kVolumeLayer; }
    _pots(controls, now);
    const Mode mode = static_cast<Mode>(controls[kPots + 1] / 63);
    if (mode != _mode) {
        _mode = mode;
        _release_all();
        std::copy(pads, pads + kPads, _was); // a pad that is held stays silent until the next touch
        _latch = false;
    }
    _octave = controls[kPots] / 63;
    for (uint8_t i = 0; i < kPads; i++) {
        if (pads[i] && !_was[i]) {
            _seed += now;
            _scans[i] = 1;
            if (i < kFirstMod) _owl.Touched();
            _press(i);
        } else if (_scans[i]) _scans[i]++;
        // A tap that is shorter than the measurement counts with what there is.
        if (_scans[i] >= kMeasured || (_scans[i] > 1 && !pads[i])) {
            _scans[i] = 0;
            // A light tap measures about 0.25, a firm one 0.85.
            const float v = std::clamp((velocity[i] - 0.25f) / 0.6f, 0.f, 1.f);
            _measured(i, static_cast<uint8_t>(v * 127.f));
            _lit_until[i] = now + 200;
        }
        if (i >= kFirstMod && pads[i] != _was[i]) _mod(i - kFirstMod + kInputLayer, pads[i], now);
        const int key = i - kFirstKey;
        if (!pads[i] && _was[i] && key >= 0 && key < kKeys) {
            _down &= ~(1 << key);
            _let_go(key);
        }
        _was[i] = pads[i];
    }
    _both(pads[kFirstMod] && pads[kFirstMod + 1], now);
    if (_mode == kArp) _arp(now);
    if (_down || _set) _owl.Touched();
    _owl.Process(now);
    _show(now);
}

void Standalone::_show(uint32_t now) {
    static const char* const patterns[] = { "up", "down", "up+down", "random" };
    uint8_t lit = 0;
    for (uint8_t k = 0; k < kKeys; k++) {
        const uint8_t pad = kFirstKey + k;
        if (static_cast<int32_t>(_lit_until[pad] - now) > 0 || (_mode != kArp && _was[pad])) lit |= 1 << k;
    }
    if (_mode == kRoom && _owl.Phrase(now) >= 0) lit |= 1 << _owl.Phrase(now);
    Screen::Keys& k = _screen->keys;
    k.autoplay = _owl.On();
    k.room = _mode == kRoom;
    k.instrument = _instrument;
    k.detail = _mode == kArp ? patterns[_pattern] : nullptr;
    k.latch = _mode == kArp && _latch;
    k.lit = lit;
    k.set = _mode == kArp ? _set : 0;
    k.octave = _octave;
    k.strength = _strength;
    k.layer = _layer;
    k.level = static_cast<uint8_t>(_level[_layer] + 0.5f);
}
