#include "owl.h"

#include <algorithm>
#include <cstdlib>

using namespace parceltouch;

static constexpr uint32_t kBarBeats = 4, kWork = 24 * kBarBeats, kTune = 4 * kBarBeats; // beats: the loops of a round, then its tune
static constexpr uint8_t kRest = 4 * kBarBeats;
static constexpr uint8_t kMsgs[] = { kFilter, kLong, kDrift, kDirt };
static constexpr uint32_t kLightMs = 1000;

void Owl::Start(uint8_t length, uint8_t drift, uint32_t now) {
    const uint8_t middle[kKnobs] = { 64, length, drift, 0 };
    for (uint8_t i = 0; i < kKnobs; i++) _knobs[i] = { static_cast<float>(middle[i]), static_cast<float>(middle[i]), static_cast<float>(middle[i]), middle[i], 0 };
    _on = _light = true;
    _light_at = _then = now;
    _seed += now;
    _from = _sound->Beats();
    _beat = 0;
    _played = -kRest;
    _song = 0;
    _sound->Post(kControl, kLoops, 64); // a game may have left them silent
    _sound->Post(kControl, kCue, kVisit);
    _step(now);
}

void Owl::Stop(uint32_t now, bool quiet) {
    if (!_on) return;
    _on = _light = false;
    if (quiet) { _light_at = now - kLightMs; _sound->Post(kControl, kSong, 0); return; }
    _light_at = now;
    _sound->Post(kControl, kFade, 15);
    _sound->Post(kControl, kFilter, 64);
    _sound->Post(kControl, kDirt, 0);
    _sound->Post(kControl, kCue, kLeave);
}

int Owl::Light(uint32_t now) const {
    const uint32_t t = now - _light_at;
    if (!_light_at || t >= kLightMs) return -1;
    return _light ? t / 100 % 2 : t / 250 % 2; // on: five quick flashes. Off: two slow ones
}

bool Owl::Turn(uint8_t knob, uint8_t was, uint8_t v) {
    Knob& k = _knobs[knob];
    if (v == was || (!k.user && std::abs(v - was) < 3)) return false;
    k.at += v > was ? (127.f - k.at) * (v - was) / (127.f - was) : k.at * (v - was) / was;
    k.to = k.at;
    k.user = kRest;
    return true;
}

void Owl::Process(uint32_t now) {
    if (!_on) return;
    const float ms = now - _then;
    _then = now;
    const uint32_t beat = _sound->Beats() - _from;
    if (beat != _beat) { _beat = beat; _step(now); }
    for (uint8_t i = 0; i < kKnobs; i++) {
        Knob& k = _knobs[i];
        const float by = ms * 127.f / (k.to == k.middle ? 5200.f : 3400.f);
        k.at += std::clamp(k.to - k.at, -by, by);
        const uint8_t v = static_cast<uint8_t>(k.at + 0.5f);
        if (v != k.sent) _sound->Post(kControl, kMsgs[i], k.sent = v);
    }
}

// On every beat of the loops. Every two bars one gesture, further as the round goes on, and back a bar later.
void Owl::_step(uint32_t now) {
    static constexpr uint8_t order[] = { 0, 2, 1, 3 }; // in which the loops join: tree, brain, drop, pad
    const uint32_t round = _beat / (kWork + kTune), at = _beat % (kWork + kTune), in_two = _beat % (2 * kBarBeats);
    const bool tune = at >= kWork;
    uint8_t song = 16 + round % 5;
    if (!tune) {
        song = 0;
        for (uint32_t i = 0; i < 4 && i <= at / (4 * kBarBeats); i++) song |= 1 << order[(round + i) % 4];
    }
    if (song != _song) _sound->Post(kControl, kSong, _song = song);

    for (Knob& k : _knobs) {
        if (k.user && --k.user) continue;
        if (in_two == kBarBeats || tune || k.at == k.to) k.to = k.middle;
    }
    if (in_two || tune) return;
    if (_beat % (4 * kBarBeats) && static_cast<int32_t>(_beat) - _played >= kRest) {
        _instrument = (_instrument + 1 + _random() % 6) % 7; // never the same twice
        _sound->Post(kControl, kRiff, _instrument * 16 + 5);
        _phrase_until = now + 1500;
        _last = kKnobs;
        return;
    }
    const uint8_t i = _random() % kKnobs;
    Knob& k = _knobs[i == _last ? (i + 1) % kKnobs : i];
    if (k.user) return;
    _last = &k - _knobs;
    const float deep = 0.45f + 0.55f * at / kWork;
    const float to[kKnobs] = { _random() % 3 ? 64.f - 38.f * deep : 64.f + 25.f * deep, 64.f + 44.f * deep, 89.f * deep, 63.f * deep };
    k.to = to[_last];
}
