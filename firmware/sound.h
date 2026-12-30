#pragma once

#include <atomic>
#include "../engine/engine.h"
#include "daisy_seed.h"
#include "nocopy.h"

namespace parceltouch {

// Plays the game's sound engine on the Daisy, and mixes in what comes from the audio input.
class Sound {
public:
    Sound() {}

    // Takes about a second: the engine calculates its voices here.
    void Init(daisy::DaisySeed& hw);
    // A message from the game, see engine/messages.h. From the main loop only.
    void Post(uint8_t status, uint8_t a, uint8_t b);
    uint32_t Beats() const { return _engine.Beats(); } // of the loops, counts up while they play
    // 0 to 1. A game always plays at 1.
    void Volume(float level) { _volume_to = level; }

private:
    NOCOPY(Sound)

    static constexpr size_t kBlock = 48; // 1 ms
    static constexpr uint8_t kQueue = 128; // a power of 2

    static void _callback(daisy::AudioHandle::InputBuffer in, daisy::AudioHandle::OutputBuffer out, size_t size);
    void _process(const float* const* in, float** out, size_t size);

    Engine _engine;
    // The main loop writes and the audio interrupt reads, so the engine changes only between two blocks.
    uint8_t _queue[kQueue][3] = {};
    std::atomic<uint8_t> _head { 0 }, _tail { 0 };
    float _input_to = 0.f, _input = 0.f;
    volatile float _volume_to = 1.f;
    float _volume = 0.f;
};

};
