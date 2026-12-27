#include "sound.h"
#include "config.h"

#include <algorithm>
#include "../engine/fastmath.h"

using namespace daisy;
using namespace parceltouch;

static constexpr size_t kEchoSize = 28800; // 0.6 s at 48 kHz

static int16_t DSY_SDRAM_BSS tables[Engine::kTableSamples];
static float DSY_SDRAM_BSS echo_a[kEchoSize];
static float DSY_SDRAM_BSS echo_b[kEchoSize];
static Sound* self = nullptr;

void Sound::Init(DaisySeed& hw) {
    self = this;
    hw.SetAudioSampleRate(SaiHandle::Config::SampleRate::SAI_48KHZ);
    hw.SetAudioBlockSize(kBlock);
    // The SDRAM keeps its content over a reset, and nothing clears it at startup.
    std::fill(echo_a, echo_a + kEchoSize, 0.f);
    std::fill(echo_b, echo_b + kEchoSize, 0.f);
    _engine.Init(hw.AudioSampleRate(), tables, echo_a, echo_b, kEchoSize);
    _engine.Message(kControl, kParts, 0); // silent until the standalone part or a game says otherwise
    hw.StartAudio(_callback);
}

void Sound::Post(uint8_t status, uint8_t a, uint8_t b) {
    const uint8_t head = _head.load(std::memory_order_relaxed), next = (head + 1) % kQueue;
    if (next == _tail.load(std::memory_order_acquire)) return; // full
    _queue[head][0] = status;
    _queue[head][1] = a;
    _queue[head][2] = b;
    _head.store(next, std::memory_order_release);
}

void Sound::_callback(AudioHandle::InputBuffer in, AudioHandle::OutputBuffer out, size_t size) {
    self->_process(in, out, size);
}

void Sound::_process(const float* const* in, float** out, size_t size) {
    uint8_t tail = _tail.load(std::memory_order_relaxed);
    while (tail != _head.load(std::memory_order_acquire)) {
        const uint8_t* m = _queue[tail];
        if (m[0] == kControl && m[1] == kParts) _input_to = m[2] & kInput ? 1.f : 0.f;
        _engine.Message(m[0], m[1], m[2]);
        tail = (tail + 1) % kQueue;
        _tail.store(tail, std::memory_order_release);
    }
    _engine.Process(out[0], out[1], size, in[0], in[1]);
    for (size_t i = 0; i < size; i++) {
        _input += (_input_to - _input) * 0.002f; // about 10 ms, so it never clicks
        _volume += (_volume_to - _volume) * 0.002f;
        out[0][i] = SoftClip(out[0][i] * kOutputLevel * _volume + in[0][i] * _input);
        out[1][i] = SoftClip(out[1][i] * kOutputLevel * _volume + in[1][i] * _input);
    }
}
