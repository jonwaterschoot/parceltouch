#include "engine.h"
#include "fastmath.h"

using namespace parceltouch;

static constexpr float kMakeUp = 5.3f; // dB, what the compressor takes away at full level
static constexpr float kFull = 0.45f; // peak level where overlapping sounds start to be held back, 1 is full scale. One tap stays below
static constexpr float kRoot = 146.83f; // D3, in Hz. PT.ROOT in js/scales.js

// The same scales as js/scales.js, in semitones above the root.
struct Scale { uint8_t length; int8_t steps[7]; };
static constexpr Scale kScales[] = {
    { 5, { 0, 2, 4, 7, 9 } },         // Major pentatonic
    { 5, { 0, 3, 5, 7, 10 } },        // Minor pentatonic
    { 7, { 0, 2, 3, 5, 7, 9, 10 } },  // Dorian
    { 7, { 0, 2, 4, 6, 7, 9, 11 } },  // Lydian
    { 5, { 0, 2, 3, 7, 8 } },         // Hirajoshi
    { 7, { 0, 1, 3, 5, 7, 8, 10 } },  // Phrygian
    { 6, { 0, 2, 4, 6, 8, 10 } },     // Whole tone
};
static constexpr uint8_t kScaleCount = sizeof(kScales) / sizeof(kScales[0]);

// Attacks stay under 15 ms, or a tap feels late.
// It is calculated at three pitches: low, and two more that are apart, in semitones from the root.
struct Voice { int8_t octave; uint32_t length; float pan, level; int8_t low, apart; };
static constexpr Voice kVoices[] = {
    { 1, 91200, -0.35f, 0.42f, 0, 6 },  // tree
    { 2, 28800, 0.35f, 0.34f, 0, 6 },   // drop
    { 1, 115200, 0.12f, 0.36f, 0, 6 },  // brain
    { 0, 62400, 0.f, 0.5f, 0, 6 },      // pad
    { 0, 20160, 0.f, 0.2f, 0, 6 }, // glitch, one pitch only
    { 1, 108000, 0.12f, 0.42f, 0, 6 },  // tape, four slices and one of air
    { 0, 134400, 0.f, 0.5f, 0, 6 }, // drums, seven of them one after the other, one pitch only
    { 0, 192001, -0.35f, 0.5f, -6, 12 }, // scream. The last second repeats
    { 0, 192001, -0.35f, 0.5f, -6, 12 }, // wild scream
};

static constexpr uint32_t kSlice = 21600; // samples, 0.45 s
static constexpr uint32_t kHit = 19200; // samples for each drum, 0.4 s
// About how fast each voice dies out by itself, per second. The length knob can hold most of it back.
static constexpr float kDecay[] = { 2.4f, 8.f, 2.1f, 3.6f, 0.f, 3.f, 9.f, 0.f, 0.f };

// Loop rhythms: the steps in a bar on which a kind plays, bit n is step n.
template <typename... T> static constexpr uint16_t Steps(T... n) { return static_cast<uint16_t>((0 | ... | (1 << n))); }
struct Rhythm { uint8_t count; uint16_t steps[5]; };
static constexpr Rhythm kRhythms[] = {
    { 4, { Steps(0), Steps(0, 8), Steps(4), Steps(0, 12) } },
    { 5, { Steps(2, 5, 8, 11, 14), Steps(0, 3, 6, 12), Steps(4, 6, 8, 14), Steps(2, 10), Steps(3, 5, 7) } },
    { 5, { Steps(6), Steps(2, 10), Steps(12, 14), 0, Steps(4, 7) } },
    { 4, { Steps(0, 6, 12), Steps(0, 8), Steps(0, 6, 10), Steps(0, 3, 8) } },
};
static constexpr int8_t kChords[4] = { 0, 3, 4, 2 }; // the scale degree each bar is built on

// For a finished stage: all four voices, chords of its own and a tune on the brain.
// tune: step, degree above the chord, played over two bars.
struct Reward { int8_t chords[4]; uint8_t count; int8_t tune[8][2]; };
static constexpr Reward kRewards[] = {
    { { 0, 3, 4, 0 }, 7, { { 0, 2 }, { 3, 4 }, { 6, 5 }, { 10, 4 }, { 16, 2 }, { 19, 1 }, { 22, 0 } } },
    { { 0, 4, 3, 1 }, 8, { { 0, 4 }, { 2, 5 }, { 4, 4 }, { 8, 2 }, { 16, 4 }, { 18, 5 }, { 20, 7 }, { 26, 5 } } },
    { { 3, 4, 0, 0 }, 6, { { 0, 0 }, { 4, 2 }, { 8, 4 }, { 12, 7 }, { 18, 5 }, { 24, 4 } } },
    { { 0, 1, 3, 4 }, 7, { { 2, 5 }, { 5, 4 }, { 8, 2 }, { 11, 4 }, { 18, 5 }, { 21, 7 }, { 24, 4 } } },
    { { 0, 3, 1, 4 }, 8, { { 0, 7 }, { 3, 5 }, { 6, 4 }, { 8, 5 }, { 14, 2 }, { 16, 4 }, { 22, 2 }, { 24, 0 } } },
};
static constexpr uint8_t kRewardCount = sizeof(kRewards) / sizeof(kRewards[0]);

static int SemitoneOf(uint8_t scale, int degree) {
    const Scale& s = kScales[scale];
    int octave = degree / s.length, step = degree % s.length;
    if (step < 0) { step += s.length; octave--; }
    return s.steps[step] + 12 * octave;
}

int Engine::Semitone(uint8_t scale, int degree) { return SemitoneOf(Min<uint8_t>(scale, kScaleCount - 1), degree); }

float Engine::Degree(uint8_t scale, int degree) {
    return kRoot * Exp2(static_cast<float>(SemitoneOf(scale, degree)) / 12.f);
}

// ---------------------------------------------------------------- voices

static float Attack(float t, float s) { return 1.f - Exp(-t / s); }

// The drums, made of sines and noise. Each has the noise of its own, so the rest of the engine plays the same without them.
static void RenderDrums(float level, int16_t* out) {
    static constexpr float kMetal[] = { 2.f, 3.f, 4.16f, 5.43f, 6.79f, 8.21f }; // ratios of a cymbal, as in the old drum machines
    static constexpr float kSpeed = Engine::kTableRate;
    uint32_t seed = 0x2545F491;
    for (uint32_t drum = 0; drum < 7; drum++) {
        float turn = 0.f, low = 0.f, slow = 0.f, last = 0.f, metal[6] = {};
        for (uint32_t i = 0; i < kHit; i++) {
            const float t = static_cast<float>(i) / kSpeed;
            seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
            const float noise = static_cast<float>(seed >> 8) * (2.f / 16777216.f) - 1.f, thin = noise - last; // thin: only its treble
            last = noise;
            low += 0.35f * (noise - low);
            slow += 0.08f * (noise - slow);
            const auto tone = [&](float hz) { turn += hz / kSpeed; if (turn >= 1.f) turn -= 1.f; return Sin(turn); };
            float y = 0.f;
            if (drum == 0) y = 1.5f * tone(48.f + 190.f * Exp(-t * 38.f)) * Exp(-t * 16.f) + 0.25f * low * Exp(-t * 300.f); // kick: falls fast, with a click
            if (drum == 1) y = 0.75f * tone(180.f + 90.f * Exp(-t * 60.f)) * Exp(-t * 22.f) + 0.7f * (low - slow) * Exp(-t * 17.f); // snare
            if (drum == 2) y = (0.9f * tone(1720.f) + 0.5f * Sin(486.f * t) + 0.25f * low) * Exp(-t * 85.f); // rimshot
            if (drum == 3) { // clap: three hands just after each other, then the room
                const float hands = t < 0.03f ? Exp(-(t - 0.01f * static_cast<float>(static_cast<int>(t * 100.f))) * 260.f) : Exp(-(t - 0.03f) * 24.f);
                y = 1.9f * (low - slow) * hands;
            }
            if (drum == 4 || drum == 5) { // hi-hat, closed and open
                float ring = 0.f;
                for (int m = 0; m < 6; m++) { metal[m] += 1050.f * kMetal[m] / kSpeed; if (metal[m] >= 1.f) metal[m] -= 1.f; ring += metal[m] < 0.5f ? 1.f : -1.f; }
                y = (0.05f * ring + 0.32f * thin) * Exp(-t * (drum == 4 ? 60.f : 9.f));
            }
            if (drum == 6) { // cowbell
                metal[0] += 562.f / kSpeed; if (metal[0] >= 1.f) metal[0] -= 1.f;
                metal[1] += 845.f / kSpeed; if (metal[1] >= 1.f) metal[1] -= 1.f;
                slow += 0.2f * ((metal[0] < 0.5f ? 0.5f : -0.5f) + (metal[1] < 0.5f ? 0.5f : -0.5f) - slow);
                y = 0.8f * slow * (0.5f * Exp(-t * 60.f) + 0.5f * Exp(-t * 11.f));
            }
            const float end = Min(1.f, static_cast<float>(kHit - 1 - i) / 960);
            *out++ = static_cast<int16_t>(Max(-1.f, Min(1.f, y * level * Min(1.f, i / 24.f) * end)) * 32767.f);
        }
    }
}

void Engine::_render(Kind k, uint8_t pitch, int16_t* out) {
    static constexpr float kTurn = 1.f / 6.2831853f;
    const Voice& v = kVoices[k];
    const float hz = kRoot * Exp2(static_cast<float>(v.octave) + (v.low + v.apart * pitch) / 12.f);
    if (k >= SCREAM) return _render_scream(k, hz, out);
    if (k == DRUM) return RenderDrums(v.level, out);
    const uint32_t fade = kTableRate * 3 / 100;
    float air = 0.f;
    for (uint32_t i = 0; i < v.length; i++) {
        const float t = static_cast<float>(i) / kTableRate;
        // Turns of the wave so far, without the whole ones: a float is too coarse for a long note.
        const auto turns = [&](float ratio) {
            const double x = static_cast<double>(hz * ratio) * i / kTableRate;
            return static_cast<float>(x - static_cast<double>(static_cast<uint32_t>(x)));
        };
        const float p = turns(1.f);
        float y = 0.f;
        switch (k) {
            case TREE: { // a breathy reed that sways
                const float q = p + 0.012f * kTurn * hz * Min(t, 0.6f) / 4.5f * Sin(4.5f * t);
                const float air = (_chance() * 2.f - 1.f) * 0.12f * Exp(-t * 14.f);
                y = (Sin(q) + 0.32f * Sin(2 * q) + 0.2f * Sin(3 * q) + 0.06f * Sin(5 * q) + air)
                    * Attack(t, 0.004f) * (0.55f + 0.45f * Attack(t, 0.09f)) * Exp(-t * 2.4f);
                break;
            }
            case DROP: { // a short drip with a bent start
                const float bend = hz * 0.004f * Exp(-t * 70.f);
                y = (Sin(p - bend) + 0.22f * Sin(turns(2.76f) - 2.76f * bend) * Exp(-t * 30.f)) * Attack(t, 0.0015f) * Exp(-t * 10.f);
                break;
            }
            case BRAIN: // a soft electric piano, no sharp overtones
                y = (Sin(p + 0.55f * kTurn * Exp(-t * 5.f) * Sin(p)) + 0.6f * Sin(turns(1.0035f))) * 0.62f * Attack(t, 0.005f) * Exp(-t * 2.1f);
                break;
            case PAD: { // a warm, round bass. The overtones keep it audible on phone speakers
                const float q = p + 1.5f * kTurn * (1.f - Exp(-t * 45.f));
                y = (Sin(q) + 0.5f * Sin(2 * q) + 0.18f * Sin(3 * q)) * Attack(t, 0.003f) * Exp(-t * 3.6f);
                break;
            }
            case TAPE: { // four slices, each with a colour of its own, so that a cut or a turn is heard
                const uint32_t in = i % kSlice;
                const float s = static_cast<float>(in) / kTableRate, noise = _chance() * 2.f - 1.f;
                air += 0.12f * (noise - air); // dull, below about 1 kHz
                switch (i / kSlice) {
                    case 0: // a struck key
                        y = (Sin(p + 0.9f * kTurn * Exp(-s * 9.f) * Sin(p)) + 0.3f * Sin(turns(2.004f))) * Exp(-s * 3.f);
                        break;
                    case 1: { // a bowed one that opens up
                        const float open = Min(1.f, s * 4.f);
                        y = (Sin(p) + 0.6f * open * Sin(2 * p) + 0.5f * open * open * Sin(3 * p) + 0.3f * open * open * Sin(4 * p)) * 0.7f * Exp(-s * 2.f);
                        break;
                    }
                    case 2: // a bell, an octave up
                        y = (0.8f * Sin(2 * p) + 0.4f * Sin(turns(5.41f)) * Exp(-s * 14.f) + 0.25f * Sin(p)) * Exp(-s * 4.f);
                        break;
                    case 3: // a tone in small puffs
                        y = (0.8f * Sin(p) + 0.3f * Sin(3 * p)) * (0.6f + 0.4f * Sin(14.f * s + 0.25f)) * Exp(-s * 2.5f);
                        break;
                    default: // air, that _slice() lays over the puffs
                        y = air * Exp(-s * 1.5f);
                }
                y *= Attack(s, 0.004f) * Min(1.f, static_cast<float>(kSlice - in) / 960);
                break;
            }
            default: { // a stuttering, coarse square
                static constexpr float notes[6] = { 110.f, 104.f, 147.f, 0.f, 98.f, 0.f };
                const uint32_t cut = i / 3360; // 70 ms
                if (notes[cut] > 0.f) y = (Sin(notes[cut] * t) < 0.f ? -0.5f : 0.5f) * Exp(-static_cast<float>(i % 3360) / kTableRate * 16.f);
            }
        }
        const float end = Min(1.f, static_cast<float>(v.length - i) / fade);
        out[i] = static_cast<int16_t>(Max(-1.f, Min(1.f, y * v.level * end)) * 32767.f);
    }
}

// The Audrey III: a plucked string in a loop with feedback, as heard from the next room. The feedback starts
// late and grows until the string sings one overtone by itself, then climbs to a higher one.
// There are two: gentle and wild. How hard a key is hit sets how much of each it gets.
struct Overtone {
    float times;        // of the pitch of the string: 1 is the note itself
    float from, grow;   // seconds until it starts, and until its feedback is at full strength
    float loud;         // where it stops growing
};
struct Scream {
    Overtone low, high;
    float leave;        // how much of the low one goes when the high one comes, 1 is all
    float push, ring;   // how fast the feedback grows and how fast the string decays, per second
    float wobble;       // of the pitch, 0.01 is 17 cents
    float wall;         // Hz, what is higher stays in the other room
    float drive;        // rounds the peaks off
    float level;        // evens out the two
};
static constexpr Scream kScreams[] = {
    { { 1.f, 0.2f, 0.5f, 0.24f }, { 2.f, 0.6f, 0.7f, 0.3f }, 0.75f, 11.f, 2.4f, 0.0035f, 1500.f, 1.f, 1.f },
    { { 2.f, 0.12f, 0.3f, 0.26f }, { 3.f, 0.8f, 0.5f, 0.32f }, 0.85f, 16.f, 3.f, 0.006f, 2600.f, 3.f, 0.72f },
};

static float Ramp(float x) { x = Max(0.f, Min(1.f, x)); return x * x * (3.f - 2.f * x); }

void Engine::_render_scream(Kind k, float hz, int16_t* out) {
    static constexpr uint32_t kLine = 1024; // room for 47 Hz
    static constexpr float kNarrow = 0.15f; // how close to an overtone the feedback listens
    const Voice& v = kVoices[k];
    const Scream& s = kScreams[k - SCREAM];
    const float period = kTableRate / hz, loss = 1.f - s.ring / hz, gain = (s.push + s.ring) / hz;
    float line[kLine] = {};
    // Plucked at a quarter of its length, without an offset.
    const uint32_t whole = static_cast<uint32_t>(period);
    for (uint32_t i = 0; i < whole; i++) {
        const float x = i / period;
        line[kLine - whole + i] = 0.7f * ((x < 0.25f ? 4.f * x : (1.f - x) * 1.3333f) - 0.5f);
    }
    struct Band { const Overtone& o; float turn, low, band; } bands[] = {
        { s.low, 6.2831853f * s.low.times * hz / kTableRate, 0.f, 0.f }, { s.high, 6.2831853f * s.high.times * hz / kTableRate, 0.f, 0.f } };
    float a = 0.f, b = 0.f, wall = 0.f, far = 0.f;
    const float shade = 1.f - Exp(-6.2831853f * s.wall / kTableRate);
    for (uint32_t i = 0; i < v.length; i++) {
        const float t = static_cast<float>(i) / kTableRate;
        // The string, one period ago.
        const float back = period * (1.f + s.wobble * Ramp(t - s.low.from) * Sin(5.2f * t)) - 1.f;
        const uint32_t n = static_cast<uint32_t>(back), at = i + 2 * kLine - n;
        const float now = line[at % kLine], before = line[(at - 1) % kLine], x = now + (before - now) * (back - n);
        const float dull = 0.25f * (x + b) + 0.5f * a; // a delay of one sample, counted in back
        b = a;
        a = x;
        // What comes back from the room: only near the overtones, and never more than the string loses at that level.
        const float climb = Ramp((t - s.high.from) / s.high.grow), strength[] = { Ramp((t - s.low.from) / s.low.grow) * (1.f - s.leave * climb), climb };
        float room = 0.f;
        for (int i = 0; i < 2; i++) {
            Band& f = bands[i];
            f.low += f.turn * f.band;
            f.band += f.turn * (dull - f.low - kNarrow * f.band);
            const float most = f.o.loud * s.ring / (s.push + s.ring), heard = kNarrow * f.band;
            room += heard / (1.f + Abs(heard) / most) * strength[i];
        }
        line[i % kLine] = dull * loss + room * gain;
        // Through the wall.
        const float bent = dull * (1.f + s.drive) / (1.f + s.drive * Abs(dull));
        wall += shade * (bent - wall);
        far += shade * (wall - far);
        out[i] = static_cast<int16_t>(Max(-1.f, Min(1.f, far * v.level * s.level * Attack(t, 0.003f))) * 32767.f);
    }
}

// Makes the end of a scream run on into an earlier part, so it can go on for as long as a key is held.
// Returns how far back that is: about 5 turns of the wobble, and whole periods of the string.
uint32_t Engine::_close_loop(int16_t* x, uint32_t end, float period) {
    static constexpr uint32_t kAbout = static_cast<uint32_t>(5 * kTableRate / 5.2f), kBlend = kTableRate / 10;
    uint32_t loop = kAbout;
    float least = 1e30f;
    const uint32_t half = static_cast<uint32_t>(period * 0.5f) + 1;
    for (uint32_t back = kAbout - half; back <= kAbout + half; back++) {
        float off = 0.f;
        for (uint32_t i = end - 1920; i < end; i += 5) {
            const float d = static_cast<float>(x[i] - x[i - back]);
            off += d * d;
        }
        if (off < least) { least = off; loop = back; }
    }
    for (uint32_t i = 0; i < kBlend; i++) {
        int16_t& to = x[end - kBlend + i];
        to = static_cast<int16_t>(to + (x[end - kBlend + i - loop] - to) * (static_cast<float>(i) / kBlend));
    }
    x[end] = x[end - loop]; // the sample after the last one, to read in between
    return loop;
}

void Engine::Init(float rate, int16_t* tables, float* echo_a, float* echo_b, size_t echo_size) {
    _rate = rate;
    _echo_a = echo_a;
    _echo_b = echo_b;
    _echo_size = echo_size;
    for (auto& x : _ahead) x[0] = x[1] = 0.f;
    // Three pitches for each voice, so that no note is stretched far.
    for (uint8_t k = 0; k < KINDS; k++) {
        for (uint8_t i = 0; i < (k == GLITCH || k == DRUM ? 1 : 3); i++) {
            _render(static_cast<Kind>(k), i, tables);
            _table[k][i] = tables;
            const Voice& v = kVoices[k];
            if (k >= SCREAM) _loop[k][i] = _close_loop(tables, v.length - 1, kTableRate / (kRoot * Exp2(v.octave + (v.low + v.apart * i) / 12.f)));
            tables += kVoices[k].length;
        }
    }
    for (auto& x : _ring) {
        x = tables;
        for (uint32_t i = 0; i < kRing; i++) x[i] = 0;
        tables += kRing;
    }
    for (uint8_t k = 0; k <= kTuned; k++) {
        _tone[k] = _tone_to[k] = 0.5f;
        _tune(k);
    }
    _echo_time = _step_time() * 1.5f;
    // Low-pass at 1800 Hz in the echo, 1 dB of resonance.
    const float w = 1800.f / rate, a = Sin(w) / (2.f * 1.122f), c = Sin(w + 0.25f), n = 1.f / (1.f + a);
    _dull = { (1.f - c) * 0.5f * n, (1.f - c) * n, (1.f - c) * 0.5f * n, -2.f * c * n, (1.f - a) * n };
    _new_song(-1);
}

// ---------------------------------------------------------------- notes

// semitone counts from the root in the voice's own octave.
// Returns nothing when that part is silent here.
Engine::Note* Engine::_play(Kind k, int semitone, float wait, float gain, int8_t song) {
    if (!(_parts & (song < 0 ? kTaps : kSongs))) return nullptr;
    // A free place, or the one that is closest to its end.
    Note* n = &_notes[0];
    uint32_t least = UINT32_MAX;
    for (Note& x : _notes) {
        const uint32_t left = x.data ? x.wait + x.length - (x.loop ? 0 : static_cast<uint32_t>(x.at >> 32)) : 0;
        if (left < least) { least = left; n = &x; }
    }
    const Voice& v = kVoices[k];
    const int above = semitone - v.low + v.apart / 2;
    const int near = k == GLITCH || k == DRUM || above < v.apart ? 0 : above < 2 * v.apart ? 1 : 2;
    const bool shaped = _key != kNoKey, drum = _key == kRiffKey + 5 || _key == kRiffKey + 6 || _key / 8 == 5 || _key / 8 == 6; // drums have no tune to keep
    float bend = 0.f; // semitones
    if (shaped && _drift > 0.f) bend = (_chance() * 2.f - 1.f) * _drift * (drum ? 5.f : 0.35f);
    const float speed = k == GLITCH ? Exp2(bend / 12.f) : Exp2((semitone - v.low - v.apart * near + bend) / 12.f);
    n->data = _table[k][near];
    n->length = v.length;
    n->loop = _loop[k][near];
    n->wait = static_cast<uint32_t>(Max(0.f, wait));
    n->at = 0;
    n->step = static_cast<uint64_t>(speed * (kTableRate / _rate) * 4294967296.f);
    n->full = gain / 32768.f;
    n->gain = n->to = k == WILD && _key != kNoKey ? 0.f : n->full; // a key starts gentle, _key_length() adds the rest
    n->kind = k;
    n->song = song;
    n->key = _key;
    // A scream holds on by itself, so it always gets an end.
    n->hold = k >= SCREAM ? static_cast<uint32_t>(1.3f * _rate) : UINT32_MAX;
    n->fade = 0.f;
    n->sink = k >= SCREAM ? 0.5f : 0.12f;
    n->held = false;
    n->wild = 0.f;
    n->order = _order++;
    n->back = false;
    n->rise = 0.01f;
    n->shaped = shaped;
    n->shape = 1.f;
    n->sway = 0.f;
    n->sway_step = 2.5f + _chance() * 3.f;
    return n;
}

// degree counts from the root in the voice's own octave.
Engine::Note* Engine::_note(Kind k, int degree, float seconds, float gain, int8_t song) {
    return _play(k, SemitoneOf(_scale, degree), seconds * _rate, gain, song);
}

void Engine::_line(Kind k, const int8_t* degrees, uint8_t count, float gap, float wait, float gain) {
    for (uint8_t i = 0; i < count; i++) _note(k, degrees[i], wait + i * gap, gain);
}

// Steps through the scale, and turns back before it leaves the range.
int Engine::_wander(int from, int lo, int hi) {
    static constexpr int8_t steps[] = { -2, -1, -1, 1, 1, 2 };
    const int n = from + _pick(steps);
    return n < lo ? lo + 1 : n > hi ? hi - 1 : n;
}

int Engine::_chord_tone(int degree) const {
    const Song& x = _songs[_now];
    const int c = x.chords[x.bar % 4], tones[4] = { c, c + 2, c + 4, c - 3 };
    int best = tones[0];
    for (int t : tones) if (Abs(t - degree) < Abs(best - degree)) best = t;
    return best;
}

// The kind sets the voice. A star label answers upwards, a moon downwards, a heart not at all.
void Engine::_parcel(uint8_t parcel, int degree, float seconds) {
    static constexpr int8_t tails[3] = { 0, 2, -3 };
    const Kind k = static_cast<Kind>(parcel / 3 % kTuned);
    const int tail = tails[parcel % 3];
    _note(k, degree, seconds);
    if (k == DROP) {
        _note(k, degree + 1, seconds + 0.11f, 0.5f);
        _note(k, degree + 2, seconds + 0.22f, 0.25f);
    }
    if (tail) _note(k == DROP ? BRAIN : k, degree + tail, seconds + 0.26f, 0.45f);
}

void Engine::_cue(uint8_t cue) {
    static constexpr int8_t fall[] = { 5, 4, 3, 1, 0 }, drip[] = { 2, 0 }, twice[] = { 0, 0 }, chord[] = { 0, 2, 4 },
        sad[] = { 4, 3, 1, 0 }, up[] = { 0, 1, 2, 3, 4, 5 }, open[] = { 0, 2, 4, 5, 7, 9 }, in[] = { 0, 4 }, out[] = { 4, 0 };
    static constexpr float knocks[] = { 0.32f, 0.7f, 1.12f };
    switch (cue) {
        case kBack:     _note(PAD, 4, 0.f, 0.6f); break;
        case kNothing:  _note(PAD, 0, 0.f, 0.6f); break;
        case kWrong:    _play(GLITCH, 0, 0.f, 1.f, -1); break;
        case kPush:     _line(PAD, fall, 5, 0.09f, 0.f, 0.7f); break;
        case kThrow:    _line(DROP, drip, 2, 0.12f, 0.f, 1.f); break;
        case kSend:     _line(PAD, twice, 2, 0.3f, 0.f, 1.f); break;
        case kPacked:   _line(BRAIN, chord, 3, 0.12f, 0.3f, 0.7f); break;
        case kBankrupt: _line(TREE, sad, 4, 0.35f, 0.3f, 1.f); break;
        case kNewScale: _line(BRAIN, up, 6, 0.13f, 0.f, 1.f); break;
        case kArrived:
            // Three knocks, then the door opens. The times match SCENES in js/view.js.
            for (float t : knocks) _play(PAD, -5, t * _rate, 0.9f, -1);
            _line(BRAIN, open, 6, 0.2f, 1.7f, 1.f);
            break;
        case kVisit:    _line(BRAIN, in, 2, 0.12f, 0.f, 0.6f); break;
        case kLeave:    _line(BRAIN, out, 2, 0.12f, 0.f, 0.6f); break;
        default: break;
    }
}

// One slice of a loop, for a Spotykach. Every second one runs backwards. The drift knob brings in chance:
// another slice, the other way round, an octave off, or cut into grains. Times are in samples.
void Engine::_slice(int degree, uint8_t step, float wait, float hold, float gain) {
    uint8_t part = step % 4, grains = 1;
    bool back = step % 2;
    if (step && _drift > 0.f) { // the first answers the finger, so it stays as it is
        if (_chance() < _drift) { part = _random() % 4; back = _random() & 1; }
        if (_chance() < _drift * 0.4f) degree += (_random() & 1 ? 1 : -1) * kScales[_scale].length;
        if (_chance() < _drift * 0.6f) grains = 2 + _random() % 3;
    }
    // The air is never twice the same: soft or softer, and slow to come and go.
    if (part == 3) if (Note* n = _note(TAPE, degree, wait / _rate, gain * (0.1f + 0.35f * _chance()))) {
        n->data += 4 * kSlice;
        n->length = kSlice;
        n->back = back;
        n->gain = 0.f;
        n->rise = 0.04f + 0.12f * _chance();
        n->hold = static_cast<uint32_t>(hold * (0.4f + 0.5f * _chance()));
        n->sink = 0.1f + 0.25f * _chance();
    }
    const float each = hold / grains;
    for (uint8_t i = 0; i < grains; i++) {
        Note* n = _note(TAPE, degree, (wait + i * each) / _rate, gain);
        if (!n) return;
        n->data += part * kSlice;
        n->length = kSlice;
        n->hold = static_cast<uint32_t>(each);
        n->sink = grains > 1 ? 0.02f : 0.06f;
        if (!back && i == 0) continue;
        // Backwards it swells, so it starts where its loud end is just reached. Later grains start inside the slice.
        // Neither begins at silence, so they fade in.
        const uint32_t need = static_cast<uint32_t>(each * static_cast<float>(n->step >> 16) / 65536.f);
        uint32_t from = back && need < kSlice ? kSlice - need : 0;
        if (grains > 1) from = Min<uint32_t>(kSlice * 3 / 4, _random() % (kSlice / 2) + (back ? kSlice / 4 : 0));
        n->at = static_cast<uint64_t>(from) << 32;
        n->back = back;
        n->gain = 0.f;
    }
}

static constexpr uint8_t kBeat[8] = { 0, 4, 2, 4, 1, 4, 0, 5 }; // the phrase of the drum machine

// One of the drums. seconds: until it starts. The closed hi-hat ends the open one, as they are the same pair of cymbals.
void Engine::_drum(uint8_t drum, float semitone, float seconds, float gain) {
    if (drum == 4) for (Note& n : _notes) if (n.data && n.kind == DRUM && !n.wait && n.data == _table[DRUM][0] + 5 * kHit) {
        n.hold = static_cast<uint32_t>(seconds * _rate);
        n.sink = 0.02f;
    }
    Note* n = _play(DRUM, 0, seconds * _rate, gain, -1);
    if (!n) return;
    n->data += drum * kHit;
    n->length = kHit;
    n->step = static_cast<uint64_t>(static_cast<double>(n->step) * Exp2(semitone / 12.f));
}

// What each instrument in the studio plays: a swelling chord, plucks, a loop that comes round, first beeps, a strum, two beats.
void Engine::_phrase(uint8_t instrument, float wait) {
    static constexpr int8_t swell[] = { 0, 4, 2, 7 }, pluck[] = { 0, 2, 4, 5, 4, 7 }, loop[] = { 0, 4, 2, 0, 4, 2, 0, 4 }, beeps[] = { 0, 0, 3, 0, 5 },
        strum[] = { 0, 2, 4, 7, 9 }, kick[] = { 0, 0, 0, 0 }, tick[] = { 7, 7, 7 };
    if (instrument == 0) {
        _line(SCREAM, swell, 4, 0.22f, wait, 0.8f);
        _note(WILD, swell[3], wait + 0.66f, 0.5f); // the last one lets go
    }
    if (instrument == 1) _line(PAD, pluck, 6, 0.15f, wait, 0.8f);
    if (instrument == 2) for (uint8_t i = 0; i < 8; i++) _slice(loop[i], i, (wait + i * 0.17f) * _rate, 0.17f * _rate, 0.8f);
    if (instrument == 3) _line(DROP, beeps, 5, 0.2f, wait, 0.8f);
    if (instrument == 4) _line(TREE, strum, 5, 0.06f, wait, 0.7f);
    if (instrument == 5) {
        _line(PAD, kick, 4, 0.36f, wait, 0.8f);
        _line(DROP, tick, 3, 0.36f, wait + 0.18f, 0.4f);
    }
    if (instrument == 6) for (uint8_t i = 0; i < 12; i++) _drum(kBeat[i % 8], 0.f, wait + i * 0.13f, i % 4 ? 0.6f : 0.8f);
}

// Shake, tape, pop, leap, steps to its place, then its first phrase. Times match SCENES.unwrap in js/view.js.
void Engine::_unwrap(uint8_t instrument) {
    static constexpr int8_t shake[] = { 0, 0, 0 }, tape[] = { 4, 5, 6, 7 }, pop[] = { 0, 4, 7 }, walk[] = { 0, 2, 0, 2, 0, 2, 0 };
    _line(PAD, shake, 3, 0.3f, 0.2f, 0.5f);
    _line(DROP, tape, 4, 0.12f, 1.15f, 0.4f);
    _line(BRAIN, pop, 3, 0.08f, 1.9f, 1.f);
    _note(PAD, 0, 2.8f, 0.8f);
    _line(DROP, walk, 7, 0.25f, 3.5f, 0.35f);
    _phrase(instrument, 6.f);
}

// ---------------------------------------------------------------- keys

// What still waits is dropped, what sounds fades out.
void Engine::_stop(uint8_t key, float sink) {
    for (Note& n : _notes) {
        if (!n.data || n.key != key) continue;
        if (n.wait) n.data = nullptr;
        n.key = kNoKey;
        n.hold = 0;
        n.held = false;
        n.fade = 0.f; // a scream that sinks slowly goes faster now
        n.sink = sink;
    }
    if (key / 8 == 2) _decks[key % 8].on = false;
    for (String& x : _strings) if (x.key == key) { x.left = 0; x.held = false; }
}

// Screams do not die out, so only a few sound at once. The oldest key makes room, also when it is still held.
void Engine::_room_for_scream() {
    uint8_t count = 0;
    const Note* oldest = nullptr;
    for (const Note& n : _notes) {
        if (!n.data || n.kind != SCREAM || n.key >= 8 || (n.hold == 0 && !n.held)) continue;
        count++;
        if (!oldest || static_cast<int32_t>(n.order - oldest->order) < 0) oldest = &n;
    }
    if (count >= kScreamKeys) _stop(oldest->key, 0.4f);
}

// Some of the gentle hum stays under the wild one.
void Engine::_mix_scream(Note& n) {
    const float wild = Min(1.f, n.wild + _push);
    n.to = n.full * (n.kind == WILD ? wild : 1.f - 0.8f * wild * wild);
}

void Engine::_key_hold(uint8_t key, bool held) {
    for (Note& n : _notes) if (n.data && n.key == key && n.kind >= SCREAM) n.held = held;
    if (key / 8 == 2 && key % 8 < 7) _decks[key % 8].held = held;
    for (String& x : _strings) if (x.key == key) x.held = held;
}

// Every instrument is its own mix of the four voices.
void Engine::_key_down(uint8_t key, uint8_t octave) {
    const uint8_t instrument = key / 8, step = key % 8;
    const int d = step + (octave - 1) * kScales[_scale].length;
    _stop(key);
    // As low as the instrument itself. Until its length comes, as for a scream.
    _tune_string(key, Degree(_scale, d) * (instrument >= 2 && instrument <= 4 ? 2.f : 1.f), instrument == 0, static_cast<uint32_t>(1.3f * _rate));
    _key = key;
    switch (instrument) {
        case 0: // Audrey III: a string that feedback takes over
            _room_for_scream();
            _note(SCREAM, d, 0.f, 0.9f);
            _note(WILD, d, 0.f, 0.9f);
            break;
        case 1: // Simple Touch: a pluck
            _note(PAD, d, 0.f, 0.55f);
            _note(DROP, d, 0.f, 0.2f);
            break;
        case 2: { // Spotykach: a loop of slices, _run_decks() plays the rest
            const float hold = 2.f * _step_time();
            _slice(d, 0, 0.f, hold, 0.65f);
            _decks[Min<uint8_t>(step, 6)] = { d, 1, true, false, hold, static_cast<uint32_t>(1.3f * _rate) };
            break;
        }
        case 3: // DIY kit: beeps
            _note(DROP, d, 0.f, 1.5f);
            _note(DROP, d + (_chance() < _drift ? static_cast<int>(_random() % 9) - 4 : 0), 0.07f, 0.7f); // drift picks another note
            break;
        case 4: { // guitar: a strummed chord
            static constexpr int8_t chord[] = { 0, 2, 4, 7 };
            for (int i = 0; i < 4; i++) _note(i ? TREE : PAD, d + chord[i], i * 0.022f * (1.f + 3.f * _drift * _chance()), 0.4f);
            break;
        }
        case 5: { // rhythm box: a sound for each key, tuned by the octave
            static constexpr struct { Kind kind; int8_t semitone; float gain; } hits[] = {
                { PAD, -7, 0.7f }, { PAD, 0, 0.65f }, { GLITCH, 0, 0.5f }, { BRAIN, 12, 0.5f }, { DROP, 0, 0.8f }, { DROP, 7, 0.7f }, { DROP, 14, 0.5f } };
            const auto& h = hits[Min<uint8_t>(step, 6)];
            _play(h.kind, h.semitone + (octave - 1) * 5, 0.f, h.gain, -1);
            break;
        }
        case 6: _drum(Min<uint8_t>(step, 6), (octave - 1) * 5.f, 0.f, 0.8f); break; // drum machine: the same, with real drums
        default: break;
    }
    _key = kNoKey;
}

void Engine::_key_length(uint8_t key, uint8_t length) {
    const float seconds = 0.06f * Exp2(length * (5.5f / 127.f) + (_long - 0.5f) * 4.f);
    for (String& x : _strings) if (x.key == key) x.left = static_cast<uint32_t>(seconds * _rate);
    if (key / 8 == 2) _decks[Min<uint8_t>(key % 8, 6)].left = static_cast<uint32_t>(seconds * _rate);
    for (Note& n : _notes) {
        if (!n.data || n.key != key) continue;
        const uint32_t hold = static_cast<uint32_t>(seconds * _rate);
        n.hold = n.kind == TAPE ? Min(n.hold, hold) : hold; // a slice never outlasts its place in the loop
        if (n.kind < SCREAM) continue;
        n.sink = 0.12f + 0.3f * seconds; // a scream sinks away
        // Up to a third of the way it stays gentle, then the wild one comes in.
        n.wild = Max(0.f, (length - 40) / 87.f);
        if (n.kind == WILD && n.wild == 0.f && n.gain == 0.f && !n.held && _excite_to == 0.f) n.data = nullptr;
        _mix_scream(n);
    }
}

// Plays the next slices of the loops that go on.
void Engine::_run_decks(size_t size) {
    for (uint8_t i = 0; i < 7; i++) {
        Deck& x = _decks[i];
        if (!x.on) continue;
        x.left = x.left > size ? x.left - size : 0;
        if (!x.left && !x.held) { _stop(16 + i); continue; }
        x.next -= size;
        if (x.next >= 0.f) continue;
        const float hold = 2.f * _step_time(), wait = Max(0.f, x.next + size);
        _key = 16 + i;
        _slice(x.degree, x.step, wait, x.held ? hold : Min(hold, static_cast<float>(x.left)), 0.65f);
        _key = kNoKey;
        x.step = x.step == 255 ? 4 : x.step + 1;
        x.next += hold;
    }
}

// The phrases of the studio, as long as asked. Each round starts two steps of the scale higher.
void Engine::_riff(uint8_t instrument, uint8_t count) {
    static constexpr struct { Kind kind; uint8_t length, gap; float gain; int8_t notes[8]; } riffs[] = {
        { SCREAM, 4, 2, 0.6f, { 0, 4, 2, 7 } },
        { PAD, 6, 1, 0.55f, { 0, 2, 4, 5, 4, 7 } },
        { TAPE, 8, 1, 0.75f, { 0, 4, 2, 0, 4, 2, 0, 4 } },
        { DROP, 5, 1, 1.4f, { 0, 0, 3, 0, 5 } },
        { TREE, 8, 1, 0.6f, { 0, 2, 4, 7, 9, 7, 4, 2 } },
        { PAD, 4, 2, 0.65f, { 0, 0, 0, 0 } },
        { DRUM, 8, 1, 0.75f, {} },
    };
    if (instrument > 6) return;
    const auto& r = riffs[instrument];
    const float step = _step_time() / _rate;
    _stop(kRiffKey + instrument);
    _key = kRiffKey + instrument;
    for (uint8_t i = 0; i < 4 && i < r.length; i++)
        _tune_string(_key, Degree(_scale, r.notes[i]) * (instrument >= 2 && instrument <= 4 ? 2.f : 1.f), instrument == 0, static_cast<uint32_t>(count * r.gap * step * _rate));
    for (uint8_t i = 0; i < count; i++) {
        const int up = instrument == 5 ? 0 : i / r.length % 3 * 2;
        // The rhythm box takes turns between a beat and a tick.
        if (instrument == 6) _drum(kBeat[i % 8], 0.f, i * r.gap * step, i % 4 ? 0.6f : 0.8f);
        else if (instrument == 5 && i % 2) _note(DROP, 7, i * r.gap * step, 0.45f);
        else if (r.kind == TAPE) _slice(r.notes[i % r.length] + up, i, i * r.gap * step * _rate, r.gap * step * _rate, r.gain);
        else _note(r.kind, r.notes[i % r.length] + up, i * r.gap * step, r.gain);
        if (r.kind == SCREAM) _note(WILD, r.notes[i % r.length] + up, i * r.gap * step, r.gain);
    }
    if (instrument == 0) _key_length(kRiffKey, 40 + 5 * count); // a harder tap also lets the feedback go further
    _key = kNoKey;
}

// ---------------------------------------------------------------- songs

void Engine::_new_song(int8_t reward) {
    _now = (_now + 1) % kSongSlots;
    // Notes of the song that had this place would get the volume of the new one.
    for (Note& n : _notes) if (n.data && n.song == _now) n.data = nullptr;
    Song& x = _songs[_now];
    x = {};
    x.reward = reward;
    x.chords = reward < 0 ? kChords : kRewards[reward].chords;
    x.gain = 1.f;
    _new_phrases(x);
}

void Engine::_fade(float seconds) {
    _songs[_now].fade = 1.f / (Max(0.1f, seconds) * _rate);
}

void Engine::_set_song(uint8_t value) {
    const int8_t reward = value < 16 ? -1 : static_cast<int8_t>((value - 16) % kRewardCount);
    if (reward != _songs[_now].reward) {
        _fade(1.2f);
        _new_song(reward);
    }
    Song& x = _songs[_now];
    x.kinds = reward < 0 ? value : 15;
    if (x.kinds && !x.started) {
        x.started = true;
        x.next = (reward < 0 ? 0.6f : 0.9f) * _rate;
    }
}

// Keeps the loops in step with the ones on the other side. Small differences are only
// nudged, because a message can be a few ms late.
void Engine::_follow(uint8_t bar) {
    Song& x = _songs[_now];
    const float step = _step_time();
    float ahead = x.step * step - x.next; // since this side's bar began
    if (ahead > 8 * step) ahead -= 16 * step;
    if (x.started && Abs(ahead) < step * 0.5f) {
        x.next += ahead * 0.25f;
        x.bar = ahead < 0.f && x.step ? (bar + 127) % 128 : bar;
        return;
    }
    x.bar = bar % 128;
    x.step = 0;
    x.next = 0.f;
}

void Engine::_new_phrases(Song& x) {
    for (uint8_t k = 0; k < kTuned; k++)
        for (uint16_t& p : x.phrase[k]) p = kRhythms[k].steps[_random() % kRhythms[k].count];
}

// Plays one step of a song.
void Engine::_compose(int8_t slot, float wait) {
    Song& x = _songs[slot];
    const int length = kScales[_scale].length;
    // Eight bars on the same phrases, played A A B A, then new ones.
    if (x.step == 0 && x.bar % 8 == 0) _new_phrases(x);
    const uint8_t b = x.bar % 4 == 2 ? 1 : 0;
    const int c = x.chords[x.bar % 4], down = c > 2 ? length : 0;
    const float at = wait / _rate + (x.step % 2 ? 0.02f : 0.f);
    for (uint8_t i = 0; i < kTuned; i++) {
        if (!(x.kinds & (1 << i))) continue;
        const Kind k = static_cast<Kind>(i);
        const float gain = 0.75f + _chance() * 0.25f;
        if (x.reward >= 0 && k == BRAIN) { // the tune, joined by a soft octave from the fifth bar
            const Reward& r = kRewards[x.reward];
            for (uint8_t j = 0; j < r.count; j++) {
                if (r.tune[j][0] != x.step + x.bar % 2 * 16) continue;
                _note(k, c + r.tune[j][1] - down, at, gain, slot);
                if (x.bar > 3) _note(k, c + r.tune[j][1] - down + length, at, gain * 0.3f, slot);
            }
            continue;
        }
        const uint16_t phrase = x.phrase[k][b];
        if (!(phrase & (1 << x.step)) || _chance() < 0.08f) continue;
        const bool first = !(phrase & ((1 << x.step) - 1));
        if (k == PAD) {
            const int8_t bass[] = { 0, 0, 2, 4 };
            _note(k, c + (x.step == 0 ? 0 : _pick(bass)) - down, at, gain, slot);
        }
        if (k == TREE) {
            const int8_t chord[] = { 0, 2, 4 };
            const int n = c + _pick(chord) - down;
            _note(k, n, at, gain * 0.8f, slot);
            if (x.reward >= 0) _note(k, n + 2, at, gain * 0.5f, slot);
        }
        if (k == DROP) {
            x.run = first ? c : _wander(x.run, c - 2, c + 5);
            _note(k, x.run - down, at, gain * 0.7f, slot);
        }
        if (k == BRAIN) {
            const int8_t high[] = { 2, 4, 5 };
            _note(k, c + _pick(high), at, gain * 0.7f, slot);
        }
    }
}

void Engine::_run_songs(size_t size) {
    _since_beat += size;
    for (int8_t i = 0; i < kSongSlots; i++) {
        Song& x = _songs[i];
        if (!x.started || x.gain <= 0.f) continue;
        while (x.next < size) {
            const float wait = Max(0.f, x.next);
            _compose(i, wait);
            if (i == _now && x.step % 4 == 0) {
                _beats++;
                _since_beat = static_cast<uint32_t>(size - wait);
                _beat = x.step / 4;
                _beat_bar = x.bar;
            }
            x.next += _step_time();
            // Bars go 0 to 127 as in a message, then on from 8, which is the same place in the phrases.
            if (++x.step == 16) { x.step = 0; x.bar = x.bar == 127 ? 8 : x.bar + 1; }
        }
        x.next -= size;
        x.gain = Max(0.f, x.gain - x.fade * size);
    }
}

// ---------------------------------------------------------------- messages

void Engine::Message(uint8_t status, uint8_t a, uint8_t b) {
    if ((status & 0xF0) == kScale) { _scale = Min<uint8_t>(a, kScaleCount - 1); return; }
    if ((status & 0xF0) == kTempo) { _tempo = Max(40.f, Min(200.f, static_cast<float>(a | (b << 7)))); return; }
    if ((status & 0xF0) == kKey) { _key_down(Min<uint8_t>(a, 55), Min<uint8_t>(b, 2)); return; }
    if ((status & 0xF0) == kHold) { _key_hold(a, b); return; }
    if ((status & 0xF0) == kLength) { _key_length(a, b); return; }
    if ((status & 0xF0) != kControl) return;
    // 64 is exactly the middle, although there are fewer steps above it.
    const float knob = b <= 64 ? b / 128.f : 0.5f + (b - 64) / 126.f;
    if (a >= kTone && a < kTone + kTuned) _tone_to[a - kTone] = knob;
    switch (a) {
        case kEcho:  _echo_to = knob; break;
        case kLoops: _loops_to = knob; break;
        case kBright:
            // Most voices have few overtones to lift, so the upper half also makes new ones, see Process().
            _bright_to = Max(0.f, knob * 2.f - 1.f);
            for (float& x : _tone_to) x = knob < 0.5f ? knob * 1.08f - 0.04f : 0.5f + 0.2f * _bright_to;
            if (_bright_to > 0.f) _tone_to[kTuned] = 0.5f + 0.4f * _bright_to; // no folding there, so more shelf
            _even_out();
            break;
        case kLong:
            _long = knob;
            _even_out();
            break;
        case kDrift: _drift = b / 127.f; break;
        case kGrit:  _grit_to = b / 127.f; break;
        case kFilter: _cut_to = knob; break;
        case kDirt:  _dirt_to = b / 127.f; break;
        case kLineIn: _in_to = 3.f * (b / 127.f) * (b / 127.f); break;
        case kExcite: _excite_to = b / 127.f; break;
        case kParts:
            _parts = b;
            for (Note& n : _notes) n.held = false; // whoever takes over does not know what is held
            for (Deck& x : _decks) x.held = false;
            for (String& x : _strings) x.held = false;
            _in_to = _excite_to = 0.f;
            _bright_to = _bright = 0.f;
            _long = 0.5f;
            _drift = _grit_to = _dirt_to = 0.f;
            _cut_to = 0.5f;
            _even_out();
            break;
        case kFade:
            _fade(b * 0.1f);
            _new_song(-1);
            break;
        case kSong:  _set_song(b); break;
        case kBar:   _follow(b); break;
        case kPick:
            _melody = _wander(_melody, 0, kScales[_scale].length);
            _parcel(b, _melody, 0.f);
            break;
        case kPlace:
            _melody = _chord_tone(_melody);
            _parcel(b, _melody, 0.f);
            break;
        case kListen: _parcel(b % 12, 0, b / 12 * 0.8f); break;
        case kCue:   _cue(b); break;
        case kUnwrap: _unwrap(b); break;
        case kJam:   _phrase(b, 0.f); break;
        case kRiff:  _riff(b / 16, b % 16); break;
        case kDrum:  _drum(Min<uint8_t>(b / 16, 6), 0.f, 0.f, b % 16 / 15.f); break;
        case kTry: {
            const uint8_t scale = Min<uint8_t>(b, kScaleCount - 1);
            for (int i = 0; i <= kScales[scale].length; i++) _play(BRAIN, SemitoneOf(scale, i), i * 0.17f * _rate, 1.f, -1);
            break;
        }
        default: break;
    }
}

// ---------------------------------------------------------------- sound

// Long notes pile up, and the shelf of the tone knob lifts. This takes about as much away.
void Engine::_even_out() { _trim_to = Exp2(-0.6f * _bright_to) * (1.f - Max(0.f, _long - 0.5f)); }

// Two filters behind a voice: the lower half of the knob dulls it, the upper half lifts its overtones.
void Engine::_tune(uint8_t k) {
    const float base = kRoot * static_cast<float>(1 << kVoices[k].octave), v = _tone[k];
    const float shut = base * 0.8f, open = 16000.f / shut;
    {
        const float hz = v < 0.5f ? shut * Exp2(Log2(open) * v * 2.f) : 20000.f;
        const float w = Min(hz / _rate, 0.45f), a = Sin(w) / (2.f * 1.122f), c = Sin(w + 0.25f), n = 1.f / (1.f + a);
        _low[k] = { (1.f - c) * 0.5f * n, (1.f - c) * n, (1.f - c) * 0.5f * n, -2.f * c * n, (1.f - a) * n };
    }
    {
        const float db = Max(0.f, v - 0.5f) * 26.f, g = Exp2(db / 40.f * 3.3219281f);
        const float w = base * 2.8284271f / _rate, c = Sin(w + 0.25f), s = Sin(w) * 1.4142136f * __builtin_sqrtf(g);
        const float p = g + 1.f, m = g - 1.f, n = 1.f / (p - m * c + s);
        _high[k] = { g * (p + m * c + s) * n, -2.f * g * (m + p * c) * n, g * (p + m * c - s) * n, 2.f * (m - p * c) * n, (p - m * c - s) * n };
    }
}

void Engine::_filter(const Filter& f, State& s, float* x, size_t size) {
    float z1 = s.z1, z2 = s.z2;
    for (size_t i = 0; i < size; i++) {
        const float in = x[i], out = f.b0 * in + z1;
        z1 = f.b1 * in - f.a1 * out + z2;
        z2 = f.b2 * in - f.a2 * out;
        x[i] = out;
    }
    // Numbers near zero are slow to calculate with, so silence is made exact.
    s.z1 = Abs(z1) < 1e-9f ? 0.f : z1;
    s.z2 = Abs(z2) < 1e-9f ? 0.f : z2;
}

// The grit knob. The lower half warms: it rounds off the peaks, at an even level. The upper half also crushes:
// it skips samples and rounds to coarse steps. A sound as loud as even stays that loud.
void Engine::_grit_up(float amount, float drive, float even, Crush& c, float rate, float* left, float* right, size_t size) {
    const float lift = 1.f + even * drive;
    const float crush = Max(0.f, (amount - 0.5f) * 2.f), steps = Exp2(12.f - 7.f * crush);
    const float speed = Min(1.f, 48000.f / rate / (1.f + 13.f * crush * crush)), coarse = 1.f / steps;
    for (size_t i = 0; i < size; i++) {
        float x[2] = { left[i], right[i] };
        for (float& y : x) y = y * lift / (1.f + drive * Abs(y));
        if (crush > 0.f) {
            c.at += speed;
            const bool take = c.at >= 1.f;
            if (take) c.at -= 1.f;
            for (int s = 0; s < 2; s++) {
                if (take) c.held[s] = __builtin_floorf(x[s] * steps + 0.5f) * coarse;
                x[s] = c.held[s];
            }
        }
        left[i] = x[0];
        right[i] = x[1];
    }
}

// One filter over everything: low-pass below the middle, high-pass above it, open in the middle. It keeps its
// state between the two, so a sweep through the middle makes no click.
void Engine::_sweep(float* left, float* right, size_t size) {
    const float far = Min(1.f, Abs(_cut - 0.5f) * 2.f);
    const bool low = _cut < 0.5f;
    const float hz = low ? 18000.f * Exp2(-6.2f * far) : 30.f * Exp2(6.6f * far);
    const float w = Min(hz / _rate, 0.45f) * 0.5f, g = Sin(w) / Sin(w + 0.25f), k = 1.4f - 0.8f * far; // up to 4 dB of resonance
    const float a1 = 1.f / (1.f + g * (g + k)), a2 = g * a1, a3 = g * a2;
    float* const x[2] = { left, right };
    for (int s = 0; s < 2; s++) {
        State& z = _cut_z[s];
        for (size_t i = 0; i < size; i++) {
            const float in = x[s][i], v3 = in - z.z2, v1 = a1 * z.z1 + a2 * v3, v2 = z.z2 + a2 * z.z1 + a3 * v3;
            z.z1 = 2.f * v1 - z.z1;
            z.z2 = 2.f * v2 - z.z2;
            x[s][i] = low ? v2 : in - k * v1 - v2;
        }
        if (Abs(z.z1) < 1e-9f) z.z1 = 0.f;
        if (Abs(z.z2) < 1e-9f) z.z2 = 0.f;
    }
}

// ---------------------------------------------------------------- sound from outside

// Takes a free string, or the oldest.
void Engine::_tune_string(uint8_t key, float hz, bool wild, uint32_t left) {
    String* x = &_strings[0];
    for (String& y : _strings) {
        const bool used = y.left || y.held, best = x->left || x->held;
        if (used != best ? best : static_cast<int32_t>(y.order - x->order) < 0) x = &y;
    }
    while (_rate / hz > 1000.f) hz *= 2.f;
    *x = {};
    x->key = key;
    x->wild = wild;
    x->hz = hz;
    x->order = ++_order;
    x->left = left;
    x->rest = static_cast<uint32_t>(0.6f * _rate);
}

// Each string is a loop as long as its note. What comes in shakes it, and only what fits the note stays.
// Those of the Audrey III ring longer and growl.
void Engine::_shake_strings(const float* in, size_t size) {
    _shaken = false;
    float* bus = _bus[TREE][0];
    for (String& x : _strings) {
        if (!x.rest) continue;
        const bool on = x.held || x.left;
        if (on) x.left = x.left > size ? x.left - size : 0;
        else x.rest = x.rest > size ? x.rest - size : 0;
        _shaken = true;
        const float keep = Exp(-6.9f / (x.hz * (!on ? 0.4f : x.wild ? 6.f : 2.f)));
        const float take = on ? __builtin_sqrtf(1.f - keep * keep) * 2.4f : 0.f;
        const float back = _rate / x.hz - 0.3f; // the damping below delays by 0.3
        const uint32_t whole = static_cast<uint32_t>(back);
        const float part = back - whole;
        for (size_t i = 0; i < size; i++) {
            const uint32_t at = x.at++ + 1024 - whole;
            const float a = x.line[at % 1024], y = a + (x.line[(at - 1) % 1024] - a) * part;
            const float dull = 0.7f * y + 0.3f * x.last;
            x.last = y;
            const float now = SoftClip(dull * keep + in[i] * take);
            x.line[(x.at - 1) % 1024] = Abs(now) < 1e-9f ? 0.f : now;
            bus[i] += x.wild ? 0.8f * dull / (1.f + 1.5f * Abs(dull)) : 0.4f * dull;
        }
    }
}

// The sound from outside through the knobs. Grit and echo follow in Process(), with everything else.
void Engine::_outside(const float* const* in, float* left, float* right, size_t size) {
    float* out[2] = { left, right };
    float x[2][kMaxBlock], loudest = 0.f;
    for (int s = 0; s < 2; s++) {
        for (size_t i = 0; i < size; i++) x[s][i] = in[s][i] * _in;
        _filter(_low[kTuned], _low_z[kTuned][s], x[s], size);
        _filter(_high[kTuned], _high_z[kTuned][s], x[s], size);
        for (size_t i = 0; i < size; i++) loudest = Max(loudest, Abs(x[s][i]));
    }
    // Length: how far it has died down since its last peak. Shorter makes that more, longer makes it less.
    const float seconds = size / _rate;
    _fast = Max(loudest, _fast * (1.f - Min(1.f, seconds / 0.03f)));
    _slow = Max(_fast, _slow * (1.f - Min(1.f, seconds / 0.8f)));
    float shape = 1.f;
    if (_long != 0.5f && _slow > 0.002f && _fast > 0.0001f)
        shape = Min(5.f, Exp2(Log2(_fast / _slow) * (_long < 0.5f ? (0.5f - _long) * 6.f : (0.5f - _long) * 1.6f)));
    const float shaping = (shape - _in_shape) * Min(1.f, seconds / 0.005f) / size;

    // Drift: the pitch sways, and pieces come back: backwards, an octave off, or out of place.
    const float sway = _drift * _drift * 90.f * (_rate / kTableRate), turn = 2.7f / _rate;
    if (_drift > 0.f && (_grain_next -= size) <= 0.f) {
        const float gap = Min(2.f * _step_time(), 12000.f);
        _grain_next = gap;
        if (_grain.at >= _grain.length && _chance() < _drift * 0.8f) {
            static constexpr float speeds[] = { -1.f, -1.f, 2.f, 0.5f, 1.f };
            _grain.speed = speeds[_random() % 5];
            _grain.length = static_cast<uint32_t>(gap * (0.4f + 0.55f * _chance()));
            _grain.back = (_grain.speed > 1.f ? _grain.length : 0) + 200.f + _chance() * 7000.f;
            _grain.at = 0;
        }
    }
    for (size_t i = 0; i < size; i++) {
        _in_shape += shaping;
        for (int s = 0; s < 2; s++) x[s][i] = SoftClip(x[s][i] * _in_shape);
        if (_drift > 0.f) {
            for (int s = 0; s < 2; s++) _ring[s][_ring_at] = static_cast<int16_t>(x[s][i] * 32767.f);
            const auto read = [&](int s, float back) {
                const uint32_t whole = static_cast<uint32_t>(back), at = _ring_at + kRing - whole;
                const float a = _ring[s][at % kRing], b = _ring[s][(at - 1) % kRing];
                return (a + (b - a) * (back - whole)) * (1.f / 32767.f);
            };
            _in_sway += turn;
            if (_in_sway >= 1.f) _in_sway -= 1.f;
            const float back = sway * (1.f + Sin(_in_sway));
            float window = 0.f;
            if (_grain.at < _grain.length) {
                window = Min(1.f, Min(_grain.at, _grain.length - _grain.at) * (1.f / 400));
                _grain.at++;
                _grain.back += 1.f - _grain.speed;
            }
            for (int s = 0; s < 2; s++) {
                x[s][i] = read(s, back);
                if (window > 0.f) x[s][i] += (read(s, _grain.back) - x[s][i]) * window;
            }
            _ring_at = (_ring_at + 1) % kRing;
        }
        for (int s = 0; s < 2; s++) out[s][i] += x[s][i];
    }
}

void Engine::Process(float* left, float* right, size_t size, const float* in_left, const float* in_right) {
    _run_songs(size);
    _run_decks(size);

    // What comes in, without what is too low to hear.
    const float settle = Min(1.f, size / (0.03f * _rate));
    if (Abs(_glide(_in, _in_to, settle) - _in_to) < 0.0005f) _in = _in_to;
    if (Abs(_glide(_excite, _excite_to, settle) - _excite_to) < 0.0005f) _excite = _excite_to;
    const bool listens = in_left && (_in > 0.f || _excite > 0.f);
    float outside[2][kMaxBlock], shake[kMaxBlock] = {};
    if (listens) {
        const float* const from[2] = { in_left, in_right };
        const float slow = 125.f / _rate; // 20 Hz
        float loud = 0.f;
        for (size_t i = 0; i < size; i++) {
            for (int s = 0; s < 2; s++) outside[s][i] = from[s][i] - (_in_low[s] += (from[s][i] - _in_low[s]) * slow);
            shake[i] = (outside[0][i] + outside[1][i]) * _excite * _excite;
            loud = Max(loud, Abs(shake[i]));
        }
        _glide(_push, Min(1.f, loud * 1.5f), Min(1.f, size / ((loud * 1.5f > _push ? 0.01f : 0.3f) * _rate)));
    } else _push = 0.f;

    bool used[kBuses][2] = {};
    if ((listens && _excite > 0.f) || _shaken) {
        used[TREE][0] = true;
        for (size_t i = 0; i < size; i++) _bus[TREE][0][i] = 0.f;
        _shake_strings(shake, size);
    }
    _glide(_bright, _bright_to, Min(1.f, size / (0.03f * _rate)));
    if (_bright < 0.001f) _bright = 0.f;
    for (Note& n : _notes) {
        if (!n.data) continue;
        size_t i = 0;
        if (n.wait) {
            if (n.wait >= size) { n.wait -= size; continue; }
            i = n.wait;
            n.wait = 0;
        }
        const uint8_t to = n.song < 0 ? 0 : 1;
        float gain = n.song < 0 ? n.gain : n.gain * _songs[n.song].gain, fade = 0.f;
        if (n.hold > size) {
            n.hold -= n.hold == UINT32_MAX ? 0 : size;
            if (n.shaped && n.kind >= SCREAM && _excite > 0.f) _mix_scream(n);
        }
        else if (n.held) { // turns wild in about 6 seconds
            n.hold = 0;
            n.sink = 0.9f;
            n.wild = Min(1.f, n.wild + size / (6.f * _rate));
            _mix_scream(n);
        } else {
            n.hold = 0;
            if (n.fade == 0.f) n.fade = n.gain / (n.sink * _rate);
            fade = n.fade;
            if (fade <= 0.f) { n.data = nullptr; continue; } // it was silent
        }
        const bool glides = fade == 0.f && n.gain != n.to;
        if (glides) fade = (n.gain - n.to) * Min(1.f / size, 1.f / (n.rise * _rate));
        // The glitch has no filter, but as part of an instrument the tone knob works on it too.
        const Kind through = n.kind >= SCREAM ? TREE : n.kind == DRUM ? PAD : n.kind == TAPE || (n.kind == GLITCH && n.shaped) ? BRAIN : n.kind;
        float shape = n.shape, shaping = 0.f;
        // A bright note is folded: the louder it is, the more overtones. Each note by itself, so chords stay clean.
        const float turns = 0.25f + 0.45f * _bright, top = 32767.f * kVoices[n.kind].level * (n.kind >= SCREAM ? 0.45f : 1.f);
        const float blend = n.shaped ? Min(1.f, _bright * 4.f) : 0.f, fold = turns / top, folded = top * (0.8f - 0.3f * _bright);
        uint64_t speed = n.step;
        if (n.shaped) {
            const float seconds = size / _rate;
            if (n.kind < SCREAM && _long != 0.5f) {
                const float more = _long < 0.5f ? (0.5f - _long) * 32.f : (0.5f - _long) * 1.3f * kDecay[n.kind];
                n.shape *= Exp(-more * seconds);
                shaping = (n.shape - shape) / size;
            }
            if (_drift > 0.f) {
                n.sway += n.sway_step * seconds;
                speed = static_cast<uint64_t>(static_cast<float>(n.step) * (1.f + 0.03f * _drift * _drift * Sin(n.sway)));
            }
        }
        float* bus = _bus[through][to];
        if (!used[through][to]) {
            used[through][to] = true;
            for (size_t j = 0; j < size; j++) bus[j] = 0.f;
        }
        for (; i < size; i++) {
            uint32_t at = static_cast<uint32_t>(n.at >> 32);
            if (n.loop && at + 1 >= n.length) {
                n.at -= static_cast<uint64_t>(n.loop) << 32;
                at -= n.loop;
            }
            if (at + 1 >= n.length || gain < 0.f) { n.data = nullptr; break; }
            const float part = static_cast<float>(static_cast<uint32_t>(n.at)) * (1.f / 4294967296.f);
            const int16_t* x = n.back ? n.data + n.length - 1 - at : n.data + at;
            float y = x[0] + (x[n.back ? -1 : 1] - x[0]) * part;
            if (blend > 0.f) y += (Sin(y * fold) * folded - y) * blend;
            bus[i] += y * gain * shape;
            n.at += speed;
            shape += shaping;
            gain -= fade;
        }
        if (glides) n.gain = Abs(gain - n.to) < 1e-9f ? n.to : gain;
        else if (fade > 0.f) {
            n.gain = gain;
            if (gain <= 0.f) n.data = nullptr;
        }
    }

    float tl[kMaxBlock] = {}, tr[kMaxBlock] = {}, sl[kMaxBlock] = {}, sr[kMaxBlock] = {};
    const float glide = Min(1.f, size / (0.03f * _rate)); // settles in about 0.1 s
    for (uint8_t k = 0; k < kBuses; k++) {
        if (k < kTuned && Abs(_tone_to[k] - _tone[k]) > 0.0005f) { _glide(_tone[k], _tone_to[k], glide); _tune(k); }
        const float pan = (kVoices[k].pan + 1.f) * 0.125f, gl = Sin(pan + 0.25f), gr = Sin(pan);
        for (uint8_t to = 0; to < 2; to++) {
            float* bus = _bus[k][to];
            if (!used[k][to]) {
                if (k == GLITCH || (_low_z[k][to].z1 == 0.f && _high_z[k][to].z1 == 0.f)) continue;
                for (size_t j = 0; j < size; j++) bus[j] = 0.f;
            }
            if (k < kTuned) {
                _filter(_low[k], _low_z[k][to], bus, size);
                _filter(_high[k], _high_z[k][to], bus, size);
            }
            float* l = to ? sl : tl;
            float* r = to ? sr : tr;
            if (k == GLITCH) continue; // goes past the echo, so it is added at the end
            for (size_t j = 0; j < size; j++) { l[j] += bus[j] * gl; r[j] += bus[j] * gr; }
        }
    }

    _glide(_taps_on, _parts & kTaps ? 1.f : 0.f, glide);
    _glide(_songs_on, _parts & kSongs ? 1.f : 0.f, glide);
    _glide(_echo_on, _parts & (kTaps | kSongs) ? 1.f : 0.f, glide);
    _glide(_echo, _echo_to, glide);
    if (Abs(_tone_to[kTuned] - _tone[kTuned]) > 0.0005f) { _glide(_tone[kTuned], _tone_to[kTuned], glide); _tune(kTuned); }
    if (listens && _in > 0.f) {
        const float* const from[2] = { outside[0], outside[1] };
        _outside(from, tl, tr, size);
    }
    if (_trim_to != 1.f || _trim != 1.f) {
        const float from = _trim, change = (_glide(_trim, _trim_to, glide) - from) / size;
        if (Abs(_trim - _trim_to) < 1e-4f) _trim = _trim_to;
        for (size_t i = 0; i < size; i++) { const float x = from + change * i; tl[i] *= x; tr[i] *= x; }
    }
    _glide(_grit, _grit_to, glide);
    if (_grit > 0.002f) _grit_up(_grit, 14.f * _grit * _grit * _grit, 0.2f, _crush, _rate, tl, tr, size);
    _glide(_loops, _loops_to, glide);
    const float echo_to = Max(1.f, Min(_step_time() * 1.5f, static_cast<float>(_echo_size - 2)));
    const float send = _echo * 0.6f * 0.7071f, loops = _loops * _songs_on, turn = 5.f / _rate;
    static constexpr float kNear = 0.4755f, kFar = 0.1545f; // the two echoes sit left and right, at half volume

    // Only the loops and the echo are compressed.
    float peak = 0.f;
    for (size_t i = 0; i < size; i++) {
        // The echo follows the loop fader too, or loops would stay audible in it.
        const float in = (tl[i] + tr[i]) * _taps_on * send + (sl[i] + sr[i]) * loops * 2.f * send;
        _echo_time += (echo_to - _echo_time) * turn;
        const uint32_t whole = static_cast<uint32_t>(_echo_time);
        const float part = _echo_time - whole;
        const auto read = [&](const float* line) {
            const size_t p = _echo_at + _echo_size - whole, q = p - 1;
            const float x = line[p >= _echo_size ? p - _echo_size : p], y = line[q >= _echo_size ? q - _echo_size : q];
            return x + (y - x) * part;
        };
        const float a = read(_echo_a), b = read(_echo_b);
        float mix = in + b * 0.42f;
        const float out = _dull.b0 * mix + _dull_z.z1;
        _dull_z.z1 = _dull.b1 * mix - _dull.a1 * out + _dull_z.z2;
        _dull_z.z2 = _dull.b2 * mix - _dull.a2 * out;
        _echo_a[_echo_at] = Abs(out) < 1e-9f ? 0.f : out;
        _echo_b[_echo_at] = a;
        if (++_echo_at == _echo_size) _echo_at = 0;

        sl[i] = sl[i] * loops + (a * kNear + b * kFar) * _echo_on;
        sr[i] = sr[i] * loops + (a * kFar + b * kNear) * _echo_on;
        peak = Max(peak, Max(Abs(sl[i]), Abs(sr[i])));
    }
    if (Abs(_dull_z.z1) < 1e-9f) _dull_z.z1 = 0.f;
    if (Abs(_dull_z.z2) < 1e-9f) _dull_z.z2 = 0.f;

    // From -24 dB on, louder loops gain less and less.
    _glide(_level, peak, Min(1.f, size / ((peak > _level ? 0.003f : 0.25f) * _rate)));
    const float over = _level > 0.0631f ? Min(30.f, 6.0206f * Log2(_level) + 24.f) : 0.f;
    const float squeeze = Exp2((kMakeUp - over * over * 0.01528f) / 6.0206f), change = (squeeze - _squeeze) / size;
    float loudest = 0.f;
    for (size_t i = 0; i < size; i++) {
        _squeeze += change;
        float l = tl[i], r = tr[i];
        if (used[GLITCH][0]) { l += _bus[GLITCH][0][i] * 0.7071f; r += _bus[GLITCH][0][i] * 0.7071f; }
        left[i] = l * _taps_on + sl[i] * _squeeze;
        right[i] = r * _taps_on + sr[i] * _squeeze;
    }
    _glide(_dirt, _dirt_to, glide);
    if (_dirt > 0.002f) _grit_up(_dirt, 40.f * _dirt * _dirt, 0.1f, _crush_all, _rate, left, right, size);
    _glide(_cut, _cut_to, glide);
    if (_cut_to == 0.5f && Abs(_cut - 0.5f) < 0.002f) { _cut = 0.5f; _cut_z[0] = _cut_z[1] = {}; }
    else _sweep(left, right, size);
    for (size_t i = 0; i < size; i++) {
        loudest = Max(loudest, Max(Abs(left[i]), Abs(right[i])));
    }

    // Compresses everything together when many sounds overlap: about 3 to 1 above kFull. It follows the
    // loudest peak of the last 30 ms, or it would let go and grab again in every wave of a long low
    // note, which crackles. Down in about 2 ms, back up in about half a second. The sound itself comes
    // kAhead samples later, so the level is already going down when a peak arrives.
    _since_peak += size;
    if (loudest >= _peak) { _peak = loudest; _since_peak = 0; }
    else if (_since_peak > 0.03f * _rate) _glide(_peak, loudest, Min(1.f, size / (0.15f * _rate)));
    const float allowed = _peak > kFull ? (kFull + (_peak - kFull) * 0.3f) / _peak : 1.f;
    const float slope = (allowed - _limit) * Min(1.f, size / (0.0015f * _rate)) / size;
    for (size_t i = 0; i < size; i++) {
        _limit += slope;
        const float l = _ahead[_ahead_at][0], r = _ahead[_ahead_at][1];
        _ahead[_ahead_at][0] = left[i];
        _ahead[_ahead_at][1] = right[i];
        _ahead_at = (_ahead_at + 1) % kAhead;
        left[i] = SoftClip(l * _limit);
        right[i] = SoftClip(r * _limit);
    }
}
