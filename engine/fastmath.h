#pragma once

#include <stdint.h>

// The few functions the engine needs, without a C library: the browser build has none.
namespace parceltouch {

// Sine of x turns: Sin(0.25) is 1. Exact to about 0.000004.
inline float Sin(float x) {
    x -= __builtin_floorf(x + 0.5f);
    if (x > 0.25f) x = 0.5f - x;
    if (x < -0.25f) x = -0.5f - x;
    const float r = x * 6.2831853f, s = r * r;
    return r * (1.f + s * (-1.f / 6 + s * (1.f / 120 + s * (-1.f / 5040 + s * (1.f / 362880)))));
}

union Bits { float f; uint32_t u; };

// 2 to the power x, for x from -126 to 127. Below that it is 0.
inline float Exp2(float x) {
    if (x < -126.f) return 0.f;
    const float n = __builtin_floorf(x), r = (x - n) * 0.69314718f;
    Bits b;
    b.u = static_cast<uint32_t>(static_cast<int32_t>(n) + 127) << 23;
    return b.f * (1.f + r * (1.f + r * (0.5f + r * (1.f / 6 + r * (1.f / 24 + r * (1.f / 120 + r * (1.f / 720)))))));
}
inline float Exp(float x) { return Exp2(x * 1.4426950f); }

// For levels in dB: exact to about 0.03 dB.
inline float Log2(float x) {
    Bits b;
    b.f = x;
    const float n = static_cast<float>(static_cast<int32_t>(b.u >> 23) - 127);
    b.u = (b.u & 0x7FFFFF) | 0x3F800000;
    return n + (b.f - 1.f) * (1.4249f - 0.4249f * (b.f - 1.f) + 0.16f * (b.f - 1.f) * (b.f - 2.f));
}

inline float Abs(float x) { return x < 0.f ? -x : x; }
template <typename T> inline T Min(T a, T b) { return a < b ? a : b; }
template <typename T> inline T Max(T a, T b) { return a > b ? a : b; }

// Leaves quiet sound as it is and rounds off what is above 0.7, so the sum never clips.
inline float SoftClip(float x) {
    const float a = Abs(x);
    if (a <= 0.7f) return x;
    const float y = 1.f - 0.09f / (a - 0.4f);
    return x < 0.f ? -y : y;
}

};
