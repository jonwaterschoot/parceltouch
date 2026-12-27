// The engine as a WebAssembly module for js/sound.js. Built by tools/build-engine.js.

#include "engine.h"

#define EXPORT(name) extern "C" __attribute__((export_name(#name)))

static parceltouch::Engine engine;
static int16_t tables[parceltouch::Engine::kTableSamples];
static constexpr size_t kEcho = 115200; // 0.6 s, up to 192 kHz
static float echo_a[kEcho], echo_b[kEcho];
static float out[2][parceltouch::Engine::kMaxBlock];

EXPORT(init) void init(float rate) { engine.Init(rate, tables, echo_a, echo_b, kEcho); }
EXPORT(message) void message(int status, int a, int b) { engine.Message(status, a, b); }
EXPORT(process) float* process(int size) { engine.Process(out[0], out[1], size); return out[0]; }
// The game has no input. For the tests: fill in[] first, left and then right.
static float in[2][parceltouch::Engine::kMaxBlock];
EXPORT(input) float* input() { return in[0]; }
EXPORT(processInput) float* process_input(int size) { engine.Process(out[0], out[1], size, in[0], in[1]); return out[0]; }
EXPORT(beats) uint32_t beats() { return engine.Beats(); }
EXPORT(sinceBeat) uint32_t since_beat() { return engine.SinceBeat(); }
EXPORT(beat) int beat() { return engine.Beat(); }
EXPORT(bar) int bar() { return engine.Bar(); }
EXPORT(degree) float degree(int scale, int n) { return parceltouch::Engine::Degree(scale, n); }

// clang turns some loops into these calls, and there is no C library to bring them.
extern "C" __attribute__((no_builtin)) void* memset(void* to, int value, size_t size) {
    for (size_t i = 0; i < size; i++) static_cast<uint8_t*>(to)[i] = static_cast<uint8_t>(value);
    return to;
}
extern "C" __attribute__((no_builtin)) void* memcpy(void* to, const void* from, size_t size) {
    for (size_t i = 0; i < size; i++) static_cast<uint8_t*>(to)[i] = static_cast<const uint8_t*>(from)[i];
    return to;
}
