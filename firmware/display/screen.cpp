#include "screen.h"
#include "../config.h"
#include "../../engine/engine.h"

#include <algorithm>
#include <cstring>

using namespace parceltouch;
using synthux::Oled;

static constexpr int kIconW = 7, kIconH = 4, kPitch = 5, kBase = 31; // the line that parcels stand on
// Tree, drop, brain, pad. One byte per row, the leftmost pixel is bit 6.
static constexpr uint8_t kIcons[4][kIconH] = {
    { 0b0001000, 0b0011100, 0b0111110, 0b1111111 },
    { 0b0001000, 0b0011100, 0b0011100, 0b0001000 },
    { 0b0110110, 0b1111111, 0b1111111, 0b0110110 },
    { 0b1111111, 0b1010101, 0b1010101, 0b1111111 },
};
static const char* const kPotNames[] = { "Echo", "Tree tone", "Drop tone", "Brain tone", "Pad tone", "Scale", "Tempo", "Loops" };
// The same order as js/scales.js.
static const char* const kScaleNames[] = { "Major pentatonic", "Minor pentatonic", "Dorian", "Lydian", "Hirajoshi", "Phrygian", "Whole tone" };
static const char* const kLeftNames[] = { "Pads play", "Pads push over", "Pads listen" };
static const char* const kRightNames[] = { "Sound: device", "Taps here, loops PC", "Sound: computer" };
// Without a game.
static const char* const kAlonePotNames[] = { "Echo", "Tone", "Length", "Drift", "Grit", "Scale", "Level", "Tempo" }; // Level only in the friend's studio
static const char* const kHuntPotNames[] = { "Echo", "Tone", "Length", "Drift", "Grit", "Scale", "Tempo", "Loops" };
static const char* const kThrowNames[] = { "Aim", "Force" }; // the faders
static const char* const kFaderNames[] = { "Volume", "Input", "Exciter" };
static const char* const kOctaveNames[] = { "Octave: low", "Octave: middle", "Octave: high" };
static const char* const kModeNames[] = { "Room", "Play", "Arp" };
// The same order as js/collection.js.
static const char* const kInstrumentNames[] = { "Audrey III", "Simple Touch", "Spotykach", "DIY kit", "Guitar", "Rhythm box", "Drum machine" };
// Two letters: three would leave no room between seven boxes. The whole name is in the top row after a tap.
static const char* const kShortNames[] = { "Au", "ST", "Sp", "Ki", "Gu", "Rh", "Dr" };
// Of the drum machine, as on old ones: bass drum, snare, rimshot, clap, closed and open hi-hat, cowbell.
static const char* const kDrumNames[] = { "BD", "SD", "RS", "CP", "CH", "OH", "CB" };
static const char* const kNoteNames[] = { "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#" }; // from the root, D

// Writes a number and returns the end. No printf: it would take more flash than the whole screen.
static char* Number(char* to, unsigned n) {
    char digits[5];
    int i = 0;
    do { digits[i++] = '0' + n % 10; n /= 10; } while (n && i < 5);
    while (i) *to++ = digits[--i];
    *to = 0;
    return to;
}
static int Right(const char* s) { return Oled::kWidth - static_cast<int>(std::strlen(s)) * Oled::kCharW; }

void Screen::Message(uint8_t a, uint8_t b) {
    _game = true;
    Slot& s = _slots[_at];
    switch (a) {
        case kShowSlots:  _count = std::min(b, kSlots); break;
        case kShowSlot:   _at = std::min<uint8_t>(b, kSlots - 1); _slots[_at] = { 0, kNone, 0, {} }; _hint_until = 0; break;
        case kShowType:   s.type = b; break;
        case kShowWants:  s.wants = b; break;
        case kShowParcel: if (s.count < kHigh) s.parcel[s.count++] = b; break;
        case kShowHeld:   _held = b; break;
        case kShowStage:  _stage = b; break;
        case kShowMoney:  _money = b; break;
        case kShowDays:   _days = b; break;
        case kShowState:  _state = b; break;
        case kShowStock:  _stock = b; break;
        case kShowHint:   _hint = b; _new_hint = true; break;
        case kShowDesk:   _desk = b; break;
        default: break;
    }
}

void Screen::Pot(uint8_t pot, uint8_t value, uint32_t now) { _moved = pot; _value = value; _until = now + 1500; }
void Screen::Switch(bool right, uint8_t position, uint32_t now) { _moved = right ? kRight : kLeft; _value = position; _until = now + 1500; }

void Screen::_top(Oled& o, uint32_t now) {
    char text[24];
    // Five parcels reach into the text. The stage number then makes room for them, all other text covers them.
    const bool tall = _state == kSorting && std::any_of(_slots, _slots + _count, [](const Slot& s) { return s.count == kHigh; });
    const bool hint = static_cast<int32_t>(_hint_until - now) > 0;
    if (tall && (_moved != kNothing || hint)) o.ClearTop();
    if (!_game && (_moved == 6 || (_moved == kNothing && keys.layer))) {
        o.Text(0, 0, kFaderNames[keys.layer]);
        Number(text, (keys.level * 100 + 63) / 127);
        o.Text(Right(text), 0, text);
        return;
    }
    if (_moved != kNothing) {
        const bool sorting = _game && _state != kFriend, hunt = _game && _state >= kHunt;
        if (_state == kThrow && _game && _moved >= 6 && _moved < 8) { // the aim is 0 when it goes straight up
            const bool aim = _moved == 6;
            const int off = aim ? (_value < 64 ? 63 - _value : _value - 64) : _value;
            char* end = text;
            if (aim && off) { *end++ = _value < 64 ? 'L' : 'R'; *end++ = ' '; }
            Number(end, aim ? (off * 100 + 31) / 63 : (off * 100 + 63) / 127);
            o.Text(0, 0, kThrowNames[_moved - 6]);
            o.Text(Right(text), 0, text);
            return;
        }
        if (hunt && _moved == kLeft) return;
        if (_moved == kLeft) { o.Text(0, 0, (sorting ? kLeftNames : kOctaveNames)[_value]); return; }
        if (_moved == kRight) { o.Text(0, 0, (sorting ? kRightNames : kModeNames)[_value]); return; }
        if (_moved == 5) { o.Text(0, 0, kScaleNames[std::min<uint8_t>(_scale, 6)]); return; }
        // On the owl's desk, S31 is the filter over everything.
        o.Text(0, 0, _moved == 1 && (_game ? _desk : keys.autoplay) ? "Filter" : (hunt || _desk ? kHuntPotNames : sorting ? kPotNames : kAlonePotNames)[_moved]);
        Number(text, _moved == (sorting ? 6 : 7) ? _tempo : (_value * 100 + 63) / 127);
        o.Text(Right(text), 0, text);
        return;
    }
    if (!_game) {
        o.Text(0, 0, kInstrumentNames[keys.instrument]);
        const char* detail = keys.autoplay ? "Autoplay" : keys.room ? "Room" : keys.detail ? keys.detail : "Play";
        o.Text(Right(detail) - (keys.latch ? 9 : 0), 0, detail);
        if (keys.latch) for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) o.Pixel(122 + i, j, true); // the arp holds
        return;
    }
    if (_state == kSorting && hint) {
        const uint8_t from = _hint >> 3, to = _hint & 7;
        char* end = Number(text, from + 1);
        if (from == to) { o.Text(o.Text(0, 0, "Hint: push over "), 0, text); return; }
        std::strcpy(end, " to ");
        Number(end + 4, to + 1);
        o.Text(o.Text(0, 0, "Hint: "), 0, text);
        return;
    }
    if (_state == kStudio || _state == kFriend) { o.Text(0, 0, "Studio: tap a pad"); return; }
    if (_state >= kHunt) { if (_state != kPinball) o.Text(0, 0, _state == kHunt ? "Bug hunt" : "Duck throw"); return; }
    if (_state == kBankrupt) { o.Text(0, 0, "Bankrupt. P11: again"); return; }
    if (_state == kAtDoor) { o.Text(0, 0, "Knock knock. P11"); return; }
    // The stage on the left, cones and days on the right. The sign is a small version of CONE in js/art.js.
    if (_state == kDone) o.Text(0, 0, "Next: P11");
    else if (!tall) {
        Number(text, _stage);
        const int x = o.Text(o.Text(0, 0, "Stage "), 0, text);
        if (_stock) { Number(text, _stock); o.Text(o.Text(x + 3, 0, "+"), 0, text); }
    }
    char* end = Number(text, _money / 2);
    if (_money & 1) { *end++ = '.'; *end++ = '5'; }
    *end++ = ' ';
    end = Number(end, _days);
    *end++ = 'd';
    *end = 0;
    const int x = o.Text(Right(text), 0, text) - static_cast<int>(std::strlen(text)) * Oled::kCharW - 7;
    static constexpr uint8_t cone[7] = { 0b00100, 0b01010, 0b10001, 0b11111, 0b00100, 0b11111, 0b00100 };
    for (int r = 0; r < 7; r++) for (int c = 0; c < 5; c++) if (cone[r] & (16 >> c)) o.Pixel(x + c, r, true);
}

// The kind as a shape, the label as 1 to 3 dots beside it: heart, star, moon. Label 3 means any, without dots.
void Screen::_parcel(Oled& o, uint8_t parcel, int x, int y, bool faint) {
    const uint8_t* icon = kIcons[parcel & 3];
    for (int r = 0; r < kIconH; r++)
        for (int c = 0; c < kIconW; c++)
            if ((icon[r] & (64 >> c)) && !(faint && (r + c) % 2)) o.Pixel(x + c, y + r, true);
    const int label = parcel >> 3 & 3;
    for (int i = 0; label < 3 && i <= label; i++)
        for (int r = 1; r < 3; r++) if (!faint || r == 1) o.Pixel(x + kIconW + 1 + i * 2, y + r, true);
}

// Racks stand on a full line, vehicles on wheels, the next house on dots. What a vehicle takes or the
// house waits for is drawn faint. A packed rack is inverted.
void Screen::_slot(Oled& o, const Slot& s, int x, bool lifted) {
    const uint8_t type = s.type & 3;
    for (int c = 0; c < 15; c++) if (type == 0 || (type == 1 ? c % 9 > 1 && c % 9 < 6 : c % 2 == 0)) o.Pixel(x + c, kBase, true);
    if (!s.count && s.wants != kNone) _parcel(o, s.wants, x + 1, kBase - kPitch, true);
    for (int i = 0; i < s.count - (lifted ? 1 : 0); i++) _parcel(o, s.parcel[i], x + 1, kBase - kPitch * (i + 1), false);
    if (s.type & 4) o.Invert(x, kBase - kPitch * s.count - 1, x + 14, kBase);
}

// The pads as boxes: instruments in the room, else the notes of the scale. Below them how hard the last tap
// was, which is how long it plays.
void Screen::_keys(Oled& o) {
    static constexpr int count = 7, w = 126 / count;
    for (int i = 0; i < count; i++) {
        const char* name = keys.room ? kShortNames[i] : keys.instrument == 6 ? kDrumNames[i] : kNoteNames[(Engine::Semitone(_scale, i) + 120) % 12];
        const int x = 1 + i * w;
        if (!keys.room && keys.instrument == 5) { // the rhythm box has sounds, not notes
            const char number[2] = { static_cast<char>('1' + i), 0 };
            o.Text(x + (w - 7) / 2, 14, number);
        } else o.Text(x + (w - 1 - static_cast<int>(std::strlen(name)) * Oled::kCharW + 1) / 2, 14, name);
        if (keys.lit & (1 << i)) o.Invert(x, 11, x + w - 2, 23);
        else if (keys.set & (1 << i)) for (int c = 0; c < w - 1; c++) o.Pixel(x + c, 23, true);
    }
    for (int x = 0; x < 2 + keys.strength; x++) o.Pixel(x, 29, true), o.Pixel(x, 30, true);
}

void Screen::Draw(Oled& o, uint32_t now) {
    o.Clear();
    if (_new_hint) { _new_hint = false; _hint_until = now + 4000; }
    if (_moved != kNothing && static_cast<int32_t>(_until - now) <= 0) _moved = kNothing;
    if (!_game) _keys(o);
    else if (_state == kPinball) { // the whole screen, and a control that moves covers the top
        o.Picture(_picture);
        if (_moved != kNothing && _moved != kLeft) o.ClearTop();
    } else if (_state == kStudio || _state == kFriend) {
        for (int i = 0; i < _count; i++) { // one box per note
            const int x = i * 16;
            const char number[2] = { static_cast<char>('1' + i), 0 };
            o.Text(x + 5, 16, number);
            o.Invert(x, 13, x + 14, 26);
        }
    } else {
        const int pitch = _count ? std::min(24, 128 / _count) : 16, from = (Oled::kWidth - pitch * _count) / 2 + (pitch - 15) / 2;
        for (int i = 0; i < _count; i++) _slot(o, _slots[i], from + i * pitch, i == _held && now % 700 > 450); // the parcel in hand blinks
    }
    _top(o, now);
    if (static_cast<int32_t>(_glitch - now) > 0)
        for (int page = 1; page < 4; page++) o.Shift(page, static_cast<int>((now / 40 * 5 + page * 7) % 9) - 4);
}
