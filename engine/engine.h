#pragma once

#include <stddef.h>
#include <stdint.h>
#include "messages.h"

namespace parceltouch {

// All sounds of the game: voices, taps, loops, rewards, tone, echo.
// Runs on the Daisy (firmware/sound.cpp) and in the browser (engine/web.cpp). No heap, no C library.
//
// Init() calculates every voice once into tables. A note only plays a table back, which costs
// a phone little enough to stay smooth.
class Engine {
public:
    static constexpr uint32_t kTableRate = 48000;
    static constexpr size_t kTableSamples = (91200 + 28800 + 115200 + 62400 + 108000 + 2 * 192001) * 3 + 20160 + 134400 + 2 * 32768; // the last part is for what comes in
    static constexpr size_t kMaxBlock = 128;

    // echo_size: at least 0.57 s of samples, or slow tempos get a shorter echo.
    // echo_a and echo_b have to be zero.
    void Init(float rate, int16_t* tables, float* echo_a, float* echo_b, size_t echo_size);
    // Call it from the same thread as Process().
    void Message(uint8_t status, uint8_t a, uint8_t b);
    // At most kMaxBlock samples.
    // in_left and in_right: sound from outside, or nothing.
    void Process(float* left, float* right, size_t size, const float* in_left = nullptr, const float* in_right = nullptr);

    // For whoever keeps time with the loops.
    uint32_t Beats() const { return _beats; }       // counts up on each beat
    uint32_t SinceBeat() const { return _since_beat; } // samples, from the end of the last block
    uint8_t Beat() const { return _beat; }          // 0 to 3 in the bar
    uint8_t Bar() const { return _beat_bar; }

    // Hz of a degree of a scale. 0 is the root, others continue in the next octaves.
    static float Degree(uint8_t scale, int degree);
    static int Semitone(uint8_t scale, int degree); // above the root

private:
    enum Kind : uint8_t { TREE, DROP, BRAIN, PAD, GLITCH, TAPE, DRUM, SCREAM, WILD, KINDS }; // the tape goes through the filters of BRAIN, the drums through those of PAD, the two screams through those of TREE
    static constexpr uint8_t kTuned = 4, kBuses = 5, kNotes = 64, kSongSlots = 4, kScreamKeys = 4, kNoKey = 255, kRiffKey = 128;

    struct Note {
        const int16_t* data;
        uint32_t length;
        uint32_t loop;   // how far it jumps back at the end, 0 for a note that ends there
        uint32_t wait;   // samples until it starts
        uint64_t at, step; // 32.32
        float gain, to;  // gain glides to this
        float full;      // gain as asked for
        Kind kind;
        int8_t song;     // -1 for a tap
        uint8_t key;     // what stops it, kNoKey for nothing
        uint32_t hold;   // samples until it fades out, UINT32_MAX for never
        float fade;      // per sample, once hold is over
        float sink;      // seconds the fade takes
        bool held;       // goes on after hold
        float wild;      // 0 to 1, how much of the wild scream a key gets
        uint32_t order;  // counts up, to find the oldest
        bool back;       // plays from its end to its start
        bool shaped;     // from an instrument: the knobs for length and drift work on it
        float rise;      // seconds the gain takes to glide
        float shape;     // what the length knob makes of its level so far
        float sway, sway_step; // turns, and turns per second
    };
    // A string that sounds only when something outside shakes it.
    struct String {
        float line[1024];
        uint8_t key;
        bool wild, held;
        float hz, last;
        uint32_t at, order;
        uint32_t left;   // samples until it is damped, when it is not held
        uint32_t rest;   // samples until it is silent after that
    };
    // A piece of what came in, played again.
    struct Grain { float back, speed; uint32_t at, length; }; // back: samples behind the present
    // The loop of a Spotykach key: slices of tape, one after the other.
    struct Deck {
        int degree;
        uint8_t step;
        bool on, held;
        float next;      // samples until the next slice
        uint32_t left;   // samples until it ends, when it is not held
    };
    struct Song {
        uint8_t kinds;   // one bit each
        int8_t reward;   // -1 for the loops while sorting
        const int8_t* chords;
        uint8_t step, bar;
        bool started;
        float next;      // samples until step
        uint16_t phrase[kTuned][2]; // bit n is step n
        int run;
        float gain, fade; // fade is per sample
    };
    struct Filter { float b0, b1, b2, a1, a2; };
    struct State { float z1, z2; };
    struct Crush { float at, held[2]; };

    void _render(Kind k, uint8_t pitch, int16_t* out);
    static void _render_scream(Kind k, float hz, int16_t* out);
    static uint32_t _close_loop(int16_t* x, uint32_t end, float period);
    Note* _play(Kind k, int semitone, float wait, float gain, int8_t song);
    Note* _note(Kind k, int degree, float seconds, float gain = 1.f, int8_t song = -1);
    void _line(Kind k, const int8_t* degrees, uint8_t count, float gap, float wait, float gain);
    void _parcel(uint8_t parcel, int degree, float seconds);
    void _cue(uint8_t cue);
    void _slice(int degree, uint8_t step, float wait, float hold, float gain);
    void _drum(uint8_t drum, float semitone, float seconds, float gain);
    void _run_decks(size_t size);
    void _even_out();
    void _tune_string(uint8_t key, float hz, bool wild, uint32_t left);
    void _shake_strings(const float* in, size_t size);
    void _outside(const float* const* in, float* left, float* right, size_t size);
    static void _grit_up(float amount, float drive, float even, Crush& c, float rate, float* left, float* right, size_t size);
    void _sweep(float* left, float* right, size_t size);
    void _phrase(uint8_t instrument, float wait);
    void _unwrap(uint8_t instrument);
    void _key_down(uint8_t key, uint8_t octave);
    void _key_length(uint8_t key, uint8_t length);
    void _riff(uint8_t instrument, uint8_t count);
    void _stop(uint8_t key, float sink = 0.12f);
    void _key_hold(uint8_t key, bool held);
    void _room_for_scream();
    void _mix_scream(Note& n);
    int _wander(int from, int lo, int hi);
    int _chord_tone(int degree) const;

    void _new_song(int8_t reward);
    void _fade(float seconds);
    void _set_song(uint8_t value);
    void _follow(uint8_t bar);
    void _new_phrases(Song& x);
    void _compose(int8_t slot, float wait);
    void _run_songs(size_t size);

    void _tune(uint8_t kind);
    static void _filter(const Filter& f, State& s, float* x, size_t size);
    static float _glide(float& value, float target, float rate) { return value += (target - value) * rate; }

    uint32_t _random() { _seed ^= _seed << 13; _seed ^= _seed >> 17; _seed ^= _seed << 5; return _seed; }
    float _chance() { return static_cast<float>(_random() >> 8) * (1.f / 16777216.f); }
    template <size_t N> int _pick(const int8_t (&x)[N]) { return x[_random() % N]; }
    float _step_time() const { return 15.f / _tempo * _rate; } // samples. 4 steps make a beat, 16 a bar

    float _rate = 48000.f;
    uint32_t _seed = 0x9E3779B9;
    const int16_t* _table[KINDS][3] = {};
    uint32_t _loop[KINDS][3] = {};
    uint32_t _order = 0;
    Note _notes[kNotes] = {};
    Song _songs[kSongSlots] = {};
    int8_t _now = 0; // the song that is not on its way out
    static constexpr uint32_t kRing = 32768; // a power of 2, 0.68 s
    int16_t* _ring[2] = {};
    uint32_t _ring_at = 0;
    Grain _grain = {};
    float _grain_next = 0.f, _in_sway = 0.f;
    float _in_to = 0.f, _in = 0.f, _excite_to = 0.f, _excite = 0.f;
    float _in_low[2] = {}, _fast = 0.f, _slow = 0.f, _in_shape = 1.f;
    float _push = 0.f; // how much the outside drives the screams now
    String _strings[4] = {};
    bool _shaken = false; // strings may still ring
    Deck _decks[7] = {};
    uint8_t _key = kNoKey; // for the notes that start now
    int _melody = 2; // the last degree a tap played, so taps in a row form a line

    uint8_t _scale = 0, _parts = kTaps | kSongs;
    float _tempo = 72.f;
    float _tone_to[kTuned + 1] = {}, _tone[kTuned + 1] = {}; // the last is for what comes in
    float _echo_to = 0.5f, _echo = 0.5f, _loops_to = 0.5f, _loops = 0.5f;
    float _trim_to = 1.f, _trim = 1.f; // evens out what the tone knob adds
    float _bright_to = 0.f, _bright = 0.f; // the upper half of the tone knob without a game
    float _long = 0.5f, _drift = 0.f, _grit_to = 0.f, _grit = 0.f;
    Crush _crush = { 1.f, {} }, _crush_all = { 1.f, {} };
    float _dirt_to = 0.f, _dirt = 0.f, _cut_to = 0.5f, _cut = 0.5f; // over everything
    State _cut_z[2] = {};
    float _taps_on = 1.f, _songs_on = 1.f, _echo_on = 1.f;

    Filter _low[kTuned + 1] = {}, _high[kTuned + 1] = {}, _dull = {};
    State _low_z[kTuned + 1][2] = {}, _high_z[kTuned + 1][2] = {}, _dull_z = {}; // [0] taps, [1] loops. For what comes in: left, right
    float* _echo_a = nullptr;
    float* _echo_b = nullptr;
    size_t _echo_size = 0, _echo_at = 0;
    float _echo_time = 0.f;
    float _level = 0.f, _squeeze = 1.f, _limit = 1.f, _peak = 0.f;
    uint32_t _since_peak = 0; // samples
    static constexpr size_t kAhead = 144; // 3 ms
    float _ahead[kAhead][2]; // cleared in Init()
    size_t _ahead_at = 0;

    uint32_t _beats = 0, _since_beat = 0;
    uint8_t _beat = 0, _beat_bar = 0;

    float _bus[kBuses][2][kMaxBlock];
};

};
