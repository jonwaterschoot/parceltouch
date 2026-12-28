#include "intro.h"

#include <algorithm>
#include <cstdlib>
#include <iterator>

using namespace parceltouch;
using synthux::Oled;

// The owl and the parcel are in dots of 2 x 2 pixels, one character each.
static constexpr int kDot = 2;
// The top of owlG in js/art.js, without the synth it holds. The last row, the feet, is drawn apart.
static constexpr int kOwlW = 11, kOwlH = 12, kEyes = 4;
static const char* const kOwl[kOwlH - 1] = {
    "#.........#",
    "##.#...#.##",
    ".#########.",
    ".#...#...#.",
    ".#.#.#.#.#.",
    ".#...#...#.",
    ".####.#####",
    "###########",
    "##.#.#.#.##",
    "#.#######.#",
    "..#######..",
};
static const char* const kParcel[] = {
    "########",
    "#..##..#",
    "#..##..#",
    "#......#",
    "#......#",
    "#......#",
    "########",
};
static const char* const kName[] = { // one character per pixel
    "######..................................##..########..........................##....",
    "#######.................................##..########..........................##....",
    "##...##.................................##.....##.............................##....",
    "##...##.................................##.....##.............................##....",
    "##...##...#####..##.##...#####...####...##.....##......####...##..##...#####..#####.",
    "#######..######..#####..######..######..##.....##.....######..##..##..######..######",
    "######.......##..###....##......##..##..##.....##.....##..##..##..##..##......##..##",
    "##........#####..##.....##......##..##..##.....##.....##..##..##..##..##......##..##",
    "##.......######..##.....##......######..##.....##.....##..##..##..##..##......##..##",
    "##.......##..##..##.....##......######..##.....##.....##..##..##..##..##......##..##",
    "##.......##..##..##.....##......##......##.....##.....##..##..##..##..##......##..##",
    "##.......######..##.....######..######..##.....##.....######..######..######..##..##",
    "##........#####..##......#####...#####..##.....##......####....#####...#####..##..##",
};

// The owl and the parcel each make seven steps, the parcel a little later: it is heavy.
static constexpr int kSteps = 7, kStep = 19, kOwlX = 106, kParcelX = 86, kFloor = 32;
static constexpr uint32_t kStepMs = 320, kPullMs = kSteps * kStepMs, kEndMs = kPullMs + 1700;
// All 8 parts of the screen take 32 ms to send, so every picture stays long enough to arrive whole.
static constexpr uint32_t kPictureMs = 40;

static void Draw(Oled& o, const char* const* art, int rows, int x, int y, int dot = kDot, int before = Oled::kWidth) {
    for (int r = 0; r < rows * dot; r++)
        for (int c = 0; art[r / dot][c / dot] && x + c < before; c++)
            if (art[r / dot][c / dot] == '#') o.Pixel(x + c, y + r, true);
}

// How far a step is, 0 to kStep, when it lasts from one time to another. Starts and ends slowly.
static int Eased(int ms, int from, int to) {
    const float t = std::clamp(static_cast<float>(ms - from) / (to - from), 0.f, 1.f);
    return static_cast<int>(kStep * t * t * (3.f - 2.f * t) + 0.5f);
}

bool parceltouch::DrawIntro(Oled& o, uint32_t ms) {
    if (ms >= kEndMs) return false;
    o.Clear();
    ms -= ms % kPictureMs;
    const bool pulling = ms < kPullMs;
    const int step = pulling ? ms / kStepMs : kSteps, in = pulling ? ms % kStepMs : 0;
    const int behind = (step - kSteps) * kStep;
    const int owl = kOwlX + behind + Eased(in, 0, 160), parcel = kParcelX + behind + Eased(in, 80, 280);

    Draw(o, kName, std::size(kName), 0, kFloor - static_cast<int>(std::size(kName)), 1, parcel - 1);
    Draw(o, kParcel, std::size(kParcel), parcel, kFloor - kDot * static_cast<int>(std::size(kParcel)));

    // The owl leans forward and lifts one foot while it pulls. At the end it blinks twice.
    const bool lifted = pulling && in < 160;
    const uint32_t rest = ms - kPullMs;
    const bool blink = !pulling && ((rest >= 480 && rest < 600) || (rest >= 760 && rest < 880));
    const int top = kFloor - kOwlH * kDot - (lifted ? kDot : 0);
    for (int r = 0; r < kOwlH - 1; r++) {
        const int row = blink && abs(r - kEyes) < 2 ? (r == kEyes ? kEyes - 1 : kEyes - 2) : r;
        Draw(o, &kOwl[row], 1, owl + (lifted && r < 7 ? kDot : 0), top + r * kDot);
    }
    for (int i = 0; i < 2; i++) { // the other leg stretches
        const bool up = lifted && step % 2 == i;
        for (int y = top + (kOwlH - 1) * kDot; y < (up ? kFloor - kDot : kFloor); y++)
            for (int x = 0; x < kDot; x++) o.Pixel(owl + (3 + 4 * i) * kDot + x, y, true);
    }

    // The rope hangs down when the parcel has caught up.
    const int from = parcel + 8 * kDot, length = owl - from, sag = length < 8 ? 2 : length < 14 ? 1 : 0;
    for (int i = 0; i < length; i++) o.Pixel(from + i, kFloor - 8 + std::min({ i, length - 1 - i, sag }), true);
    return true;
}
